const DURATION = 75;
const START = [4.5, 11, 17.2, 23.4, 30.4, 46.6, 52.6, 58.8, 64.6]; // 단계별 시작
const RESULT = 69.6;
const STAGES = [["팀 규칙", 12], ["뼈대", 8], ["DB", 10], ["로그인", 20], ["AI·저장", 24], ["화면", 14], ["테스트", 12], ["배포", 12], ["문서", 8]];
const world = document.querySelector("#world");
const cover = document.querySelector("#cover");
const TICK = `<span class="tick"><svg viewBox="0 0 24 24"><path d="M4 13l5 5L20 6" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
const route = []; // 질문(점)이 지나는 길: [시각, x, y]
const at = (left, top, width, height) => `left:${left}px;top:${top}px;` + (width ? `width:${width}px;` : "") + (height ? `height:${height}px;` : "");

function scene(n, title, caption) {
  const { x, y } = origin(n);
  const cell = html(world, `<section class="cell" style="${at(x, y)}"><svg></svg></section>`);
  const add = (markup) => html(cell, markup);
  const go = (t, px, py) => route.push([t, x + px, y + py]);
  const s = START[n];
  rise(add(`<div class="no">${n}단계 · ${STAGES[n][1]}시간</div>`), s + 0.35);
  const head = add(`<div class="h">${title}</div>`);
  const cap = add(`<div class="cap">${caption}</div>`);
  rise(head, s + 0.42);
  rise(cap, s + 0.55);
  return { s, add, go, svg: cell.querySelector("svg"), head, cap };
}

function teamRules() {
  const { s, add, go, svg } = scene(0, "역할과 브랜치부터 정합니다", "기능마다 브랜치 하나, 병합은 PR로만");
  [["main", 420], ["develop", 590]].forEach(([name, y], i) => {
    rise(add(`<div class="label mono" style="${at(140, y - 20)}">${name}</div>`), s + 0.8 + i * 0.15);
    line(svg, `M330 ${y}H1780`, s + 0.8 + i * 0.15, 1.2);
  });
  [["feature/login", 420], ["feature/chat-api", 780], ["feature/chat-ui", 1140]].forEach(([name, x], i) => {
    const t = s + 1.5 + i * 0.35;
    line(svg, `M${x} 590C${x + 60} 590 ${x + 40} 770 ${x + 110} 770H${x + 230}C${x + 300} 770 ${x + 280} 590 ${x + 340} 590`, t, 1, "wire b");
    rise(add(`<div class="label mono" style="${at(x + 30, 806)};font-size:28px">${name}</div>`), t + 0.2);
    pop(add(`<div class="tag blue" style="${at(x + 303, 562)}">PR</div>`), t + 1);
  });
  line(svg, "M1550 590C1610 590 1590 420 1650 420", s + 3.5, 0.6, "wire b");
  pop(add(`<div class="tag blue" style="${at(1613, 392)}">PR</div>`), s + 4.1);
  rise(add(`<div class="label" style="${at(1000, 480)}">다른 팀원 1명이 승인하면 병합</div>`), s + 3.2);
  go(s + 0.9, 330, 590); go(s + 1.6, 420, 590); go(s + 2.1, 530, 770); go(s + 2.6, 650, 770); go(s + 3.1, 760, 590);
  go(s + 4, 1550, 590); go(s + 4.5, 1650, 420); go(s + 5.2, 1780, 420); go(s + 6, 1780, 420);
}

function skeleton() {
  const { s, add, go } = scene(1, "프로젝트 뼈대를 잡습니다", "고칠 이유가 다르면 파일도 나눕니다");
  const files = [["main.py", "앱 조립"], ["config.py", "환경 변수"], ["models.py", "테이블"], ["security.py", "로그인 확인"], ["ai_client.py", "AI 호출"], ["chat_service.py", "처리 순서"], ["routers/", "주소"], ["templates/", "화면"]];
  rise(add(`<div class="label mono" style="${at(140, 350)};color:var(--blue)">app/</div>`), s + 0.8);
  files.forEach(([name, role], i) => {
    rise(add(`<div class="panel row" style="${at(140 + (i % 2) * 480, 410 + Math.floor(i / 2) * 122, 460, 104)};padding:0 26px;gap:0;justify-content:space-between"><b class="mono" style="font-size:28px">${name}</b><span style="font-size:27px;color:var(--mute)">${role}</span></div>`), s + 0.95 + i * 0.1);
  });
  const git = add(`<div class="panel" style="${at(1220, 610, 560, 274)}"><div class="label" style="margin-bottom:10px">GitHub 저장소</div><div class="mono" style="font-size:27px;line-height:1.65;color:var(--mute)">app/<br>.gitignore<br>.env.example</div></div>`);
  rise(git, s + 1.3);
  const env = add(`<div class="box" style="${at(1340, 360, 320, 120)};background:var(--ink);color:#fff"><span class="mono">.env</span><small style="color:#c9d3f7">API 키, 서명 키</small></div>`);
  pop(env, s + 1.9);
  animate(env, s + 2.7, 1, [{ transform: "none" }, { transform: "translateY(112px)", offset: 0.45 }, { transform: "translateY(-16px)", offset: 0.75 }, { transform: "none" }], { ease: "ease-in-out", fill: "none" });
  const block = add(`<div class="tag bad" style="${at(1328, 526)}">.gitignore가 막음</div>`);
  pop(block, s + 3.3);
  go(s + 0.9, 1120, 380); go(s + 4, 1120, 380); go(s + 5.7, 1120, 380);
}

function database() {
  const { s, add, go, svg } = scene(2, "대화를 저장할 테이블을 만듭니다", "사용자와 대화는 SQLite 파일 하나에 담습니다");
  const field = ([name, note]) => `<div class="field">${name}<span>${note}</span></div>`;
  const users = add(`<div class="panel" style="${at(140, 430, 520, 340)}"><div class="label mono" style="margin:0 16px 12px">users</div>${[["id", "번호"], ["username", "아이디"], ["password_hash", "해시만 저장"], ["created_at", "가입 시각"]].map(field).join("")}</div>`);
  const chats = add(`<div class="panel" style="${at(1000, 340, 780, 560)}"><div class="label mono" style="margin:0 16px 12px">chats</div>${[["id", "번호"], ["user_id", "누가"], ["created_at", "언제"], ["question", "질문"], ["answer", "응답"], ["request_id", "로그에서 찾을 번호"], ["error_code", "실패도 기록"], ["latency_ms", "걸린 시간"]].map(field).join("")}</div>`);
  rise(users, s + 0.8); rise(chats, s + 1.1);
  line(svg, "M660 520H820C840 520 830 490 850 490H1000", s + 1.6, 0.7, "wire b");
  rise(add(`<div class="label" style="${at(690, 450)}">1</div>`), s + 1.9);
  rise(add(`<div class="label" style="${at(955, 430)}">N</div>`), s + 2.1);
  [...chats.querySelectorAll(".field")].forEach((node, i) => {
    animate(node, s + 1.3 + i * 0.09, 0.5, [{ opacity: 0, transform: "translateX(40px)" }, { opacity: 1, transform: "none" }]);
    if (i >= 5) tint(node, s + 3.6 + i * 0.12, "#d9f5e5");
    if (i === 3) tint(node, s + 3, "#ffd9ca");
  });
  rise(add(`<div class="label" style="${at(690, 740)};color:var(--good)">추적용 필드<br>3개 추가</div>`), s + 4.2);
  go(s + 0.9, 740, 330); go(s + 2.3, 740, 330); go(s + 3, 965, 608); go(s + 5.7, 965, 608);
}

function login() {
  const { s, add, go, svg } = scene(3, "로그인한 사람만 쓸 수 있습니다", "버튼만 숨겨서는 못 막으니 서버가 요청마다 확인합니다");
  line(svg, "M480 570H1440", s + 0.9, 0.8);
  const user = add(`<div class="box" style="${at(140, 480, 340, 180)}">브라우저</div>`);
  const bot = add(`<div class="box" style="${at(1440, 480, 340, 180)}">챗봇<small class="mono">/api/chat</small></div>`);
  const gates = [["420px", "50% 0", "20px 20px 0 0"], ["570px", "50% 100%", "0 0 20px 20px"]].map(([top, pivot, radius]) =>
    add(`<div style="left:940px;top:${top};width:40px;height:150px;background:var(--ink);border-radius:${radius};transform-origin:${pivot}"></div>`));
  rise(user, s + 0.7); rise(bot, s + 0.8);
  for (const gate of gates) {
    animate(gate, s + 0.9, 0.5, [{ transform: "scaleY(0)" }, { transform: "none" }]);
    animate(gate, s + 1.95, 0.4, [{ backgroundColor: "#0b1020" }, { backgroundColor: "#b81824", offset: 0.3 }, { backgroundColor: "#0b1020" }], { fill: "none" });
    animate(gate, s + 4.35, 0.5, [{ transform: "none", backgroundColor: "#0b1020" }, { transform: "scaleY(.5)", backgroundColor: "#0b7a42" }], { fill: "forwards" });
  }
  const out = add(`<div class="tag" style="${at(140, 680)};color:var(--mute);padding-left:0">비로그인</div>`);
  rise(out, s + 1); hide(out, s + 3.6);
  pop(add(`<div class="tag good" style="${at(140, 690)}">로그인됨 · 세션 쿠키</div>`), s + 3.9);
  const steps = [["POST /api/chat", "401", "로그인이 필요합니다", "bad", 2], ["POST /signup", "303", "비밀번호 해시 저장, 세션 쿠키 발급", "good", 3.5], ["POST /api/chat", "200", "통과", "good", 5.3]];
  steps.forEach(([request, status, note, tone, t], i) => {
    rise(add(`<div class="row" style="${at(620, 760 + i * 56)};font-size:29px"><span class="mono" style="width:270px">${request}</span><span class="tag ${tone} mono" style="font-size:27px;padding:3px 14px">${status}</span>${note}</div>`), s + t, 16);
  });
  go(s + 0.9, 480, 570); go(s + 1.3, 480, 570); go(s + 2, 918, 570); go(s + 2.7, 480, 570); go(s + 4.4, 480, 570); go(s + 5.4, 1440, 570); go(s + 6.5, 1440, 570);
}

const logLine = ({ level, text }) => {
  const [event, ...rest] = text.split(" ");
  return `<div class="log${level === "ERROR" ? " err" : ""}">${level.padEnd(5, "\u00a0")} <b>${event}</b> ${rest.join(" ")}</div>`;
};

function pipeline() {
  const { s, add, go, svg, head, cap } = scene(4, "질문이 들어와서 답이 나가기까지", "이전 대화를 찾아 AI를 부르고 답을 저장한 뒤 돌려줍니다");
  const swap = (title, caption, t) => {
    const nodes = [add(`<div class="h">${title}</div>`), add(`<div class="cap">${caption}</div>`)];
    nodes.forEach((node, i) => rise(node, t + 0.2 + i * 0.1));
    return nodes;
  };
  const [t2, t3] = [s + 7.6, s + 11.4];
  [head, cap].forEach((node) => hide(node, t2));
  swap("이전 대화도 같이 보냅니다", "AI는 앞 대화를 기억하지 못해서 서버가 최근 5개를 붙여 보냅니다", t2).forEach((node) => hide(node, t3));
  swap("AI 호출이 실패해도 서버는 계속 돕니다", "화면에 오류 코드를 띄우고 실패한 질문도 저장합니다", t3);
  line(svg, "M460 510H800", s + 0.9); line(svg, "M1120 480C1280 480 1290 410 1460 410", s + 1); line(svg, "M1120 540C1280 540 1290 610 1460 610", s + 1.1);
  const boxes = [["브라우저", "질문 입력", 140, 425, 320, 170], ["FastAPI", "인증 · 검증 · 처리", 800, 410, 320, 200], ["AI API", "답변 생성", 1460, 340, 320, 140], ["SQLite", "users · chats", 1460, 540, 320, 140]]
    .map(([name, note, ...box], i) => { const node = add(`<div class="box" style="${at(...box)}">${name}<small>${note}</small></div>`); rise(node, s + 0.7 + i * 0.1); return node; });
  const [, , ai] = boxes;
  const P = { browser: [460, 510], left: [800, 510], up: [1120, 480], ai: [1460, 410], down: [1120, 540], db: [1460, 610] };
  const run = (t, stops) => stops.forEach(([dt, name]) => go(t + dt, ...P[name]));
  // 1) 정상 처리
  const logs = add(`<div class="panel" style="${at(140, 698, 1640, 224)}">${DATA.okLogs.map(logLine).join("")}</div>`);
  rise(logs, s + 1);
  [1.9, 3, 3.7, 4.8, 5.8].forEach((t, i) => rise(logs.children[i], s + t, 12));
  run(s, [[1, "browser"], [1.3, "browser"], [1.9, "left"], [2.1, "down"], [2.6, "db"], [3, "down"], [3.4, "up"], [3.6, "up"], [4.1, "ai"], [4.4, "ai"], [4.9, "up"], [5.2, "down"], [5.7, "db"], [6.1, "down"], [6.3, "left"], [6.9, "browser"], [7.6, "browser"]]);
  hide(logs, t2);
  // 2) 문맥
  const context = add(`<div class="panel" style="${at(140, 698, 1640, 224)};display:grid;gap:8px;align-content:center">${DATA.messages.map(({ role, content }) => `<div class="row" style="font-size:28px;line-height:52px;gap:18px"><span class="mono" style="width:170px;color:var(--mute)">${role}</span>${content}</div>`).join("")}</div>`);
  rise(context, t2 + 0.3); hide(context, t3);
  [...context.children].forEach((node, i) => animate(node, t2 + 0.6 + i * 0.35, 0.5, [{ opacity: 0, transform: "translateX(-40px)" }, { opacity: 1, transform: "none" }]));
  animate(context.children[2], t2 + 1.5, 0.3, [{ color: "#0b1020" }, { color: "#c23a08" }], { fill: "forwards" });
  run(t2, [[0.4, "browser"], [0.9, "left"], [1.1, "up"], [1.7, "ai"], [2.1, "ai"], [2.6, "up"], [2.8, "left"], [3.3, "browser"], [3.8, "browser"]]);
  // 3) 실패
  const fail = add(`<div class="panel" style="${at(140, 698, 1640, 224)}">${DATA.failLogs.map(logLine).join("")}<div class="row" style="margin-top:14px"><span class="bub failed" style="max-width:none;padding:10px 20px;font-size:27px">${DATA.failMessage}</span><span class="tag good" style="font-size:26px">다음 요청 /healthz 200</span></div></div>`);
  rise(fail, t3 + 0.3);
  rise(fail.children[0], t3 + 1.9, 12); rise(fail.children[1], t3 + 2.4, 12);
  const [bubble, health] = fail.children[2].children;
  pop(bubble, t3 + 3.1); pop(health, t3 + 3.5);
  tint(ai, t3 + 1.6, "#ffe3e5", "#b81824");
  animate(ai, t3 + 1.6, 0.5, [{ transform: "none" }, { transform: "translateX(-10px)" }, { transform: "translateX(10px)" }, { transform: "translateX(-5px)" }, { transform: "none" }], { fill: "none", ease: "linear" });
  run(t3, [[0.3, "browser"], [0.7, "left"], [0.9, "up"], [1.4, "ai"], [1.8, "ai"], [2.1, "up"], [2.2, "down"], [2.5, "db"], [2.8, "down"], [2.9, "left"], [3.2, "browser"], [4, "browser"]]);
}

function chatScreen() {
  const { s, add, go, head, cap } = scene(5, "답은 같은 화면에<br>뜹니다", "페이지를 옮기지 않고<br>이어서 물어볼 수 있습니다.<br><br>API 키는 서버에만 두고<br>브라우저로 보내지 않습니다.");
  cap.style.top = "350px"; head.style.zIndex = 1;
  const frame = add(`<div class="panel" style="${at(820, 90, 960, 830)};padding:0;background:#f5f7fa"><div class="row" style="padding:24px 34px;font:700 34px var(--sans)">AI 챗봇<span style="margin-left:auto;font:500 28px var(--sans)">alice</span><span class="tag" style="background:#1c5fd4;color:#fff;font-size:25px">로그아웃</span></div><div class="abs" style="left:34px;right:34px;top:116px;display:grid;gap:18px"></div><div class="abs row" style="left:34px;right:34px;bottom:30px;gap:16px"><div style="flex:1;height:88px;border:2px solid #a9b4c2;border-radius:14px;background:#fff;padding:24px;font-size:29px"></div><span class="tag" style="background:#1c5fd4;color:#fff;padding:22px 28px;font-size:29px">보내기</span></div></div>`);
  animate(frame, s + 0.6, 0.9, [{ opacity: 0, transform: "translateY(120px) scale(.94)" }, { opacity: 1, transform: "none" }]);
  const [, list, form] = frame.children;
  const [first, second] = DATA.dialog;
  const bubbles = [["user", first.question], ["bot", first.answer], ["user", second.question], ["bot", second.answer]].map(([role, text]) => html(list, `<div class="bub ${role}">${text}</div>`));
  [1.1, 1.5, 3.5, 4.2].forEach((t, i) => pop(bubbles[i], s + t));
  const input = form.children[0];
  updaters.push((t) => { input.textContent = t < s + 3.4 ? second.question.slice(0, Math.max(0, Math.floor((t - s - 2.2) * 14))) : ""; });
  animate(form.children[1], s + 3.3, 0.25, [{ transform: "none" }, { transform: "scale(.9)" }, { transform: "none" }], { fill: "none" });
  go(s + 0.9, 760, 850); go(s + 3.1, 760, 850); go(s + 3.6, 760, 470); go(s + 5.5, 760, 470);
}

function tests() {
  const { s, add, go } = scene(6, "테스트와 SQL로 확인합니다", "실제 AI는 부르지 않고 실패 상황도 일부러 만들어 검사합니다");
  const rows = [["비로그인 차단", 1], ["가입 · 로그인 · 로그아웃", 1], ["이전 대화 전달, 최근 5개 제한", 2], ["사용자별 기록 분리", 1], ["잘못된 입력 차단", 3], ["AI 실패 안내와 저장", 5], ["DB 저장에 실패해도 답변", 1]];
  rows.forEach(([name, n], i) => {
    const row = add(`<div class="row" style="${at(200, 360 + i * 80, 700, 64)};font:600 33px var(--sans)">${TICK}${name}<span style="margin-left:auto;color:var(--mute);font-weight:500">${n}개</span></div>`);
    rise(row, s + 0.7 + i * 0.08);
    pop(row.firstElementChild, s + 1.35 + i * 0.26);
    go(s + 1.2 + i * 0.26, 160, 392 + i * 80);
  });
  const stat = (left, label, value, suffix) => {
    const node = add(`<div style="${at(left, 340)}"><div style="font:800 120px/1.1 var(--sans);letter-spacing:-.03em;"></div><div class="label" style="color:var(--mute)">${label}</div></div>`);
    rise(node, s + 1.2); count(node.firstElementChild, value, s + 1.3, 1.9, suffix);
  };
  stat(1010, "테스트 모두 통과", DATA.tests.passed, "개"); stat(1400, "코드 커버리지", DATA.tests.coverage, "%");
  const sql = add(`<div class="panel" style="${at(1010, 590, 770, 320)};padding:20px 28px"><div class="mono" style="font-size:25px;color:var(--blue);margin-bottom:10px">check_logs.sql</div>${DATA.chats.map((chat) => `<div class="row" style="font-size:27px;line-height:56px;gap:0"><span class="mono" style="width:50px">${chat.id}</span><span style="width:110px">alice</span><span style="width:340px">${chat.question}</span><span class="mono" style="font-size:24px;color:var(--${chat.error_code ? "bad" : "good"})">${chat.error_code ?? "응답 저장"}</span></div>`).join("")}</div>`);
  rise(sql, s + 2.9);
  [...sql.children].slice(1).forEach((node, i) => rise(node, s + 3.2 + i * 0.15, 14));
  go(s + 5.7, 160, 872);
}

function deploy() {
  const { s, add, go, svg } = scene(7, "외부에서 접속할 수 있게 배포합니다", "리눅스 서버 1대에 Nginx와 systemd를 둡니다");
  const zone = add(`<div style="${at(620, 370, 1160, 400)};border:3px dashed var(--line);border-radius:28px"></div>`);
  rise(zone, s + 0.7);
  rise(add(`<div class="label" style="${at(652, 392)};color:var(--mute)">Ubuntu 서버</div>`), s + 0.8);
  line(svg, "M400 580H680", s + 1, 0.5); line(svg, "M960 580H1080", s + 1.2, 0.4); line(svg, "M1360 580H1480", s + 1.4, 0.4);
  const nodes = [["휴대폰", "모바일 데이터", 140, 260], ["Nginx", "443 · HTTPS", 680, 280], ["Uvicorn", "127.0.0.1:8000", 1080, 280], ["SQLite", "chatbot.db", 1480, 270]].map(([name, note, x, w], i) => {
    const node = add(`<div class="box" style="${at(x, 490, w, 180)}">${name}<small>${note}</small></div>`);
    rise(node, s + 0.8 + i * 0.15);
    return node;
  });
  animate(nodes[2], s + 3.2, 1.2, [{ opacity: 1 }, { opacity: 0.15, offset: 0.25 }, { opacity: 0.15, offset: 0.6 }, { opacity: 1 }], { fill: "none" });
  pop(add(`<div class="tag good" style="${at(1036, 692)};font-size:27px">systemd가 자동으로 재시작</div>`), s + 4.2);
  rise(add(`<div class="row" style="${at(140, 820)};font:600 32px var(--sans)"><span class="ring"></span>팀이 서버에서 가이드의 명령을 직접 실행하고 확인할 단계입니다</div>`), s + 2.4);
  go(s + 0.9, 400, 580); go(s + 1.6, 400, 580); go(s + 2, 680, 580); go(s + 2.2, 960, 580); go(s + 2.5, 1080, 580); go(s + 2.7, 1360, 580); go(s + 3, 1480, 580); go(s + 5.3, 1480, 580);
}

function checklist() {
  const { s, add, go } = scene(8, "요구사항을 하나씩 대조합니다", "README를 쓰고 제출 점검표를 채웁니다");
  const rows = [["4-1", "웹 화면"], ["4-2", "인증과 접근 제어"], ["4-3", "AI 처리와 문맥"], ["4-4", "대화 저장과 조회"], ["4-5", "로그, 예외, 입력 검증"], ["4-6", "외부 접속 배포"], ["4-7", "PR 협업, 팀원별 커밋 10회"]];
  rows.forEach(([id, name], i) => {
    const isDone = i < 5;
    const row = add(`<div class="row" style="${at(200, 350 + i * 80, 1580, 64)};font:600 36px var(--sans)">${isDone ? TICK : '<span class="ring"></span>'}<span class="mono" style="font-size:30px;color:var(--mute);width:80px">${id}</span>${name}<span class="tag${isDone ? " good" : ""}" style="margin-left:auto;font-size:28px${isDone ? "" : ";background:#ffd9ca"}">${isDone ? "참조 구현에서 확인" : "팀이 직접 할 일"}</span></div>`);
    rise(row, s + 0.7 + i * 0.08);
    pop(row.firstElementChild, s + 1.3 + i * 0.25); pop(row.lastElementChild, s + 1.4 + i * 0.25);
    go(s + 1.2 + i * 0.25, 160, 382 + i * 80);
  });
}

