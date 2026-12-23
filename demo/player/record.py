"""시연 재생기(index.html)를 만든다. 앱을 실제로 실행하고 요청, 응답, 로그, DB를 기록한다.

    python demo/player/record.py                # docs/01_GUIDE.md의 참조 구현을 꺼내 실행
    python demo/player/record.py --app-dir .    # 팀이 만든 앱으로 다시 기록

AI 서버만 이 파일의 대역(StubAI)을 쓴다. 키와 비용 없이 타임아웃과 과부하를 재현하기 위해서다.
"""

import argparse
import json
import os
import re
import socket
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import httpx2

from scenario import CHAPTERS, EVENTS, SLOW_QUESTION, BUSY_QUESTION, RECALL_QUESTION, ANSWERS

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
AI_TIMEOUT_SECONDS = 2
STARTUP_LIMIT_SECONDS = 20
CODE_BLOCK = re.compile(r"^#### `([^`]+)`\n+(`{3,})\w*\n(.*?)^\2$", re.S | re.M)
LOG_LINE = re.compile(r"^\d{4}-\d\d-\d\d (\d\d:\d\d:\d\d),\d+ (\w+)\s+((\w+)\b.*)$")


def extract_reference_app(target: Path) -> Path:
    guide = (ROOT / "docs" / "01_GUIDE.md").read_text(encoding="utf-8")
    for name, _, body in CODE_BLOCK.findall(guide):
        path = target / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(body, encoding="utf-8")
    return target


