"""모션 그래픽을 MP4로 만든다. 로그와 대화는 시연 재생기의 실제 실행 기록에서 가져온다.

    pip install playwright && playwright install chromium    # ffmpeg도 필요
    python demo/motion/render.py                 # data.js 갱신 + chatbot-mission.mp4
    python demo/motion/render.py --still 35 72   # 해당 시각의 화면만 PNG로 확인
"""

import argparse
import json
import re
import subprocess
import tempfile
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from playwright.sync_api import sync_playwright

from audio.cues import TIMELINE

HERE = Path(__file__).resolve().parent
PLAYER = HERE.parent / "player" / "index.html"
OUTPUT = HERE / "chatbot-mission.mp4"
SOUNDTRACK = HERE / "audio" / "soundtrack.m4a"  # audio/build.py가 만든다
DURATION = int(re.search(r"^const DURATION = (\d+);", (HERE / "scenes.js").read_text(encoding="utf-8"), re.M)[1])
FPS = 30
WORKERS = 6
# 가이드 6단계 명령(coverage run -m pytest)의 결과. 코드가 바뀌면 다시 재서 고친다.
TESTS = {"passed": 14, "coverage": 96}


def load_recording() -> dict:
    source = PLAYER.read_text(encoding="utf-8")
    marker = "const DATA = "
    return json.JSONDecoder().raw_decode(source[source.index(marker) + len(marker):])[0]


def write_data() -> None:
    recording = load_recording()
    chapters = {chapter["id"]: chapter["frames"] for chapter in recording["chapters"]}
    logs = recording["logs"]
    first = next(i for i, log in enumerate(logs) if log["event"] == "request_received")
    failed = next(i for i, log in enumerate(logs) if "AI_TIMEOUT" in log["text"])
    screen = chapters["context"][-1]["screen"]["messages"]
    data = {
        "okLogs": logs[first:first + 5],
        "failLogs": logs[failed:failed + 2],
        "failMessage": next(
            m["text"] for m in chapters["failure"][-1]["screen"]["messages"] if "AI_TIMEOUT" in m["text"]
        ),
        "messages": next(frame["ai"] for frame in chapters["context"] if frame.get("ai")),
        "dialog": [
            {"question": screen[i]["text"], "answer": screen[i + 1]["text"]} for i in (0, 2)
        ],
        "chats": chapters["history"][-1]["db"]["chats"],
        "tests": TESTS,
    }
    body = json.dumps(data, ensure_ascii=False, indent=1)
    (HERE / "data.js").write_text(f"// render.py가 만든 파일\nconst DATA = {body};\n", encoding="utf-8")


def capture(times: list[float], paths: list[Path]) -> None:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={"width": 1920, "height": 1080})
        errors: list[str] = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(f"{(HERE / 'index.html').as_uri()}?render")
        page.evaluate("Promise.all([...document.fonts].map((font) => font.load())).then(() => null)")  # 못 읽으면 멈춘다
        for moment, path in zip(times, paths, strict=True):
            page.evaluate("t => show(t)", moment)
            options = {"type": "jpeg", "quality": 95} if path.suffix == ".jpg" else {}
            page.screenshot(path=path, **options)
        browser.close()
    if errors:
        raise RuntimeError(f"페이지 오류: {errors}")


def check_soundtrack() -> None:
    """장면 시각을 고치고 소리를 다시 만들지 않으면 어긋나므로 멈춘다."""
    made_for = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format_tags=comment", "-of", "csv=p=0", str(SOUNDTRACK)],
        check=True, capture_output=True, text=True,
    ).stdout.strip().strip('"')
    if made_for != TIMELINE:
        raise RuntimeError(f"소리와 장면의 시각이 다릅니다. audio/build.py를 다시 실행하세요: {made_for} != {TIMELINE}")


def render() -> None:
    check_soundtrack()
    total = DURATION * FPS
    with tempfile.TemporaryDirectory() as temp:
        paths = [Path(temp) / f"{i:05}.jpg" for i in range(total)]
        moments = [i / FPS for i in range(total)]
        with ProcessPoolExecutor(WORKERS) as pool:
            jobs = [pool.submit(capture, moments[w::WORKERS], paths[w::WORKERS]) for w in range(WORKERS)]
            for job in jobs:
                job.result()
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", f"{temp}/%05d.jpg",
             "-i", str(SOUNDTRACK), "-map", "0:v", "-map", "1:a", "-c:a", "copy",
             "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264",
             "-crf", "18", "-preset", "fast", "-colorspace", "bt709", "-color_primaries", "bt709",
             "-color_trc", "bt709", "-movflags", "+faststart", str(OUTPUT)],
            check=True,
        )


def main() -> None:
    parser = argparse.ArgumentParser(description="모션 그래픽 만들기")
    parser.add_argument("--still", type=float, nargs="+", help="이 시각(초)의 화면만 저장")
    args = parser.parse_args()
    write_data()
    if args.still:
        folder = Path(tempfile.gettempdir()) / "chatbot-motion"
        folder.mkdir(exist_ok=True)
        capture(args.still, [folder / f"{moment:05.1f}.png" for moment in args.still])
        print(folder)
        return
    started = time.monotonic()
    render()
    print(f"{OUTPUT} ({time.monotonic() - started:.0f}초 걸림)")


if __name__ == "__main__":
    main()