function hud() {
  const segs = document.querySelector("#segs");
  const hours = document.querySelector("#hours");
  STAGES.forEach(([name, size], i) => {
    const seg = html(segs, `<div class="seg" style="flex:${size} 0 0"><i><u></u></i>${name}</div>`);
    animate(seg.querySelector("u"), START[i], (START[i + 1] ?? RESULT) - START[i], [{ transform: "scaleX(0)" }, { transform: "none" }], { ease: "linear" });
    animate(seg, START[i], 0.3, [{ color: "#4b5678" }, { color: "#1240e0" }]);
  });
  updaters.push((t) => {
    const total = STAGES.reduce((sum, [, size], i) => sum + size * Math.min(Math.max((t - START[i]) / ((START[i + 1] ?? RESULT) - START[i]), 0), 1), 0);
    hours.innerHTML = `${Math.round(total)}<small> / 120시간</small>`;
  });
}

function opening() {
  const page = html(cover, "<div></div>");
  const question = html(page, `<div class="abs" style="${at(140, 300)};font:600 44px var(--sans);background:var(--q);color:var(--ink);padding:20px 34px;border-radius:26px;min-height:93px"></div>`);
  pop(question, 0.2); type(question, DATA.dialog[0].question, 0.4, 14);
  const title = html(page, `<div class="abs" style="${at(134, 430)};font:800 148px/1.16 var(--sans);letter-spacing:-.035em"><div>질문 하나가</div><div>답이 되기까지</div></div>`);
  [...title.children].forEach((node, i) => animate(node, 1.1 + i * 0.16, 0.9, [{ opacity: 0, transform: "translateY(90px)" }, { opacity: 1, transform: "none" }]));
  rise(html(page, `<div class="abs" style="${at(140, 830)};font:500 42px var(--sans)">AI 챗봇 미션 9단계, 120시간 과정과 결과</div>`), 1.8);
  hide(page, 4.1);
}

