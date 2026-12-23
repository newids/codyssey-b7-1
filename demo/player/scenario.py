"""시연 순서와 설명. 화면에 나오는 값은 record.py가 실제 실행에서 가져온다."""

DEPLOY_QUESTION = "배포 방법 알려줘"
RECALL_QUESTION = "내가 방금 뭘 물어봤지?"
SLOW_QUESTION = "긴 글 요약해줘"
BUSY_QUESTION = "요금제 알려줘"
LOCK_QUESTION = "환불 규정 알려줘"
ANSWERS = {
    DEPLOY_QUESTION: "서버에 코드를 올리고 .env를 만든 뒤, systemd로 앱을 실행하고 Nginx로 외부 요청을 연결하면 됩니다.",
    LOCK_QUESTION: "환불 규정은 제가 가진 정보에 없습니다. 담당자에게 문의해 주세요.",
}

EVENTS = {
    "auth_required": {
        "at": "server", "tone": "bad", "title": "로그인 확인에서 차단",
        "text": "세션 쿠키에 user_id가 없습니다. AI 호출 코드까지 가지 않으므로 비용도 들지 않습니다.",
    },
    "request_received": {
        "at": "server", "title": "요청 수신",
        "text": "세션 쿠키의 user_id로 사용자를 찾고 로그를 남깁니다. 질문 내용은 개인정보일 수 있어 로그에 쓰지 않습니다.",
    },
    "input_rejected": {
        "at": "server", "tone": "bad", "title": "입력 검증에서 차단",
        "text": "Pydantic이 앞뒤 공백을 지우고 1~1000자인지 확인합니다. 로그의 reason에 어떤 규칙을 어겼는지 남습니다.",
    },
    "context_loaded": {
        "at": "db", "to": "server", "title": "이전 대화 조회",
        "text": "같은 사용자의 성공한 대화 중 최근 5개를 가져옵니다. 로그의 turns가 가져온 개수입니다.",
    },
    "ai_call_start": {
        "at": "server", "to": "ai", "title": "AI API 호출",
        "text": "이전 대화 뒤에 새 질문을 붙여 보냅니다. API 키는 서버에만 있고 브라우저로 나가지 않습니다.",
    },
    "ai_call_success": {
        "at": "ai", "to": "server", "tone": "good", "title": "AI 응답 수신",
        "text": "답변 글자만 꺼내고, 걸린 시간을 latency_ms로 남깁니다.",
    },
    "ai_call_failed": {
        "at": "ai", "to": "server", "tone": "bad", "title": "AI 호출 실패",
        "text": "SDK 예외를 잡아 서비스 오류 코드로 바꿉니다. error는 사용자에게 보인 코드, cause는 실제 원인입니다.",
    },
    "db_save_success": {
        "at": "server", "to": "db", "tone": "good", "title": "DB 저장 성공",
        "text": "질문과 결과가 chats에 한 행으로 쌓였습니다. request_id가 로그와 같아서 서로 찾아갈 수 있습니다.",
    },
    "db_save_failed": {
        "at": "server", "to": "db", "tone": "bad", "title": "DB 저장 실패",
        "text": "다른 연결이 쓰기 잠금을 쥐고 있어 5초를 기다린 뒤 실패했습니다. 롤백하고 원인을 로그에 남깁니다.",
    },
}


def ask(question: str, **values: object) -> dict:
    return {
        "who": "alice", "method": "POST", "path": "/api/chat", "json": {"question": question},
        "title": "질문 보내기", "text": "화면의 JavaScript가 질문을 JSON으로 보냅니다. 페이지는 이동하지 않습니다.",
        "expect": 200, **values,
    }


