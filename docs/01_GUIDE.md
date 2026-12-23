# AI 챗봇 미션 수행 가이드

[mission.md](../mission.md)의 요구사항을 어떤 순서로 만들면 되는지 정리한 문서입니다. 개념은 [02_LEARNING.md](02_LEARNING.md), 평가 답변은 [03_ANSWERS.md](03_ANSWERS.md)에 있습니다.

이 가이드에는 **실행되는 참조 구현 전체**가 들어 있습니다. 팀이 그대로 제출하라는 뜻은 아닙니다. 각자 맡은 부분을 이해하고 직접 작성한 뒤, 막히거나 비교할 때 보세요.

| 단계 | 내용 | 기간(120시간 기준 예시) |
| --- | --- | --- |
| [0](#0단계-팀에서-먼저-정할-것) | 주제, 역할, 브랜치 규칙 | 12시간 |
| [1](#1단계-프로젝트-뼈대) | 프로젝트 뼈대, 환경 변수 | 8시간 |
| [2](#2단계-db) | DB 테이블 | 10시간 |
| [3](#3단계-회원가입과-로그인) | 회원가입, 로그인, 접근 제어 | 20시간 |
| [4](#4단계-ai-호출과-저장) | AI 호출, 문맥, 저장, 실패 처리 | 24시간 |
| [5](#5단계-화면) | 채팅 화면 | 14시간 |
| [6](#6단계-테스트와-db-확인) | 테스트, DB 확인 | 12시간 |
| [7](#7단계-배포) | 배포 | 12시간 |
| [8](#8단계-문서와-제출-점검) | README, 최종 점검 | 8시간 |

---

## 0단계. 팀에서 먼저 정할 것

### 결정할 항목

| 항목 | 참조 구현의 선택 | 이유 |
| --- | --- | --- |
| 화면 | 서버 템플릿(Jinja2) + JavaScript 조금 | 프론트엔드를 따로 배포하지 않아도 된다 |
| 인증 | 서명된 세션 쿠키 | 같은 서버의 웹 화면만 쓰므로 JWT보다 간단하다 |
| 문맥 | 같은 사용자의 최근 성공한 대화 5개 | DB만으로 만들 수 있고 비용이 일정하다 |
| AI | Claude API (`claude-opus-5-6`) | 환경 변수 `AI_MODEL`로 바꿀 수 있다 |
| DB | SQLite 파일 하나 | 미션 권장. 평가자가 바로 조회할 수 있다 |
| 배포 | 리눅스 서버 1대 + systemd + Nginx | SQLite 파일이 재배포 후에도 남는다 |

다른 AI를 쓰려면 `app/ai_client.py`만 바꾸면 됩니다. 비용이 걱정되면 더 저렴한 모델도 비교해 보세요(2026년 12월 기준 100만 토큰당 입력/출력: Opus 5.6 $4/$20, Haiku 5.5 $0.10/$0.50). Opus 5.6은 데이터 30일 보관이 필요한 모델이므로, 개인정보를 다루는 주제라면 약관을 먼저 확인하세요.

**주제도 정해야 합니다.** 참조 구현은 "문의 응답 챗봇"이라는 최소 형태입니다. "누구의 어떤 문제를 푸는가"를 한 문장으로 쓰고 `SYSTEM_PROMPT`에 반영하세요. README의 프로젝트 개요도 이 문장에서 시작합니다.

### 역할 나누기 (3인 예시)

| 담당 | 맡는 파일 | 작업 브랜치 예시 |
| --- | --- | --- |
| A 인증 | `security.py`, `routers/auth.py`, `auth.html` | `feature/signup`, `feature/login` |
| B AI·대화 | `ai_client.py`, `chat_service.py`, `routers/chat.py` | `feature/chat-api`, `feature/ai-errors` |
| C 화면·운영 | `chat.html`, `chat.js`, 배포, 로그 | `feature/chat-ui`, `chore/deploy` |

뼈대(1단계)와 테이블(2단계)은 함께 만듭니다. 이 둘이 정해져야 나머지를 동시에 진행할 수 있습니다.

### 브랜치와 PR 규칙

```text
main      ← 배포되는 코드. develop에서 PR로만 병합
develop   ← 통합 브랜치
feature/* ← 기능 하나당 브랜치 하나. develop으로 PR
```

```bash
git switch develop && git pull
git switch -c feature/login
git add app/routers/auth.py && git commit -m "feat: 로그인 실패 시 401과 안내 문구 표시"
git push -u origin feature/login
gh pr create --base develop
```

- GitHub의 Settings → Branches에서 `main`, `develop`에 직접 push하지 못하게 막습니다.
- PR은 다른 팀원 1명이 승인한 뒤 병합합니다. **Squash merge는 쓰지 마세요.** 커밋이 하나로 합쳐져 "팀원별 10회" 기록이 줄어듭니다. `Create a merge commit`을 씁니다.
- 커밋은 "한 가지 변경"마다 합니다. 개수를 채우려고 의미 없이 나눈 커밋은 평가에서 바로 드러납니다.

팀원별 커밋 수 확인:

```bash
git shortlog -sne --no-merges main
```

한 사람이 이메일 두 개로 집계되면 `git config user.email`을 맞추고 `.mailmap`을 추가합니다.

---

## 1단계. 프로젝트 뼈대

```text
├── app/
│   ├── main.py            앱 조립, 공통 오류 응답
│   ├── config.py          환경 변수
│   ├── database.py        DB 연결
│   ├── models.py          테이블
│   ├── errors.py          오류 코드
│   ├── security.py        비밀번호, 로그인 확인
│   ├── ai_client.py       AI API 호출
│   ├── chat_service.py    질문 처리 순서
│   ├── templating.py
│   ├── routers/           auth.py, chat.py
│   ├── templates/         auth.html, chat.html
│   └── static/            chat.js, style.css
├── scripts/check_logs.sql
├── tests/test_app.py
├── .env.example
├── .gitignore
└── requirements.txt
```

나눈 기준은 **"무엇이 바뀔 때 이 파일을 고치는가"** 입니다. AI를 바꾸면 `ai_client.py`, 문맥 전략을 바꾸면 `chat_service.py`, 주소를 바꾸면 `routers/`만 고칩니다.

`app/__init__.py`, `app/routers/__init__.py`, `tests/__init__.py`는 빈 파일로 만듭니다.

#### `requirements.txt`

```text
fastapi==0.168.4
uvicorn==0.58.0
sqlalchemy==2.1.10
jinja2==3.1.6
python-multipart==0.0.37
itsdangerous==2.2.0
bcrypt==5.1.0
python-dotenv==1.2.4
anthropic==2.25.0
```

#### `.gitignore`

```text
.env
.venv/
__pycache__/
*.db
*.db-wal
*.db-shm
.coverage
```

#### `.env.example`

```bash
# 이 파일을 .env 로 복사한 뒤 값을 채운다. .env 는 커밋하지 않는다.
ANTHROPIC_API_KEY=
# python -c "import secrets; print(secrets.token_urlsafe(32))"
SECRET_KEY=
AI_MODEL=claude-opus-5-6
AI_TIMEOUT_SECONDS=30
AI_MAX_RETRIES=1
CONTEXT_TURNS=5
DATABASE_URL=sqlite:///./chatbot.db
# HTTPS로 배포하면 1 (쿠키에 Secure 속성)
SESSION_HTTPS_ONLY=0
```

> **`.gitignore`를 첫 커밋에 넣으세요.** 한 번 커밋된 `.env`는 나중에 지워도 Git 이력에 남습니다. 키가 올라갔다면 이력을 지우기보다 **키를 폐기하고 새로 발급**하는 것이 먼저입니다.

#### `app/config.py`

```python
"""환경 변수를 한곳에서 읽는다. 필수 값이 없으면 서버가 시작되지 않는다."""

import os

from dotenv import load_dotenv

load_dotenv()


def _required(name: str) -> str:
    value = os.getenv(name)
    if not value:
        raise RuntimeError(f"환경 변수 {name} 이(가) 필요합니다. .env.example 을 참고하세요.")
    return value


ANTHROPIC_API_KEY = _required("ANTHROPIC_API_KEY")
SECRET_KEY = _required("SECRET_KEY")
AI_MODEL = os.getenv("AI_MODEL", "claude-opus-5-6")
AI_TIMEOUT_SECONDS = float(os.getenv("AI_TIMEOUT_SECONDS", "30"))
AI_MAX_RETRIES = int(os.getenv("AI_MAX_RETRIES", "1"))
CONTEXT_TURNS = int(os.getenv("CONTEXT_TURNS", "5"))
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./chatbot.db")
SESSION_HTTPS_ONLY = os.getenv("SESSION_HTTPS_ONLY", "0") == "1"
SESSION_MAX_AGE_SECONDS = 8 * 60 * 60
MAX_QUESTION_LENGTH = 1000
```

필수 값이 없으면 서버가 아예 시작되지 않습니다. 첫 질문이 들어왔을 때 실패하는 것보다 원인을 찾기 쉽습니다.

```bash
python3 -m venv .venv && source .venv/bin/activate    # Python 3.11 이상
pip install -r requirements.txt
cp .env.example .env                                  # ANTHROPIC_API_KEY, SECRET_KEY 채우기
```

**확인**: `git status`에 `.env`가 보이지 않습니다.

---

## 2단계. DB

```mermaid
erDiagram
    users ||--o{ chats : "질문한다"
    users {
        int id PK
        string username UK
        string password_hash
        datetime created_at
    }
    chats {
        int id PK
        int user_id FK
        string request_id
        text question
        text answer "실패하면 NULL"
        string error_code "성공하면 NULL"
        int latency_ms
        datetime created_at
    }
```

미션의 최소 필드(사용자, 시각, 질문, 응답)에 세 개를 더했습니다.

| 필드 | 더한 이유 |
| --- | --- |
| `request_id` | DB 한 행과 서버 로그 여러 줄을 잇는다 |
| `error_code` | 실패한 질문도 남긴다. 실패가 얼마나 잦은지 SQL로 셀 수 있다 |
| `latency_ms` | 느려졌는지 확인한다 |

인덱스 `(user_id, id)`는 "이 사용자의 최근 대화 N개"라는 가장 잦은 조회에 맞춘 것입니다.

#### `app/database.py`

```python
"""DB 연결. 요청마다 세션을 하나 열고, 끝나면 닫는다."""

from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends
from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import DATABASE_URL

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine)


class Base(DeclarativeBase):
    pass


@event.listens_for(engine, "connect")
def _set_sqlite_pragma(connection, _record) -> None:
    connection.execute("PRAGMA foreign_keys=ON")  # SQLite는 FK 검사가 기본으로 꺼져 있다
    connection.execute("PRAGMA journal_mode=WAL")  # 쓰는 동안에도 읽기를 허용한다


def get_db() -> Iterator[Session]:
    with SessionLocal() as db:
        yield db


DbSession = Annotated[Session, Depends(get_db)]
```

#### `app/models.py`

```python
"""테이블 2개: users 1 : N chats"""

from datetime import UTC, datetime

from sqlalchemy import ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


def utc_now() -> datetime:
    return datetime.now(UTC)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(20), unique=True)
    password_hash: Mapped[str] = mapped_column(String(60))
    created_at: Mapped[datetime] = mapped_column(default=utc_now)


class Chat(Base):
    __tablename__ = "chats"
    __table_args__ = (Index("ix_chats_user_id_id", "user_id", "id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    request_id: Mapped[str] = mapped_column(String(12))  # 서버 로그와 잇는 번호
    question: Mapped[str] = mapped_column(Text)
    answer: Mapped[str | None] = mapped_column(Text)  # 실패하면 NULL
    error_code: Mapped[str | None] = mapped_column(String(20))  # 성공하면 NULL
    latency_ms: Mapped[int]
    created_at: Mapped[datetime] = mapped_column(default=utc_now)
```

---

## 3단계. 회원가입과 로그인

| 경로 | 비로그인 | 로그인 |
| --- | --- | --- |
| `/signup`, `/login`, `/healthz` | 가능 | 가능 |
| `/` (채팅 화면) | 303 → `/login` | 가능 |
| `/api/chat`, `/api/me/chats` | 401 JSON | 가능 |

화면 요청은 로그인 페이지로 보내고, API 요청은 401을 돌려줍니다. API에 303을 돌려주면 JavaScript가 로그인 HTML을 JSON으로 읽으려다 엉뚱한 오류가 납니다.

#### `app/errors.py`

```python
"""사용자에게 보여 줄 오류. 코드, HTTP 상태, 안내 문구를 함께 들고 다닌다."""


class AppError(Exception):
    def __init__(self, code: str, status: int, message: str) -> None:
        super().__init__(code)
        self.code = code
        self.status = status
        self.message = message


class LoginRequired(Exception):
    """로그인하지 않은 사용자가 보호된 화면을 열었을 때"""
```

#### `app/security.py`

```python
"""비밀번호 해시와 로그인 확인"""

import logging
from typing import Annotated

import bcrypt
from fastapi import Depends, Request

from app.database import DbSession
from app.errors import AppError, LoginRequired
from app.models import User

logger = logging.getLogger("chatbot")


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode(), password_hash.encode())
    except ValueError:  # bcrypt 한도(72바이트)를 넘는 입력
        return False


# 없는 아이디로 로그인해도 같은 시간이 걸리게 해서, 아이디 존재 여부를 감춘다
DUMMY_HASH = hash_password("dummy-password")


def current_user(request: Request, db: DbSession) -> User | None:
    user_id = request.session.get("user_id")
    return db.get(User, user_id) if user_id else None


def page_user(user: Annotated[User | None, Depends(current_user)]) -> User:
    """화면용: 로그인 페이지로 보낸다."""
    if user is None:
        raise LoginRequired
    return user


def api_user(request: Request, user: Annotated[User | None, Depends(current_user)]) -> User:
    """API용: 401을 돌려준다. 통과한 요청은 여기서 로그를 남긴다."""
    if user is None:
        logger.warning("auth_required path=%s", request.url.path)
        raise AppError("AUTH_REQUIRED", 401, "로그인이 필요합니다.")
    logger.info("request_received user_id=%s path=%s", user.id, request.url.path)
    return user


PageUser = Annotated[User, Depends(page_user)]
ApiUser = Annotated[User, Depends(api_user)]
```

#### `app/templating.py`

```python
from pathlib import Path

from fastapi.templating import Jinja2Templates

templates = Jinja2Templates(directory=Path(__file__).parent / "templates")
```

#### `app/routers/auth.py`

```python
"""회원가입, 로그인, 로그아웃 (HTML 폼)"""

import re
from typing import Annotated

from fastapi import APIRouter, Form, Request
from fastapi.responses import HTMLResponse, RedirectResponse, Response
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.database import DbSession
from app.models import User
from app.security import DUMMY_HASH, hash_password, verify_password
from app.templating import templates

router = APIRouter()
USERNAME_PATTERN = re.compile(r"[A-Za-z0-9_]{3,20}")
MIN_PASSWORD_LENGTH = 8
MAX_PASSWORD_BYTES = 72  # bcrypt 한도


def render_form(request: Request, mode: str, error: str = "", status: int = 200) -> Response:
    return templates.TemplateResponse(
        request, "auth.html", {"mode": mode, "error": error}, status_code=status
    )


def start_session(request: Request, user: User) -> Response:
    request.session.clear()
    request.session["user_id"] = user.id
    return RedirectResponse("/", status_code=303)


@router.get("/signup", response_class=HTMLResponse)
def signup_form(request: Request) -> Response:
    return render_form(request, "signup")


@router.post("/signup")
def signup(
    request: Request, db: DbSession, username: Annotated[str, Form()], password: Annotated[str, Form()]
) -> Response:
    if not USERNAME_PATTERN.fullmatch(username):
        return render_form(request, "signup", "아이디는 영문, 숫자, _ 로 3~20자입니다.", 400)
    if len(password) < MIN_PASSWORD_LENGTH or len(password.encode()) > MAX_PASSWORD_BYTES:
        return render_form(request, "signup", "비밀번호는 8자 이상, 72바이트 이하입니다.", 400)
    user = User(username=username, password_hash=hash_password(password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:  # 동시에 가입해도 UNIQUE 제약이 막아 준다
        db.rollback()
        return render_form(request, "signup", "이미 사용 중인 아이디입니다.", 409)
    return start_session(request, user)


@router.get("/login", response_class=HTMLResponse)
def login_form(request: Request) -> Response:
    return render_form(request, "login")


@router.post("/login")
def login(
    request: Request, db: DbSession, username: Annotated[str, Form()], password: Annotated[str, Form()]
) -> Response:
    user = db.scalar(select(User).where(User.username == username))
    is_valid = verify_password(password, user.password_hash if user else DUMMY_HASH)
    if user is None or not is_valid:
        return render_form(request, "login", "아이디 또는 비밀번호가 올바르지 않습니다.", 401)
    return start_session(request, user)


@router.post("/logout")
def logout(request: Request) -> Response:
    request.session.clear()
    return RedirectResponse("/login", status_code=303)
```

#### `app/templates/auth.html`

```html
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{{ "회원가입" if mode == "signup" else "로그인" }}</title>
  <link rel="stylesheet" href="/static/style.css">
</head>
<body class="auth">
  <main>
    <h1>{{ "회원가입" if mode == "signup" else "로그인" }}</h1>
    {% if error %}<p class="error" role="alert">{{ error }}</p>{% endif %}
    <form method="post">
      <label>아이디 <input name="username" autocomplete="username" required></label>
      <label>비밀번호
        <input name="password" type="password" required
               autocomplete="{{ 'new-password' if mode == 'signup' else 'current-password' }}">
      </label>
      <button>{{ "가입하기" if mode == "signup" else "로그인" }}</button>
    </form>
    {% if mode == "signup" %}<a href="/login">로그인으로</a>{% else %}<a href="/signup">회원가입</a>{% endif %}
  </main>
</body>
</html>
```

---

## 4단계. AI 호출과 저장

```mermaid
sequenceDiagram
    participant B as 브라우저
    participant S as FastAPI
    participant D as SQLite
    participant A as AI API
    B->>S: POST /api/chat {question}
    Note over S: 로그인 확인 → 입력 검증
    S->>D: 최근 성공한 대화 5개
    S->>A: 이전 대화 + 새 질문 (타임아웃 30초)
    A-->>S: 답변 또는 실패
    S->>D: 질문, 답변(또는 오류 코드) 저장
    S-->>B: 200 답변 / 5xx 오류 안내
```

#### `app/ai_client.py`

```python
"""AI API 호출. SDK 예외를 우리 서비스의 오류(AppError)로 바꾸는 유일한 곳이다."""

import anthropic

from app import config
from app.errors import AppError

SYSTEM_PROMPT = (
    "당신은 웹 서비스의 문의 응답 챗봇입니다. 한국어로 간결하고 정확하게 답하세요. "
    "모르는 내용은 추측하지 말고 모른다고 말하세요."
)
MAX_TOKENS = 4000
BUSY_STATUSES = {429, 529}  # 사용량 제한, AI 서버 과부하

client = anthropic.Anthropic(
    api_key=config.ANTHROPIC_API_KEY,
    timeout=config.AI_TIMEOUT_SECONDS,
    max_retries=config.AI_MAX_RETRIES,
)


def ask_ai(messages: list[dict[str, str]]) -> str:
    try:
        response = client.messages.create(
            model=config.AI_MODEL,
            max_tokens=MAX_TOKENS,
            system=SYSTEM_PROMPT,
            output_config={"effort": "low"},  # 짧은 문의 응답이라 속도를 우선한다
            messages=messages,
        )
    except anthropic.APITimeoutError as exc:  # APIConnectionError의 하위 클래스라 먼저 잡는다
        raise AppError(
            "AI_TIMEOUT", 504, "현재 응답이 지연되고 있어요. 잠시 후 다시 시도해 주세요."
        ) from exc
    except anthropic.APIConnectionError as exc:
        raise AppError("AI_UNREACHABLE", 502, "AI 서버에 연결하지 못했습니다.") from exc
    except anthropic.APIStatusError as exc:  # 4xx, 5xx 응답
        if exc.status_code in BUSY_STATUSES:
            raise AppError(
                "AI_BUSY", 503, "요청이 몰리고 있어요. 잠시 후 다시 시도해 주세요."
            ) from exc
        raise AppError("AI_ERROR", 502, "AI 응답을 받지 못했습니다.") from exc

    if response.stop_reason == "refusal":
        raise AppError("AI_REFUSED", 422, "이 질문에는 답변할 수 없습니다.")
    text = "".join(block.text for block in response.content if block.type == "text").strip()
    if not text:
        raise AppError("AI_EMPTY", 502, "AI 응답이 비어 있습니다. 다시 시도해 주세요.")
    return text
```

| 상황 | 코드 | HTTP |
| --- | --- | --- |
| 시간 초과 | `AI_TIMEOUT` | 504 |
| 사용량 제한(429), 과부하(529) | `AI_BUSY` | 503 |
| 네트워크 연결 실패 | `AI_UNREACHABLE` | 502 |
| 키 오류 등 나머지 | `AI_ERROR` | 502 |
| 빈 응답 | `AI_EMPTY` | 502 |
| AI가 답변을 거절 | `AI_REFUSED` | 422 |

- `except` 순서가 중요합니다. `APITimeoutError`는 `APIConnectionError`의 하위 클래스라서, 순서를 바꾸면 타임아웃이 모두 `AI_UNREACHABLE`이 됩니다.
- 재시도는 SDK가 합니다. 최대 대기 시간은 **타임아웃 × (재시도 + 1)** 이므로 기본값으로 60초 남짓입니다.
- `MAX_TOKENS`에는 모델이 생각하는 데 쓰는 토큰도 포함됩니다. 너무 작게 잡으면 `AI_EMPTY`가 날 수 있습니다.

#### `app/chat_service.py`

```python
"""질문 하나를 처리하는 순서: 문맥 조회 → AI 호출 → 저장"""

import logging
import time
import uuid

from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.ai_client import ask_ai
from app.config import CONTEXT_TURNS
from app.errors import AppError
from app.models import Chat

logger = logging.getLogger("chatbot")


def build_messages(db: Session, user_id: int, question: str) -> list[dict[str, str]]:
    """같은 사용자의 성공한 대화 중 최근 N개를 오래된 순으로 붙이고, 끝에 새 질문을 둔다."""
    recent = db.scalars(
        select(Chat)
        .where(Chat.user_id == user_id, Chat.answer.is_not(None))
        .order_by(Chat.id.desc())
        .limit(CONTEXT_TURNS)
    ).all()
    history = [
        message
        for chat in reversed(recent)
        for message in (
            {"role": "user", "content": chat.question},
            {"role": "assistant", "content": chat.answer},
        )
    ]
    return [*history, {"role": "user", "content": question}]


def save_chat(db: Session, chat: Chat) -> bool:
    try:
        db.add(chat)
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        logger.error(
            "db_save_failed user_id=%s request_id=%s reason=%s",
            chat.user_id, chat.request_id, type(exc).__name__,
        )
        return False
    logger.info(
        "db_save_success user_id=%s request_id=%s chat_id=%s",
        chat.user_id, chat.request_id, chat.id,
    )
    return True


def answer_question(db: Session, user_id: int, question: str) -> dict:
    request_id = uuid.uuid4().hex[:12]
    messages = build_messages(db, user_id, question)
    db.commit()  # AI를 기다리는 동안 DB 연결을 붙잡지 않도록 돌려준다
    logger.info(
        "context_loaded user_id=%s request_id=%s turns=%s",
        user_id, request_id, len(messages) // 2,
    )

    logger.info("ai_call_start user_id=%s request_id=%s", user_id, request_id)
    started = time.monotonic()
    answer, error = None, None
    try:
        answer = ask_ai(messages)
    except AppError as exc:
        error = exc
    latency_ms = round((time.monotonic() - started) * 1000)

    if error:
        logger.error(
            "ai_call_failed request_id=%s error=%s cause=%s latency_ms=%s",
            request_id, error.code, type(error.__cause__).__name__, latency_ms,
        )
    else:
        logger.info("ai_call_success request_id=%s latency_ms=%s", request_id, latency_ms)

    saved = save_chat(
        db,
        Chat(
            user_id=user_id,
            request_id=request_id,
            question=question,
            answer=answer,
            error_code=error.code if error else None,
            latency_ms=latency_ms,
        ),
    )
    if error:
        raise error
    return {"request_id": request_id, "answer": answer, "saved": saved}
```

판단이 들어간 부분이라 평가에서 질문받기 쉽습니다.

1. **AI를 부르기 전 `db.commit()`**: 읽기만 했어도 DB 연결을 붙잡고 있습니다. 돌려주지 않으면 AI가 느릴 때 연결이 바닥나 로그인 같은 다른 기능까지 멈춥니다.
2. **실패도 저장**: 단, 문맥에는 넣지 않습니다(`answer IS NOT NULL`).
3. **저장에 실패해도 답변은 준다**: `saved: false`로 알리고 원인은 로그에 남깁니다.

#### `app/routers/chat.py`

```python
"""채팅 화면과 API. 모든 경로에 로그인이 필요하다."""

from datetime import UTC
from typing import Annotated

from fastapi import APIRouter, Query, Request
from fastapi.responses import HTMLResponse, Response
from pydantic import BaseModel, StringConstraints
from sqlalchemy import select

from app.chat_service import answer_question
from app.config import MAX_QUESTION_LENGTH
from app.database import DbSession
from app.models import Chat
from app.security import ApiUser, PageUser
from app.templating import templates

router = APIRouter()
Question = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_QUESTION_LENGTH)
]


class ChatRequest(BaseModel):
    question: Question


@router.get("/", response_class=HTMLResponse)
def chat_page(request: Request, user: PageUser) -> Response:
    return templates.TemplateResponse(
        request, "chat.html", {"user": user, "max_length": MAX_QUESTION_LENGTH}
    )


# async def가 아니라 def: FastAPI가 스레드에서 실행하므로, AI를 기다려도 다른 요청이 멈추지 않는다
@router.post("/api/chat")
def create_chat(body: ChatRequest, user: ApiUser, db: DbSession) -> dict:
    return answer_question(db, user.id, body.question)


@router.get("/api/me/chats")
def my_chats(
    user: ApiUser,
    db: DbSession,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    before_id: int | None = None,
) -> dict:
    query = select(Chat).where(Chat.user_id == user.id).order_by(Chat.id.desc()).limit(limit)
    if before_id is not None:
        query = query.where(Chat.id < before_id)
    return {
        "username": user.username,
        "chats": [
            {
                "id": chat.id,
                "created_at": chat.created_at.replace(tzinfo=UTC).isoformat(timespec="seconds"),
                "question": chat.question,
                "answer": chat.answer,
                "error_code": chat.error_code,
                "request_id": chat.request_id,
            }
            for chat in db.scalars(query)
        ],
    }
```

#### `app/main.py`

```python
"""앱 조립: 로그 설정, 미들웨어, 라우터, 공통 오류 응답"""

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, RedirectResponse, Response
from fastapi.staticfiles import StaticFiles
from starlette.middleware.sessions import SessionMiddleware

from app import config, models  # noqa: F401  (models: 테이블 등록)
from app.database import Base, engine
from app.errors import AppError, LoginRequired
from app.routers import auth, chat

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)-7s %(message)s")
logging.getLogger("httpx2").setLevel(logging.WARNING)
logger = logging.getLogger("chatbot")


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    Base.metadata.create_all(engine)
    yield


app = FastAPI(title="AI 챗봇 서비스", lifespan=lifespan)
app.add_middleware(
    SessionMiddleware,  # 서명된 쿠키에 user_id를 담는다 (HttpOnly는 기본값)
    secret_key=config.SECRET_KEY,
    max_age=config.SESSION_MAX_AGE_SECONDS,
    same_site="lax",
    https_only=config.SESSION_HTTPS_ONLY,
)
app.mount("/static", StaticFiles(directory=Path(__file__).parent / "static"), name="static")
app.include_router(auth.router)
app.include_router(chat.router)


@app.get("/healthz")
def healthz() -> dict:
    return {"status": "ok"}


def error_body(code: str, message: str) -> dict:
    return {"error": {"code": code, "message": message}}


@app.exception_handler(AppError)
async def handle_app_error(_: Request, exc: AppError) -> Response:
    return JSONResponse(error_body(exc.code, exc.message), status_code=exc.status)


@app.exception_handler(LoginRequired)
async def handle_login_required(_: Request, __: LoginRequired) -> Response:
    return RedirectResponse("/login", status_code=303)


@app.exception_handler(RequestValidationError)
async def handle_invalid_input(request: Request, exc: RequestValidationError) -> Response:
    reason = exc.errors()[0]["type"]
    logger.warning("input_rejected path=%s reason=%s", request.url.path, reason)
    message = f"입력값을 확인해 주세요. 질문은 1~{config.MAX_QUESTION_LENGTH}자입니다."
    return JSONResponse(error_body("INVALID_INPUT", message), status_code=422)


@app.exception_handler(Exception)
async def handle_unexpected(request: Request, exc: Exception) -> Response:
    logger.error("unexpected_error path=%s type=%s", request.url.path, type(exc).__name__)
    return JSONResponse(error_body("INTERNAL", "일시적인 오류가 발생했습니다."), status_code=500)
```

**확인**: `uvicorn app.main:app --reload`로 실행하고 질문을 보내면 로그가 이 순서로 나옵니다.

```text
INFO    request_received user_id=1 path=/api/chat
INFO    context_loaded user_id=1 request_id=de8c895054a6 turns=0
INFO    ai_call_start user_id=1 request_id=de8c895054a6
INFO    ai_call_success request_id=de8c895054a6 latency_ms=1240
INFO    db_save_success user_id=1 request_id=de8c895054a6 chat_id=1
```

타임아웃은 `.env`에서 `AI_TIMEOUT_SECONDS=0.01`로 바꾸고 서버를 다시 켜면 재현됩니다.

---

## 5단계. 화면

#### `app/templates/chat.html`

```html
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>AI 챗봇</title>
  <link rel="stylesheet" href="/static/style.css">
</head>
<body>
  <header>
    <h1>AI 챗봇</h1>
    <span>{{ user.username }}</span>
    <form method="post" action="/logout"><button>로그아웃</button></form>
  </header>
  <ol id="chats" aria-live="polite"></ol>
  <form id="ask">
    <label for="question">질문</label>
    <textarea id="question" maxlength="{{ max_length }}" rows="2" required></textarea>
    <button>보내기</button>
  </form>
  <script src="/static/chat.js" defer></script>
</body>
</html>
```

#### `app/static/chat.js`

```javascript
const list = document.querySelector("#chats");
const form = document.querySelector("#ask");
const input = document.querySelector("#question");
const button = form.querySelector("button");

// textContent만 쓴다. innerHTML을 쓰면 질문이나 답변에 섞인 태그가 실행된다(XSS).
function addMessage(role, text) {
  const item = document.createElement("li");
  item.className = role;
  item.textContent = text;
  list.append(item);
  item.scrollIntoView({ block: "end" });
  return item;
}

function errorText(error) {
  return `${error.message} (error: ${error.code})`;
}

async function requestJson(url, options) {
  const response = await fetch(url, options);
  if (response.status === 401) {
    location.href = "/login";
  }
  const body = await response.json();
  if (!response.ok) {
    throw new Error(errorText(body.error));
  }
  return body;
}

async function loadHistory() {
  const { chats } = await requestJson("/api/me/chats");
  for (const chat of chats.reverse()) {
    addMessage("user", chat.question);
    addMessage(chat.answer ? "bot" : "failed", chat.answer ?? `답변 실패 (error: ${chat.error_code})`);
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const question = input.value.trim();
  if (!question) return;
  addMessage("user", question);
  const reply = addMessage("bot", "답변을 만들고 있습니다…");
  button.disabled = true;
  try {
    const result = await requestJson("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });
    reply.textContent = result.answer;
    if (!result.saved) addMessage("failed", "이 대화는 기록에 저장되지 않았습니다.");
    input.value = "";
  } catch (error) {
    reply.className = "failed";
    reply.textContent = error.message;
  } finally {
    button.disabled = false;
    input.focus();
  }
});

loadHistory().catch((error) => addMessage("failed", error.message));
```

#### `app/static/style.css`

```css
* { box-sizing: border-box; }
body { max-width: 720px; min-height: 100vh; margin: 0 auto; padding: 16px; display: flex; flex-direction: column; font: 16px/1.6 system-ui, sans-serif; color: #17202e; background: #f5f7fa; }
h1 { font-size: 20px; margin: 0; }
button { min-height: 44px; padding: 0 16px; border: 0; border-radius: 8px; font: inherit; color: #fff; background: #1c5fd4; cursor: pointer; }
button:disabled { background: #7b8794; }
input, textarea { width: 100%; padding: 10px; border: 1px solid #a9b4c2; border-radius: 8px; font: inherit; }
header { display: flex; align-items: center; gap: 12px; }
header h1 { margin-right: auto; }
#chats { flex: 1; display: flex; flex-direction: column; gap: 10px; margin: 16px 0; padding: 0; list-style: none; }
#chats li { max-width: 85%; padding: 10px 14px; border: 1px solid #d5dce5; border-radius: 12px; background: #fff; white-space: pre-wrap; overflow-wrap: anywhere; }
#chats .user { align-self: flex-end; background: #dfeaff; border-color: #b4cdf8; }
#chats .failed { background: #fdeaea; border-color: #eeb4b4; color: #8f1d1d; }
#ask { position: sticky; bottom: 0; display: grid; grid-template-columns: 1fr auto; gap: 8px; padding: 12px 0; background: #f5f7fa; }
#ask label { grid-column: 1 / -1; }
.auth main { width: min(360px, 100%); margin: auto; display: grid; gap: 16px; }
.auth form { display: grid; gap: 12px; }
.error { margin: 0; padding: 10px 14px; border: 1px solid #eeb4b4; border-radius: 8px; background: #fdeaea; color: #8f1d1d; }
```

**확인**: 브라우저 개발자 도구의 Network 탭에서 `/api/chat` 요청을 봅니다. AI 서버로 가는 요청과 API 키는 어디에도 없어야 합니다.

---

## 6단계. 테스트와 DB 확인

테스트는 AI를 실제로 부르지 않습니다. 비용이 들고, 답변이 매번 다르며, 타임아웃을 마음대로 만들 수 없기 때문입니다.

#### `tests/test_app.py`

```python
import os
import tempfile

os.environ.update(
    ANTHROPIC_API_KEY="test-key",
    SECRET_KEY="test-secret",
    DATABASE_URL=f"sqlite:///{tempfile.mkdtemp()}/test.db",
)

import anthropic
import httpx2
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

from app import ai_client, chat_service
from app.database import Base, engine
from app.main import app

REQUEST = httpx2.Request("POST", "https://api.test/v1/messages")


@pytest.fixture
def client():
    Base.metadata.drop_all(engine)
    with TestClient(app, follow_redirects=False) as test_client:
        yield test_client


@pytest.fixture
def ai(monkeypatch):
    """AI를 부르지 않고, 전달된 messages를 기록한다."""
    calls = []

    def fake_ask(messages):
        calls.append(messages)
        return f"답변 {len(calls)}"

    monkeypatch.setattr(chat_service, "ask_ai", fake_ask)
    return calls


def sign_up(client, username="alice"):
    return client.post("/signup", data={"username": username, "password": "password1"})


def ask(client, question):
    return client.post("/api/chat", json={"question": question})


def test_anonymous_user_is_blocked(client, ai):
    assert client.get("/").headers["location"] == "/login"
    assert ask(client, "안녕").status_code == 401
    assert ai == []


def test_signup_login_logout(client):
    assert client.post("/signup", data={"username": "a", "password": "password1"}).status_code == 400
    assert client.post("/signup", data={"username": "alice", "password": "short"}).status_code == 400
    assert sign_up(client).status_code == 303
    assert client.get("/").status_code == 200
    assert client.post("/logout").status_code == 303
    assert client.get("/").status_code == 303
    assert sign_up(client).status_code == 409
    assert client.post("/login", data={"username": "alice", "password": "wrong"}).status_code == 401
    assert client.post("/login", data={"username": "nobody", "password": "x" * 100}).status_code == 401
    assert client.post("/login", data={"username": "alice", "password": "password1"}).status_code == 303


def test_previous_turns_are_sent_as_context(client, ai):
    sign_up(client)
    ask(client, "첫 질문")
    ask(client, "둘째 질문")
    assert ai[1] == [
        {"role": "user", "content": "첫 질문"},
        {"role": "assistant", "content": "답변 1"},
        {"role": "user", "content": "둘째 질문"},
    ]


def test_context_keeps_only_recent_turns(client, ai):
    sign_up(client)
    for number in range(8):
        ask(client, f"질문 {number}")
    assert len(ai[-1]) == chat_service.CONTEXT_TURNS * 2 + 1
    assert ai[-1][0]["content"] == "질문 2"


def test_users_cannot_see_each_other(client, ai):
    sign_up(client, "alice")
    ask(client, "앨리스의 질문")
    client.post("/logout")
    sign_up(client, "bob")
    ask(client, "밥의 질문")
    assert [chat["question"] for chat in client.get("/api/me/chats").json()["chats"]] == ["밥의 질문"]
    assert len(ai[-1]) == 1


@pytest.mark.parametrize("question", ["", "   ", "가" * 1001])
def test_invalid_question_never_reaches_ai(client, ai, question):
    sign_up(client)
    response = ask(client, question)
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "INVALID_INPUT"
    assert ai == []


def status_error(cls, status):
    return cls("fail", response=httpx2.Response(status, request=REQUEST), body=None)


@pytest.mark.parametrize(
    ("exception", "status", "code"),
    [
        (anthropic.APITimeoutError(request=REQUEST), 504, "AI_TIMEOUT"),
        (anthropic.APIConnectionError(request=REQUEST), 502, "AI_UNREACHABLE"),
        (status_error(anthropic.RateLimitError, 429), 503, "AI_BUSY"),
        (status_error(anthropic.InternalServerError, 529), 503, "AI_BUSY"),
        (status_error(anthropic.AuthenticationError, 401), 502, "AI_ERROR"),
    ],
)
def test_ai_failure_is_reported_and_saved(client, monkeypatch, exception, status, code):
    def fail(**_):
        raise exception

    monkeypatch.setattr(ai_client.client.messages, "create", fail)
    sign_up(client)
    response = ask(client, "질문")
    assert (response.status_code, response.json()["error"]["code"]) == (status, code)
    saved = client.get("/api/me/chats").json()["chats"][0]
    assert (saved["answer"], saved["error_code"]) == (None, code)
    assert client.get("/healthz").status_code == 200


def test_answer_is_returned_even_if_saving_fails(client, ai, monkeypatch, caplog):
    sign_up(client)
    real_commit = chat_service.Session.commit

    def fail_on_insert(session):
        if session.new:
            raise OperationalError("INSERT", {}, Exception("database is locked"))
        real_commit(session)

    monkeypatch.setattr(chat_service.Session, "commit", fail_on_insert)
    response = ask(client, "질문")
    assert response.json()["answer"] == "답변 1"
    assert response.json()["saved"] is False
    assert "db_save_failed" in caplog.text
```

```bash
pip install pytest httpx coverage
coverage run --source=app -m pytest && coverage report
```

#### `scripts/check_logs.sql`

```sql
-- 실행: sqlite3 -header -column chatbot.db < scripts/check_logs.sql
SELECT c.id, u.username, c.created_at,
       substr(c.question, 1, 30) AS question,
       substr(c.answer, 1, 30)   AS answer,
       c.error_code, c.request_id
FROM chats AS c
JOIN users AS u ON u.id = c.user_id
ORDER BY c.id DESC
LIMIT 20;
```

```bash
sqlite3 -header -column chatbot.db < scripts/check_logs.sql
```

---

## 7단계. 배포

Ubuntu 서버 1대(예: B3-1에서 만든 것과 같은 EC2)와 도메인을 기준으로 합니다. 아래 `chat.example.com`은 팀 도메인으로 바꿉니다. 이 단계의 명령은 이 문서를 쓰면서 실제 서버에서 실행해 보지 않았으므로, 먼저 연습용 서버에서 확인하세요.

```text
인터넷 ─443→ Nginx (HTTPS) ─127.0.0.1:8000→ Uvicorn (FastAPI) → /srv/chatbot/chatbot.db
```

**1) 코드와 환경 변수**

```bash
sudo apt update && sudo apt install -y python3-venv nginx sqlite3 git
sudo adduser --system --group --home /srv/chatbot chatbot
sudo -u chatbot git clone https://github.com/<팀>/<저장소>.git /srv/chatbot/src
cd /srv/chatbot/src
sudo -u chatbot python3 -m venv .venv
sudo -u chatbot .venv/bin/pip install -r requirements.txt
sudo -u chatbot cp .env.example .env && sudo chmod 600 .env
sudo -u chatbot nano .env
```

서버의 `.env`는 `DATABASE_URL=sqlite:////srv/chatbot/chatbot.db`(슬래시 4개는 절대 경로), `SESSION_HTTPS_ONLY=1`로 둡니다.

**2) systemd: 서버를 다시 켜도, 앱이 죽어도 자동 실행** (`/etc/systemd/system/chatbot.service`)

```ini
[Unit]
Description=AI chatbot
After=network-online.target
Wants=network-online.target

[Service]
User=chatbot
WorkingDirectory=/srv/chatbot/src
ExecStart=/srv/chatbot/src/.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now chatbot
curl -s http://127.0.0.1:8000/healthz      # {"status":"ok"}
```

**3) Nginx** (`/etc/nginx/sites-available/chatbot`)

```nginx
server {
    listen 80;
    server_name chat.example.com;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 90s;   # 앱의 최대 대기(30초 × 2)보다 길게
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/chatbot /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo apt install -y certbot python3-certbot-nginx && sudo certbot --nginx -d chat.example.com
```

**4) 확인**

- [ ] 보안 그룹에서 80, 443만 전체 공개, 22는 내 IP만, 8000은 닫힘
- [ ] **휴대폰 데이터**로 접속해 가입하고 질문하기 (같은 Wi-Fi로 확인하면 외부 접속이 증명되지 않음)
- [ ] `sudo reboot` 뒤에도 접속됨
- [ ] `sudo journalctl -u chatbot -f`에 이벤트 로그가 보임

`proxy_read_timeout`의 기본값은 60초입니다. 그대로 두면 앱이 오류 안내를 돌려주기 전에 Nginx가 먼저 끊어, 사용자는 JSON이 아닌 504 HTML을 받습니다.

> **Railway, Render 같은 서비스를 쓴다면** 재배포할 때 컨테이너의 파일이 사라집니다. 영구 볼륨을 붙이고 `DATABASE_URL`을 그 경로로 지정하세요. 배포 후 대화를 하나 남기고 다시 배포해, 기록이 남아 있는지 확인합니다.

---

## 8단계. 문서와 제출 점검

### README에 들어갈 내용

| 제목 | 내용 |
| --- | --- |
| 서비스 주소 | 배포 URL, 평가용 계정 전달 방법(비밀번호는 README에 쓰지 않음) |
| 프로젝트 개요 | 문제 정의, 타겟 사용자, 핵심 시나리오 |
| 시스템 구조 | 7단계 그림 + 1단계의 파일별 역할 |
| API 명세 | 아래 표 + 요청/응답 예시 |
| DB 구조 | 2단계 ERD |
| 실행과 배포 | 1단계, 7단계 명령, 환경 변수 이름 목록 |
| DB 확인 | `check_logs.sql` 실행법, `GET /api/me/chats` |
| 팀 | 구성원별 역할, 작업 요약, 대표 PR 링크 |

| API | 요청 | 성공 | 실패 |
| --- | --- | --- | --- |
| `POST /api/chat` | `{"question": "배포 방법 알려줘"}` | `{"request_id": "…", "answer": "…", "saved": true}` | 401, 422, 502, 503, 504 |
| `GET /api/me/chats?limit=20&before_id=` | 없음 | `{"username": "alice", "chats": [{"id", "created_at", "question", "answer", "error_code", "request_id"}]}` | 401, 422 |

오류는 모두 `{"error": {"code": "AI_TIMEOUT", "message": "…"}}` 형식입니다.

### 제출 점검표

- [ ] **4-1** 질문과 답변이 같은 화면에 보인다
- [ ] **4-2** 로그아웃 상태에서 `/`는 로그인으로 가고, `curl -X POST <주소>/api/chat`은 401
- [ ] **4-3** "내가 방금 뭘 물어봤지?"에 맞게 답한다. 브라우저에 API 키가 없다
- [ ] **4-4** `check_logs.sql`에 사용자, 시각, 질문, 응답이 나온다
- [ ] **4-5** 이벤트 로그 4종, 타임아웃 안내, 빈 입력 차단
- [ ] **4-6** 휴대폰 데이터로 접속된다
- [ ] **4-7** `git shortlog -sne --no-merges main`에서 팀원 모두 10회 이상, 병합된 PR이 있다
- [ ] **6-1** `git log --all -- .env` 결과가 비어 있다
- [ ] README의 역할 표가 Git 이력과 일치한다

### 평가 직전

1. 배포 주소에 접속해 질문을 하나 보내 봅니다. AI 크레딧 잔액도 확인합니다.
2. [시연 재생기](../demo/player/index.html)를 브라우저로 열어 둡니다. 실제 서비스를 먼저 보여 주고, 타임아웃이나 DB 저장 실패처럼 현장에서 만들기 어려운 상황은 재생기로 설명합니다.
3. 팀 코드가 참조 구현과 달라졌다면 재생기를 다시 만듭니다.

```bash
source .venv/bin/activate
python demo/player/record.py --app-dir .    # app/ 폴더를 실행해 index.html을 새로 기록
```

API 경로나 로그 이벤트 이름을 바꿨다면 `demo/player/scenario.py`도 맞춰야 합니다. 재생기의 AI 답변은 대역 서버가 만든 것이므로 평가자에게 그렇게 설명하세요.