function result() {
  const page = html(cover, "<div></div>");
  const t = RESULT + 1.9;
  animate(page, t - 0.1, 0.01, [{ opacity: 0 }, { opacity: 1 }]);
  rise(html(page, `<div class="abs" style="${at(140, 130)};font:800 104px/1.2 var(--sans);letter-spacing:-.03em">여기까지 확인했습니다</div>`), t);
  const stats = [[DATA.tests.passed, "개", "테스트 모두 통과"], [DATA.tests.coverage, "%", "코드 커버리지"], [5, "/7", "기능 요구사항 확인"]];
  stats.forEach(([value, suffix, label], i) => {
    const node = html(page, `<div class="abs" style="${at(140 + i * 560, 370)}"><div style="font:800 190px/1.1 var(--sans);letter-spacing:-.04em;"></div><div style="font:600 40px var(--sans)">${label}</div></div>`);
    rise(node, t + 0.2 + i * 0.12); count(node.firstElementChild, value, t + 0.25 + i * 0.12, 0.9, suffix);
  });
  rise(html(page, `<div class="abs row" style="${at(140, 760)};font:700 46px var(--sans);gap:22px"><span class="tag q" style="font-size:38px">남은 일</span>외부 배포와 팀 협업 기록</div>`), t + 0.7);
  rise(html(page, `<div class="abs" style="${at(140, 930)};font:500 30px var(--sans);color:#dbe3ff">가이드의 참조 구현을 실행한 결과입니다. AI 답변은 실제 AI 대신 대역 서버가 보냈습니다.</div>`), t + 0.9);
}