CHAPTERS = [
    {
        "id": "guard", "title": "접근 제어", "goal": "비로그인 사용자는 챗봇을 쓸 수 없다 (4‑2)",
        "steps": [
            {
                "who": "비로그인", "method": "GET", "path": "/", "expect": 303,
                "title": "채팅 화면을 바로 열기", "text": "로그인하지 않고 주소창에 직접 입력한 상황입니다.",
                "result": "로그인 화면으로 이동", "why": "화면 요청은 303으로 로그인 페이지에 보냅니다.",
            },
            ask("안녕", who="비로그인", expect=401, text="화면을 거치지 않고 API를 직접 호출한 상황입니다.",
                result="401로 거절", why="API 요청은 JSON 오류로 거절합니다. 버튼을 숨기는 것이 아니라 서버가 막습니다.",
                qa=["화면에서 버튼만 숨기면 안 되나요?", "curl로 API를 직접 부르면 뚫립니다. 그래서 경로마다 서버가 로그인 여부를 확인합니다."]),
        ],
    },
    {
        "id": "login", "title": "가입과 로그인", "goal": "회원가입과 로그인이 동작하고 실패 이유가 보인다 (4‑2)",
        "steps": [
            {
                "who": "alice", "method": "POST", "path": "/signup", "expect": 400,
                "form": {"username": "alice", "password": "short"},
                "title": "짧은 비밀번호로 가입", "text": "비밀번호가 5자입니다.",
                "result": "규칙 안내", "why": "400과 함께 폼에 이유를 보여 줍니다. users 테이블은 그대로 비어 있습니다.",
            },
            {
                "who": "alice", "method": "POST", "path": "/signup", "expect": 303,
                "form": {"username": "alice", "password": "password1"},
                "title": "올바른 값으로 가입", "text": "비밀번호를 bcrypt로 해시한 뒤 저장합니다.",
                "result": "가입 완료, 바로 로그인", "why": "users에 해시만 저장됐고, 서명된 세션 쿠키가 발급됐습니다.",
                "qa": ["쿠키의 user_id를 바꾸면 다른 사람이 되나요?", "안 됩니다. SECRET_KEY로 만든 서명이 맞지 않아 빈 세션으로 처리됩니다."],
            },
            {
                "who": "alice", "method": "POST", "path": "/logout", "expect": 303,
                "title": "로그아웃", "text": "세션을 비웁니다. 상태를 바꾸는 요청이라 GET이 아니라 POST입니다.",
                "result": "로그인 화면으로 이동", "why": "이제 채팅 화면을 열면 다시 로그인으로 보냅니다.",
            },
            {
                "who": "alice", "method": "POST", "path": "/login", "expect": 401,
                "form": {"username": "alice", "password": "wrong-password"},
                "title": "틀린 비밀번호로 로그인", "text": "입력값을 저장된 해시와 비교합니다.",
                "result": "로그인 실패", "why": "아이디와 비밀번호 중 무엇이 틀렸는지 알려 주지 않습니다. 가입된 아이디를 알아내지 못하게 하기 위해서입니다.",
            },
            {
                "who": "alice", "method": "POST", "path": "/login", "expect": 303,
                "form": {"username": "alice", "password": "password1"},
                "title": "올바른 비밀번호로 로그인", "text": "해시가 일치합니다.",
                "result": "채팅 화면으로 이동", "why": "세션 쿠키가 새로 발급됐습니다.",
            },
        ],
    },
    {
        "id": "ask", "title": "질문과 응답", "goal": "질문 수신 → AI 호출 → 저장 → 응답 (4‑1, 4‑3, 4‑4)",
        "steps": [
            ask(DEPLOY_QUESTION, result="답변 표시", why="같은 화면에 답변이 나타났습니다. 로그 5줄이 처리 순서와 같습니다.",
                qa=["저장을 응답보다 먼저 하는 이유는요?", "사용자가 본 답변은 기록에도 있어야 추적할 수 있기 때문입니다. 저장은 AI 호출에 비해 아주 짧습니다."]),
        ],
    },
    {
        "id": "context", "title": "문맥 유지", "goal": "직전 대화를 기억하는 것처럼 답한다 (4‑3)",
        "steps": [
            ask(RECALL_QUESTION, result="직전 질문을 알고 답함",
                why="AI가 기억한 것이 아닙니다. 서버가 보낸 messages에 이전 질문과 답변이 들어 있었습니다.",
                qa=["왜 전체 대화가 아니라 최근 5개인가요?", "보낸 글자만큼 비용과 시간이 늘기 때문입니다. 대신 6번째 이전 대화는 답변에 반영되지 않습니다."]),
        ],
    },
    {
        "id": "input", "title": "입력 검증", "goal": "빈 입력과 너무 긴 입력을 막는다 (4‑5)",
        "steps": [
            ask("   ", expect=422, title="공백만 보내기", text="화면에서도 막지만, API를 직접 부른 상황을 가정합니다.",
                result="422로 거절", why="AI를 호출하지 않았고 DB에도 쌓이지 않았습니다."),
            ask("가" * 1001, expect=422, title="1001자 보내기", text="한도를 한 글자 넘겼습니다.",
                result="422로 거절", why="reason이 string_too_long으로 바뀌었습니다.",
                qa=["HTML의 maxlength로 충분하지 않나요?", "브라우저 검증은 편의를 위한 것이고 우회할 수 있습니다. 서버 검증이 실제 방어선입니다."]),
        ],
    },
    {
        "id": "failure", "title": "AI 장애", "goal": "AI가 실패해도 서비스는 계속 동작한다 (4‑5, 6‑2)",
        "steps": [
            ask(SLOW_QUESTION, expect=504, text="대역 AI 서버가 일부러 3초 동안 답하지 않습니다. 기록할 때 타임아웃은 2초입니다.",
                result="지연 안내", why="504와 안내 문구를 돌려줍니다. 실패한 질문도 error_code와 함께 저장됐습니다.",
                qa=["타임아웃이 30초면 최대 30초를 기다리나요?", "아닙니다. 재시도가 1번 있으면 두 번 기다리므로 60초 남짓입니다. Nginx 타임아웃은 그보다 길어야 합니다."]),
            ask(BUSY_QUESTION, expect=503, text="이번에는 대역 AI 서버가 529(과부하)를 돌려줍니다.",
                result="혼잡 안내", why="원인이 달라서 코드도 AI_BUSY로 다릅니다. 로그의 cause로 실제 예외를 확인합니다."),
            {
                "who": "alice", "method": "GET", "path": "/healthz", "expect": 200,
                "title": "서버가 살아 있는지 확인", "text": "두 번 연속 실패한 직후입니다.",
                "result": "정상", "why": "예외를 요청 안에서 처리했으므로 서버 프로세스는 영향을 받지 않았습니다.",
            },
        ],
    },
    {
        "id": "save", "title": "DB 저장 실패", "goal": "저장 성공과 실패가 모두 로그에 남는다 (4‑5, 6‑2)",
        "steps": [
            ask(LOCK_QUESTION, lock_db=True, text="다른 프로그램이 DB 쓰기 잠금을 쥐고 있는 상황을 만들었습니다.",
                result="답변은 주고, 저장 실패를 알림", why="이미 받은 답변을 버리지 않고 saved: false로 알립니다. chats에는 새 행이 없습니다.",
                qa=["500 오류로 처리하지 않은 이유는요?", "답변은 정상이고 비용도 이미 냈습니다. 사용자가 다시 묻게 하는 것보다 답을 주고 저장 실패를 알리는 편이 낫다고 판단했습니다."]),
        ],
    },
    {
        "id": "history", "title": "로그 조회", "goal": "사용자 기준으로 대화를 조회하고 추적한다 (4‑4)",
        "steps": [
            {
                "who": "alice", "method": "GET", "path": "/api/me/chats", "expect": 200,
                "title": "내 대화 조회", "text": "쿠키 말고는 아무것도 보내지 않습니다.",
                "result": "내 기록 4건", "why": "질문, 응답, 시각이 최신순으로 나옵니다. 저장에 실패한 질문은 없습니다.",
            },
            {
                "who": "bob", "method": "POST", "path": "/signup", "expect": 303,
                "form": {"username": "bob", "password": "password2"},
                "title": "다른 사용자 가입", "text": "bob이 새로 가입합니다.",
                "result": "bob 로그인", "why": "users에 두 번째 행이 생겼습니다.",
            },
            {
                "who": "bob", "method": "GET", "path": "/api/me/chats", "expect": 200,
                "title": "bob의 대화 조회", "text": "alice와 같은 주소를 호출합니다.",
                "result": "0건", "why": "alice의 기록은 보이지 않습니다.",
                "qa": ["주소를 바꿔 남의 기록을 볼 수 있나요?", "주소에 사용자 번호가 없습니다. 서버가 세션의 user_id로만 조회하므로 바꿀 값이 없습니다."],
            },
            {
                "who": "bob", "sql": "scripts/check_logs.sql",
                "title": "평가자용 SQL로 확인", "text": "서버에서 스크립트를 실행하면 모든 사용자의 최근 대화가 나옵니다. request_id로 서버 로그를 검색하면 한 요청의 전 과정을 따라갈 수 있습니다.",
                "qa": ["‘답이 안 와요’라는 문의가 오면 어떻게 찾나요?", "이 표에서 사용자와 시각으로 request_id를 찾고, 그 값으로 로그를 검색해 error와 cause를 확인합니다."],
            },
        ],
    },
]