class StubAI(BaseHTTPRequestHandler):
    """Messages API와 같은 형식으로 답하는 대역. 받은 messages를 그대로 남긴다."""

    received: list[list[dict]] = []

    def do_POST(self) -> None:
        body = json.loads(self.rfile.read(int(self.headers["content-length"])))
        messages = body["messages"]
        StubAI.received.append(messages)
        question = messages[-1]["content"]
        if question == SLOW_QUESTION:
            time.sleep(AI_TIMEOUT_SECONDS + 1)
        if question == BUSY_QUESTION:
            error = {"type": "overloaded_error", "message": "Overloaded"}
            self.reply(529, {"type": "error", "error": error})
            return
        self.reply(200, {
            "id": "msg_stub", "type": "message", "role": "assistant", "model": body["model"],
            "content": [{"type": "text", "text": self.answer(question, messages)}],
            "stop_reason": "end_turn", "stop_sequence": None,
            "usage": {"input_tokens": 1, "output_tokens": 1},
        })

    @staticmethod
    def answer(question: str, messages: list[dict]) -> str:
        if question != RECALL_QUESTION:
            return ANSWERS.get(question, "네, 확인했습니다.")
        if len(messages) < 3:
            return "이전 대화가 없습니다."
        return f"직전에 “{messages[-3]['content']}”라고 물어보셨습니다."

    def reply(self, status: int, payload: dict) -> None:
        data = json.dumps(payload).encode()
        try:
            self.send_response(status)
            self.send_header("content-type", "application/json")
            self.send_header("content-length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError):
            pass  # 앱이 타임아웃으로 먼저 끊은 경우

    def log_message(self, *_: object) -> None:
        pass


def free_port() -> int:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


class Recorder:
    def __init__(self, base_url: str, db_path: Path, log_path: Path) -> None:
        self.base_url, self.db_path, self.log_path = base_url, db_path, log_path
        self.clients: dict[str, httpx2.Client] = {}
        self.screens: dict[str, dict] = {}
        self.logs: list[dict] = []
        self.log_offset = 0
        self.db = self.read_db()

    def read_db(self) -> dict:
        with sqlite3.connect(self.db_path) as db:
            db.row_factory = sqlite3.Row
            users = db.execute("SELECT id, username, password_hash FROM users")
            chats = db.execute(
                "SELECT id, user_id, question, answer, error_code, request_id FROM chats"
            )
            return {
                "users": [{**row, "password_hash": row["password_hash"][:12] + "…"} for row in map(dict, users)],
                "chats": [
                    {**row, "question": shorten(row["question"], 26), "answer": shorten(row["answer"], 26)}
                    for row in map(dict, chats)
                ],
            }

    def new_logs(self) -> list[dict]:
        text = self.log_path.read_text(encoding="utf-8")[self.log_offset:]
        self.log_offset += len(text)
        found = map(LOG_LINE.match, text.splitlines())
        return [
            {"time": m[1], "level": m[2], "text": m[3], "event": m[4]}
            for m in found if m and m[4] in EVENTS
        ]

    def client(self, who: str) -> httpx2.Client:
        if who not in self.clients:
            self.clients[who] = httpx2.Client(base_url=self.base_url, timeout=30)
            self.screens[who] = {"who": who, "page": "", "error": "", "messages": []}
        return self.clients[who]

    def frame(self, who: str, **values: object) -> dict:
        return {"screen": self.screens[who], "logs": len(self.logs), "db": self.db, **values}

    def play(self, step: dict) -> list[dict]:
        """요청 하나를 보내고, 그동안 생긴 로그 순서대로 화면을 나눈다."""
        if "sql" in step:
            return [self.run_sql(step)]
        who, method, path = step["who"], step["method"], step["path"]
        client = self.client(who)
        http = {"line": f"{method} {path}", "body": request_body(step)}
        question = (step.get("json") or {}).get("question", "").strip()
        if question and path == "/api/chat":
            self.add_message(who, "user", shorten(question, 60))
        frames = [self.frame(who, at="browser", to="server", title=step["title"], text=step["text"], http=http)]

        lock = self.hold_write_lock() if step.get("lock_db") else None
        ai_calls = len(StubAI.received)
        response = client.request(method, path, data=step.get("form"), json=step.get("json"))
        if lock:
            lock.rollback()
            lock.close()
        time.sleep(0.15)  # 마지막 로그가 파일에 쓰일 때까지
        calls = StubAI.received[ai_calls:]
        db_after = self.read_db()

        for log in self.new_logs():
            self.logs = [*self.logs, log]
            info = EVENTS[log["event"]]
            if log["event"] == "db_save_success":
                self.db = db_after
            text = info["text"]
            if log["event"] == "ai_call_failed":
                text += f" 대역 서버가 받은 호출은 {len(calls)}번입니다(첫 시도 + 재시도 {len(calls) - 1}번)."
            shown = calls[0] if calls and log["event"].startswith("ai_call") else None
            frames.append(self.frame(
                who, at=info["at"], to=info.get("to"), tone=info.get("tone"),
                title=info["title"], text=text, http=http, ai=shown,
            ))
        self.db = db_after
        self.update_screen(who, path, response)
        http = {**http, "status": response.status_code, "response": response_body(response)}
        frames.append(self.frame(
            who, at="server", to="browser", title=step["result"], text=step["why"], http=http,
            tone="bad" if response.status_code >= 400 else "good", qa=step.get("qa"),
        ))
        if response.status_code != step["expect"]:
            raise SystemExit(f"{http['line']}: {step['expect']} 이어야 하는데 {response.status_code}")
        return frames

    def hold_write_lock(self) -> sqlite3.Connection:
        lock = sqlite3.connect(self.db_path, isolation_level=None)
        lock.execute("BEGIN IMMEDIATE")
        return lock

    def run_sql(self, step: dict) -> dict:
        script = Path(step["sql"])
        with (self.app_dir / script).open(encoding="utf-8") as source:
            output = subprocess.run(
                ["sqlite3", "-header", "-column", str(self.db_path)],
                stdin=source, capture_output=True, text=True, check=True,
            ).stdout
        http = {"line": f"sqlite3 -header -column chatbot.db < {script}", "response": output}
        return self.frame(step["who"], at="db", title=step["title"], text=step["text"], http=http, qa=step.get("qa"))

    def add_message(self, who: str, role: str, text: str) -> None:
        screen = self.screens[who]
        self.screens[who] = {**screen, "messages": [*screen["messages"], {"role": role, "text": text}]}

    def update_screen(self, who: str, path: str, response: httpx2.Response) -> None:
        """chat.js가 하는 일을 같은 규칙으로 따라 한다."""
        if path == "/api/chat":
            body = response.json()
            if response.is_success:
                self.add_message(who, "bot", body["answer"])
                if not body["saved"]:
                    self.add_message(who, "failed", "이 대화는 기록에 저장되지 않았습니다.")
            elif response.status_code != 401:
                error = body["error"]
                self.add_message(who, "failed", f"{error['message']} (error: {error['code']})")
            return
        if response.is_redirect:
            page = {"/": "chat", "/login": "login"}[response.headers["location"]]
            self.screens[who] = {**self.screens[who], "page": page, "error": ""}
        elif "text/html" in response.headers["content-type"]:
            error = re.search(r'role="alert">(.*?)<', response.text)
            page = "signup" if "<title>회원가입" in response.text else "login"
            self.screens[who] = {**self.screens[who], "page": page, "error": error[1] if error else ""}


def shorten(text: str | None, limit: int) -> str | None:
    if text is None or len(text) <= limit:
        return text
    return f"{text[:limit]}… ({len(text)}자)"


def request_body(step: dict) -> str:
    if "form" in step:
        return "&".join(f"{k}={'●' * 8 if k == 'password' else v}" for k, v in step["form"].items())
    if "json" in step:
        body = {k: shorten(v, 30) for k, v in step["json"].items()}
        return json.dumps(body, ensure_ascii=False)
    return ""


def response_body(response: httpx2.Response) -> str:
    if response.is_redirect:
        cookie = "\nSet-Cookie: session=…; httponly; samesite=lax" if "set-cookie" in response.headers else ""
        return f"Location: {response.headers['location']}{cookie}"
    if "json" in response.headers["content-type"]:
        return json.dumps(response.json(), ensure_ascii=False, indent=2)
    return "(HTML 화면)"


def wait_until_ready(base_url: str, process: subprocess.Popen, log_path: Path) -> None:
    deadline = time.monotonic() + STARTUP_LIMIT_SECONDS
    while time.monotonic() < deadline and process.poll() is None:
        try:
            httpx2.get(f"{base_url}/healthz").raise_for_status()
            return
        except httpx2.HTTPError:
            time.sleep(0.1)
    raise SystemExit(f"앱이 시작되지 않았습니다.\n{log_path.read_text(encoding='utf-8')}")


def record(app_dir: Path, work_dir: Path) -> dict:
    stub = ThreadingHTTPServer(("127.0.0.1", 0), StubAI)
    threading.Thread(target=stub.serve_forever, daemon=True).start()
    port, db_path, log_path = free_port(), work_dir / "record.db", work_dir / "server.log"
    env = {
        **os.environ,
        "ANTHROPIC_API_KEY": "stub-key",
        "ANTHROPIC_BASE_URL": f"http://127.0.0.1:{stub.server_port}",
        "SECRET_KEY": "record-only",
        "DATABASE_URL": f"sqlite:///{db_path}",
        "AI_TIMEOUT_SECONDS": str(AI_TIMEOUT_SECONDS),
        "AI_MAX_RETRIES": "1",
        "CONTEXT_TURNS": "5",
        "SESSION_HTTPS_ONLY": "0",
    }
    command = [sys.executable, "-m", "uvicorn", "app.main:app", "--port", str(port)]
    with log_path.open("w", encoding="utf-8") as log_file:
        process = subprocess.Popen(command, cwd=app_dir, env=env, stdout=log_file, stderr=log_file)
        try:
            base_url = f"http://127.0.0.1:{port}"
            wait_until_ready(base_url, process, log_path)
            recorder = Recorder(base_url, db_path, log_path)
            recorder.app_dir = app_dir
            chapters = [
                {
                    "id": chapter["id"], "title": chapter["title"], "goal": chapter["goal"],
                    "frames": [frame for step in chapter["steps"] for frame in recorder.play(step)],
                }
                for chapter in CHAPTERS
            ]
        finally:
            process.terminate()
            process.wait()
            stub.shutdown()
    return {"chapters": chapters, "logs": recorder.logs}


def main() -> None:
    parser = argparse.ArgumentParser(description="시연 재생기 만들기")
    parser.add_argument("--app-dir", type=Path, help="app/ 폴더가 있는 위치 (기본: 가이드의 참조 구현)")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as temp:
        work_dir = Path(temp)
        app_dir = args.app_dir.resolve() if args.app_dir else extract_reference_app(work_dir / "reference")
        data = record(app_dir, work_dir)
    # </script>가 데이터에 섞여도 페이지가 깨지지 않게 한다
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    template = (HERE / "template.html").read_text(encoding="utf-8")
    output = HERE / "index.html"
    output.write_text(template.replace("/*DATA*/null", payload), encoding="utf-8")
    print(f"{output}: {sum(len(c['frames']) for c in data['chapters'])}장면")


if __name__ == "__main__":
    main()