[teamRules, skeleton, database, login, pipeline, chatScreen, tests, deploy, checklist, hud, opening, result].forEach((build) => build());

// 질문(주황)과 답변(초록)을 나르는 점. 잔상은 조금 전 위치를 다시 그린 것이다.
const p0 = START[4];
const ANSWER_TIMES = [[p0 + 4.25, p0 + 7.4], [p0 + 7.6 + 1.9, p0 + 7.6 + 3.6]];
const FAIL_TIME = [p0 + 11.4 + 1.6, p0 + 11.4 + 4.6];
const within = (t, [from, to]) => t >= from && t < to;
const dots = [7, 6, 5, 4, 3, 2, 1, 0].map((lag) => ({ lag, node: html(world, '<div class="dot"></div>') }));
updaters.push((t) => {
  const color = ANSWER_TIMES.some((span) => within(t, span)) ? "#0b7a42" : within(t, FAIL_TIME) ? "#b81824" : "#ff5a1f";
  for (const { lag, node } of dots) {
    const [x, y] = sample(route, t - lag * 0.022);
    node.style.transform = `translate(${x}px,${y}px) scale(${1 - lag * 0.09})`;
    node.style.opacity = lag ? 0.32 - lag * 0.035 : 1;
    node.style.background = color;
  }
});

