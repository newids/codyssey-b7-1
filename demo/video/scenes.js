const DURATION = 92; // render.py도 이 줄을 읽는다
const START = [7.9, 14.4, 20.6, 26.8, 35.5, 53.7, 62.3, 69.3, 78.1]; // 단계별 시작
const RESULT = 86.2;
const STAGES = [["팀 규칙", 12], ["뼈대", 8], ["DB", 10], ["로그인", 20], ["AI·저장", 24], ["화면", 14], ["테스트", 12], ["배포", 12], ["문서", 8]];
const world = document.querySelector("#world");
const cover = document.querySelector("#cover");
const TICK = `<span class="tick"><svg viewBox="0 0 24 24"><path d="M4 13l5 5L20 6" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
const route = []; // 질문(점)이 지나는 길: [시각, x, y]
const hiddenDots = []; // 점을 감추는 구간
const hideDot = (from, to) => hiddenDots.push([from, to]);
const at = (left, top, width, height) => `left:${left}px;top:${top}px;` + (width ? `width:${width}px;` : "") + (height ? `height:${height}px;` : "");

function scene(n, title, caption, delay = 0, capDelay = delay) {
  const { x, y } = origin(n);
  const cell = html(world, `<section class="cell" style="${at(x, y)}"><svg></svg></section>`);
  const add = (markup) => html(cell, markup);
  const go = (t, px, py) => route.push([t, x + px, y + py]);
  const s = START[n];
  rise(add(`<div class="no">${n}단계 · ${STAGES[n][1]}시간</div>`), s + delay + 0.35);
  const head = add(`<div class="h">${title}</div>`);
  const cap = add(`<div class="cap">${caption}</div>`);
  rise(head, s + delay + 0.42);
  rise(cap, s + capDelay + 0.55);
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
  const { s, add, go, svg, head } = scene(3, "", "로그인하지 않은 API 요청은 401로 돌려보냅니다", 0, 3.1);
  const g = retype(head, "버튼만 숨기면 됩니다", "서버가 매번 확인합니다", s + 0.7) - 2; // 고쳐 쓰는 순간 문이 막는다
  line(svg, "M480 570H1440", s + 0.9, 0.8);
  const user = add(`<div class="box" style="${at(140, 480, 340, 180)}">브라우저</div>`);
  const bot = add(`<div class="box" style="${at(1440, 480, 340, 180)}">챗봇<small class="mono">/api/chat</small></div>`);
  const gates = [["420px", "50% 0", "20px 20px 0 0"], ["570px", "50% 100%", "0 0 20px 20px"]].map(([top, pivot, radius]) =>
    add(`<div style="left:940px;top:${top};width:40px;height:150px;background:var(--ink);border-radius:${radius};transform-origin:${pivot}"></div>`));
  rise(user, s + 0.7); rise(bot, s + 0.8);
  for (const gate of gates) {
    animate(gate, s + 0.9, 0.5, [{ transform: "scaleY(0)" }, { transform: "none" }]);
    animate(gate, g + 1.95, 0.4, [{ backgroundColor: "#0b1020" }, { backgroundColor: "#b81824", offset: 0.3 }, { backgroundColor: "#0b1020" }], { fill: "none" });
    animate(gate, g + 4.35, 0.5, [{ transform: "none", backgroundColor: "#0b1020" }, { transform: "scaleY(.5)", backgroundColor: "#0b7a42" }], { fill: "forwards" });
  }
  const out = add(`<div class="tag" style="${at(140, 680)};color:var(--mute);padding-left:0">비로그인</div>`);
  rise(out, s + 1); hide(out, g + 3.6);
  pop(add(`<div class="tag good" style="${at(140, 690)}">로그인됨 · 세션 쿠키</div>`), g + 3.9);
  const steps = [["POST /api/chat", "401", "로그인이 필요합니다", "bad", 2], ["POST /signup", "303", "비밀번호 해시 저장, 세션 쿠키 발급", "good", 3.5], ["POST /api/chat", "200", "통과", "good", 5.3]];
  steps.forEach(([request, status, note, tone, t], i) => {
    rise(add(`<div class="row" style="${at(620, 760 + i * 56)};font-size:29px"><span class="mono" style="width:270px">${request}</span><span class="tag ${tone} mono" style="font-size:27px;padding:3px 14px">${status}</span>${note}</div>`), g + t, 16);
  });
  go(s + 0.9, 480, 570); go(g + 1.3, 480, 570); go(g + 2, 918, 570); go(g + 2.7, 480, 570); go(g + 4.4, 480, 570); go(g + 5.4, 1440, 570); go(g + 6.5, 1440, 570);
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
  const [t2, t3] = [s + 9.6, s + 13.4];
  [head, cap].forEach((node) => hide(node, t2));
  swap("이전 대화도 같이 보냅니다", "AI는 앞 대화를 기억하지 못해서 서버가 최근 5개를 붙여 보냅니다", t2).forEach((node) => hide(node, t3));
  swap("AI 호출이 실패해도 서버는 계속 돕니다", "화면에 오류 코드를 띄우고 실패한 질문도 저장합니다", t3);
  // 폴더를 뒤집으면 서버가 된다. 이어서 네 곳이 한꺼번에 나타나고 한꺼번에 연결된다.
  const [popAt, wireAt] = [s + 2.35, s + 2.7];
  const files = ["main.py", "config.py", "models.py", "security.py", "ai_client.py", "chat_service.py", "routers/", "templates/"];
  const hub = add(`<div class="flip" style="${at(800, 410, 320, 200)}"><div class="box face"><b class="mono">app/</b><div class="mono">${files.map((name) => `<span>${name}</span>`).join("")}</div></div><div class="box face back">FastAPI<small>인증 · 검증 · 처리</small></div><div class="flash"></div></div>`);
  flipCard(hub, s + 1.1, { from: [0, 90, 2.1], to: [0, 0, 1] });
  animate(hub, s + 0.5, 0.4, [{ opacity: 0 }, { opacity: 1 }]);
  const [, ai] = [["브라우저", "질문 입력", 140, 425, 320, 170], ["AI API", "답변 생성", 1460, 340, 320, 140], ["SQLite", "users · chats", 1460, 540, 320, 140]]
    .map(([name, note, ...box]) => { const node = add(`<div class="box" style="${at(...box)}">${name}<small>${note}</small></div>`); pop(node, popAt); return node; });
  const pipes = ["M460 510H800", "M1460 410C1290 410 1280 480 1120 480", "M1460 610C1290 610 1280 540 1120 540", "M960 698V610"];
  const wires = pipes.map((d) => line(svg, d, wireAt, 0.3, "wire b soft"));
  pipes.forEach((d, i) => flowPulse(svg, d, wireAt + 0.3, i * 90, i === 1 ? t3 + 1.6 : Infinity));
  animate(wires[1], t3 + 1.6, 0.3, [{ stroke: "#9fb2f3" }, { stroke: "#b81824" }], { fill: "forwards" });
  const P = { browser: [460, 510], left: [800, 510], up: [1120, 480], ai: [1460, 410], down: [1120, 540], db: [1460, 610] };
  const run = (t, stops) => stops.forEach(([dt, name]) => go(t + dt, ...P[name]));
  hideDot(s + 0.3, popAt); go(s + 1.2, ...P.browser);
  // 1) 정상 처리
  const r = s + 2;
  const logs = add(`<div class="panel" style="${at(140, 698, 1640, 224)}">${DATA.okLogs.map(logLine).join("")}</div>`);
  pop(logs, popAt);
  [1.9, 3, 3.7, 4.8, 5.8].forEach((t, i) => rise(logs.children[i], r + t, 12));
  run(r, [[1, "browser"], [1.3, "browser"], [1.9, "left"], [2.1, "down"], [2.6, "db"], [3, "down"], [3.4, "up"], [3.6, "up"], [4.1, "ai"], [4.4, "ai"], [4.9, "up"], [5.2, "down"], [5.7, "db"], [6.1, "down"], [6.3, "left"], [6.9, "browser"], [7.6, "browser"]]);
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
  const { s, add, go, head, cap } = scene(5, "답은 같은 화면에<br>뜹니다", "페이지를 옮기지 않고<br>이어서 물어볼 수 있습니다.<br><br>API 키는 서버에만 두고<br>브라우저로 보내지 않습니다.", 3.4);
  cap.style.top = "350px";
  const stage = add(`<div class="graze"></div>`);
  const frame = html(stage, `<div class="panel screen" style="width:960px;height:830px"><div class="row" style="padding:24px 34px;font:700 34px var(--sans)"><span>AI 챗봇</span><span data-hold="margin-left:auto" style="font:500 28px var(--sans)">alice</span><span class="tag" style="background:#1c5fd4;color:#fff;font-size:25px">로그아웃</span></div><div class="abs" style="left:34px;right:34px;top:116px;display:grid;gap:18px"></div><div class="abs" style="left:34px;right:34px;bottom:30px"><div class="row" style="gap:16px"><div style="flex:1;height:88px;border:2px solid #a9b4c2;border-radius:14px;background:#fff;padding:24px;font-size:29px"></div><span class="tag" style="background:#1c5fd4;color:#fff;padding:22px 28px;font-size:29px">보내기</span></div></div></div>`);
  const haze = html(stage, `<div class="haze"></div>`);
  const [bar, list, footer] = frame.children;
  const form = footer.firstElementChild;
  const [first, second] = DATA.dialog;
  const bubbles = [["user", first.question], ["bot", first.answer], ["user", second.question], ["bot", second.answer]].map(([role, text]) => html(list, `<div class="bub ${role}">${text}</div>`));
  // 카메라가 지나가는 순서대로 내려앉는다
  [...bar.children].forEach((node, i) => floatLand(node, s + 1.3 + i * 0.15, 130));
  floatLand(bubbles[0], s + 1.75, 110); floatLand(bubbles[1], s + 2.2, 130); floatLand(form, s + 2.9, 150);
  grazeCamera(frame, { x: 820, y: 90 }, [[s, 330, 170, 2.1, 1], [s + 2.7, 560, 390, 1.75, 1], [s + 3.9, 480, 415, 1, 0]], haze);
  animate(stage, s + 0.25, 0.45, [{ opacity: 0 }, { opacity: 1 }]);
  pop(bubbles[2], s + 5.9); pop(bubbles[3], s + 6.7);
  const [input, send] = form.children;
  updaters.push((t) => { input.textContent = t < s + 5.8 ? second.question.slice(0, Math.max(0, Math.floor((t - s - 4.6) * 14))) : ""; });
  animate(send, s + 5.7, 0.25, [{ transform: "none" }, { transform: "scale(.9)" }, { transform: "none" }], { fill: "none" });
  hideDot(s + 0.2, s + 3.7);
  go(s + 0.9, 760, 850); go(s + 5.5, 760, 850); go(s + 6, 760, 470); go(s + 8.1, 760, 470);
}

function tests() {
  const { s, add, go } = scene(6, "테스트와 SQL로 확인합니다", "실제 AI는 부르지 않고 실패 상황도 일부러 만들어 검사합니다");
  const rows = [["비로그인 차단", 1], ["가입 · 로그인 · 로그아웃", 1], ["이전 대화 전달, 최근 5개 제한", 2], ["사용자별 기록 분리", 1], ["잘못된 입력 차단", 3], ["AI 실패 안내와 저장", 5], ["DB 저장에 실패해도 답변", 1]];
  const cues = rows.map((_, i) => s + 1.5 + i * 0.4);
  const cards = rows.map(([name, n], i) => {
    const card = add(`<div class="box row stack" style="${at(200, 340 + i * 82, 720, 74)}">${TICK}${name}<span style="margin-left:auto;color:var(--mute);font-weight:500">${n}개</span></div>`);
    pop(card.firstElementChild, cues[i] + 0.1);
    go(cues[i], 160, 377 + i * 82);
    return card;
  });
  stackPress(cards, cues);
  const glaze = add(`<div class="glaze" style="${at(200, 340, 720, 566)}"><i></i></div>`);
  animate(glaze.firstElementChild, cues.at(-1) + 0.35, 0.6, [{ transform: "translateX(-300px) rotate(14deg)" }, { transform: "translateX(900px) rotate(14deg)" }], { ease: EASE.io });
  const stat = (left, label) => {
    const node = add(`<div style="${at(left, 330)}"><div class="row" style="font:800 120px/132px var(--sans);letter-spacing:-.03em;gap:0"></div><div class="label" style="color:var(--mute)">${label}</div></div>`);
    rise(node, s + 0.7);
    return node.firstElementChild;
  };
  const passed = stat(1010, "테스트 모두 통과");
  passed.innerHTML = "<span></span>개";
  const totals = rows.map((_, i) => rows.slice(0, i + 1).reduce((sum, [, n]) => sum + n, 0));
  if (totals.at(-1) !== DATA.tests.passed) throw new Error("테스트 목록의 합이 통과 개수와 다릅니다");
  digitRoll(passed.firstElementChild, totals, cues, 132);
  count(stat(1400, "코드 커버리지"), DATA.tests.coverage, s + 1.3, 2.6, "%");
  const sql = add(`<div class="panel" style="${at(1010, 590, 770, 320)};padding:20px 28px"><div class="mono" style="font-size:25px;color:var(--blue);margin-bottom:10px">check_logs.sql</div>${DATA.chats.map((chat) => `<div class="row" style="font-size:27px;line-height:56px;gap:0"><span class="mono" style="width:50px">${chat.id}</span><span style="width:110px">alice</span><span style="width:340px">${chat.question}</span><span class="mono" style="font-size:24px;color:var(--${chat.error_code ? "bad" : "good"})">${chat.error_code ?? "응답 저장"}</span></div>`).join("")}</div>`);
  rise(sql, s + 4.1);
  [...sql.children].slice(1).forEach((node, i) => rise(node, s + 4.3 + i * 0.15, 14));
  go(s + 6.5, 160, 869);
}

function deploy() {
  const { s, add, go, svg } = scene(7, "외부에서 접속할 수 있게 배포합니다", "리눅스 서버 1대에 Nginx와 systemd를 둡니다");
  const steps = [
    ["요청을 받고", "휴대폰 → Nginx, 443 HTTPS", "Nginx", "server_name chat.example.com;<br>location / {<br>&nbsp;&nbsp;proxy_pass http://127.0.0.1:8000;<br>}"],
    ["답을 만들고", "Nginx → Uvicorn, 127.0.0.1:8000", "Uvicorn", "uvicorn app.main:app<br>&nbsp;&nbsp;--host 127.0.0.1<br>&nbsp;&nbsp;--port 8000"],
    ["대화를 남기고", "Uvicorn → SQLite 파일 하나", "SQLite", "DATABASE_URL=<br>sqlite:////srv/chatbot/chatbot.db"],
    ["다시 일어납니다", "비정상 종료하면 systemd가 재시작", "systemd", "ExecStart=…/uvicorn app.main:app<br>Restart=on-failure"],
  ];
  const cues = steps.map((_, i) => s + 0.9 + i * 1.75);
  const reel = add(`<div class="film" style="${at(1000, 330, 780, 600)}"></div>`);
  rise(reel, s + 0.6);
  const cards = steps.map(([, , name, code], i) => html(reel, `<div class="frame${i % 2 ? " dark" : ""}"><b>${name}</b><div class="mono">${code}</div></div>`));
  rise(add(`<div class="relay" style="${at(140, 490)};color:var(--mute)">서버가</div>`), s + 0.7);
  const words = steps.map(([word]) => add(`<div class="relay" style="${at(140, 630)}">${[...word].map((letter) => `<span>${letter === " " ? "&nbsp;" : letter}</span>`).join("")}</div>`));
  filmstrip(cards, words, cues, 460);
  steps.forEach(([, note], i) => {
    const nodes = [add(`<div class="label mono" style="${at(140, 430)};color:var(--blue)">${i + 1} / ${steps.length}</div>`), add(`<div class="label" style="${at(140, 784)}">${note}</div>`)];
    nodes.forEach((node) => { rise(node, cues[i] + 0.25, 14); if (cues[i + 1]) hide(node, cues[i + 1] - 0.2); });
    const lead = line(svg, "M880 630H990", cues[i] + 0.3, 0.5, "wire b");
    if (cues[i + 1]) hide(lead, cues[i + 1] - 0.2);
    go(cues[i] - 0.15, 880, 630); go(cues[i] + 0.35, 880, 630); go(cues[i] + 0.8, 990, 630); go((cues[i + 1] ?? s + 8.7) - 0.4, 990, 630);
  });
  rise(add(`<div class="row" style="${at(140, 880)};font:600 28px var(--sans);gap:16px"><span class="ring"></span>팀이 서버에서 직접 실행하고 확인할 단계입니다</div>`), s + 2.4);
}

function checklist() {
  const { s, add, go } = scene(8, "요구사항을 하나씩 대조합니다", "README를 쓰고 제출 점검표를 채웁니다");
  const rows = [["4-1", "웹 화면"], ["4-2", "인증과<br>접근 제어"], ["4-3", "AI 처리와 문맥"], ["4-4", "대화 저장과<br>조회"], ["4-5", "로그, 예외,<br>입력 검증"], ["4-6", "외부 접속 배포"], ["4-7", "PR 협업,<br>팀원별 커밋 10회"]];
  const DONE = 5;
  const table = html(add('<div class="desk"></div>'), '<div class="desk-top"></div>');
  updaters.push((t) => { table.style.transform = `rotateX(${mix(24, 18, smooth(span(t, s, 8)))}deg)`; });
  const isTeamPick = (i) => i === rows.length - 1;
  rows.forEach(([id, name], i) => {
    const isDone = i < DONE;
    const spot = html(table, `<div class="spot" style="${at((i % 4) * 420, Math.floor(i / 4) * 280, 380, 244)}"><div class="shade"></div><div class="shade"></div><div class="box desk-card"><div class="row">${isDone ? TICK : '<span class="ring"></span>'}<span class="mono" style="font-size:28px;color:var(--mute)">${id}</span></div><div>${name}</div><span class="tag${isDone ? " good" : ""}" style="font-size:25px${isDone ? "" : ";background:#ffd9ca"}">${isDone ? "참조 구현에서 확인" : "팀이 직접 할 일"}</span></div></div>`);
    const [core, ambient, card] = spot.children;
    animate(spot, s + 0.6 + i * 0.06, 0.6, [{ opacity: 0 }, { opacity: 1 }]);
    pop(card.querySelector(".tick,.ring"), s + 1.3 + i * 0.2); pop(card.lastElementChild, s + 1.4 + i * 0.2);
    contactLift(card, [core, ambient], isDone ? DURATION * 2 : isTeamPick(i) ? s + 4.6 : s + 3.2, isTeamPick(i));
    if (isTeamPick(i)) tint(card, s + 4.8, "#fff", "#ff5a1f");
  });
  const total = html(table, `<div class="spot" style="${at(1260, 280, 380, 244)};display:grid;align-content:center;justify-items:center"><div style="font:800 110px/1.1 var(--sans);letter-spacing:-.03em"></div><div class="label" style="color:var(--mute)">참조 구현에서 확인</div></div>`);
  rise(total, s + 1.1);
  updaters.push((t) => { total.firstElementChild.textContent = `${Math.round(span(t, s + 1.1, DONE * 0.2) * DONE)}/${rows.length}`; });
  go(s + 0.9, 1740, 190); go(s + 7.6, 1740, 190);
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
  dictationPill(page, DATA.dialog[0].question, 0.1, { x: 140, y: 190, w: 860 });
  const ROW = 160;
  const title = html(page, `<div class="abs row" style="${at(134, 396)};font:800 124px/${ROW}px var(--sans);letter-spacing:-.035em;gap:34px"><span>질문 하나가</span></div>`);
  wordRoll(title, ["로그인을 지나", "AI를 거쳐", "DB에 남아", "답이 되기까지"], [3.2, 4.15, 5.1], ROW);
  animate(title, 2.1, 0.7, [{ opacity: 0, transform: "translateY(60px)" }, { opacity: 1, transform: "none" }]);
  rise(html(page, `<div class="abs" style="${at(140, 900)};font:500 42px var(--sans)">AI 챗봇 미션 9단계, 120시간 과정과 결과</div>`), 2.5);
  hide(page, 7.5);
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
const ANSWER_TIMES = [[p0 + 6.25, p0 + 9.4], [p0 + 9.6 + 1.9, p0 + 9.6 + 3.6]];
const FAIL_TIME = [p0 + 13.4 + 1.6, p0 + 13.4 + 4.6];
const within = (t, [from, to]) => t >= from && t < to;
const dots = [7, 6, 5, 4, 3, 2, 1, 0].map((lag) => ({ lag, node: html(world, '<div class="dot"></div>') }));
updaters.push((t) => {
  const color = ANSWER_TIMES.some((span) => within(t, span)) ? "#0b7a42" : within(t, FAIL_TIME) ? "#b81824" : "#ff5a1f";
  for (const { lag, node } of dots) {
    const [x, y] = sample(route, t - lag * 0.022);
    node.style.transform = `translate(${x}px,${y}px) scale(${1 - lag * 0.09})`;
    node.style.opacity = hiddenDots.some((gap) => within(t, gap)) ? 0 : lag ? 0.32 - lag * 0.035 : 1;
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
for (const [from, to] of [[START[5] + 0.2, 0], [START[5] + 3.7, 1]]) animate(hudNode, from, 0.4, [{ opacity: 1 - to }, { opacity: to }], { fill: "forwards" }); // 화면을 훑는 동안은 비켜 준다
animate(hudNode, RESULT, 0.4, [{ opacity: 1 }, { opacity: 0 }], { fill: "forwards" });

// 표지는 질문 점이 있는 곳으로 줄어들고, 끝에서는 마지막 단계 위치에서 다시 퍼진다.
updaters.push((t) => {
  const isEnding = t > RESULT;
  const p = isEnding ? smooth(Math.min(Math.max((t - RESULT - 1.35) / 0.65, 0), 1)) : 1 - smooth(Math.min(Math.max((t - 7.6) / 0.8, 0), 1));
  const [x, y] = isEnding ? [1500, 860] : [330, 590];
  cover.style.clipPath = `circle(${p * 2100}px at ${x}px ${y}px)`;
  cover.style.visibility = p > 0 ? "visible" : "hidden";
});