// 카메라: [시각, 중심 x, 중심 y, 배율]
const camera = START.flatMap((s, n) => {
  const { x, y } = origin(n);
  const end = START[n + 1] ?? RESULT;
  return [[n ? s + 0.8 : 0, x + 960, y + 540, 1], [end - 0.1, x + 960, y + 540, 1.012]];
});
const middle = [CELL.w + 960, CELL.h + 540, 0.27];
camera.push([RESULT + 1.1, ...middle], [DURATION, ...middle]);
updaters.push((t) => {
  const [x, y, zoom] = sample(camera, t);
  world.style.transform = `translate(960px,540px) scale(${zoom}) translate(${-x}px,${-y}px)`;
});
const hudNode = document.querySelector("#hud");
animate(hudNode, RESULT, 0.4, [{ opacity: 1 }, { opacity: 0 }], { fill: "forwards" });

// 표지는 질문 점이 있는 곳으로 줄어들고, 끝에서는 마지막 단계 위치에서 다시 퍼진다.
updaters.push((t) => {
  const isEnding = t > RESULT;
  const p = isEnding ? smooth(Math.min(Math.max((t - RESULT - 1.35) / 0.65, 0), 1)) : 1 - smooth(Math.min(Math.max((t - 4.2) / 0.8, 0), 1));
  const [x, y] = isEnding ? [1500, 860] : [330, 590];
  cover.style.clipPath = `circle(${p * 2100}px at ${x}px ${y}px)`;
  cover.style.visibility = p > 0 ? "visible" : "hidden";
});
