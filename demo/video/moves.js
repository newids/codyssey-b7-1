// 장면에서 쓰는 움직임. video-shotcraft(Apache-2.0)의 샷 레시피 8개를 seek(t) 방식으로 새로 구현했다.
// https://github.com/Vincentwei1021/video-shotcraft
const FRAME = 1 / 30; // 레시피의 수치는 30fps 프레임 단위다
const mix = (a, b, p) => a + (b - a) * p;
const span = (t, start, duration) => Math.min(Math.max((t - start) / duration, 0), 1);
const outCubic = (p) => 1 - (1 - p) ** 3;
const outQuint = (p) => 1 - (1 - p) ** 5;
const outBack = (p) => 1 + 2.70158 * (p - 1) ** 3 + 1.70158 * (p - 1) ** 2;
const inCubic = (p) => p ** 3;
const fall = (p) => mix(inCubic(p), smooth(p), p); // 가속하며 떨어져 부드럽게 닿는다
const spring = (t, damping = 7, speed = 11) => (t <= 0 ? 0 : 1 - Math.exp(-damping * t) * Math.cos(speed * t));
const rgb = (from, to, p) => `rgb(${from.map((value, i) => Math.round(mix(value, to[i], p))).join(",")})`;
const INK_RGB = [11, 16, 32], BLUE_RGB = [18, 64, 224];

// glass-pill-dictation-typing: 유리 입력창에 글자가 들어갈수록 안쪽 빛이 꺼진다
function dictationPill(parent, text, start, box) {
  const PER_CHAR = 4 * FRAME;
  const typeAt = start + 0.4;
  const glowTime = text.length * PER_CHAR + 0.5;
  const halo = html(parent, `<div class="abs halo" style="${at(box.x + box.w * 0.35, box.y - 230, box.w * 0.95, 590)}"></div>`);
  const pill = html(parent, `<div class="abs pill" style="${at(box.x, box.y, box.w, 132)}"><div class="pill-glow"></div><span class="pill-text"></span><span class="caret"></span><span class="wave">${"<i></i>".repeat(5)}</span></div>`);
  const [glow, label, caret, wave] = pill.children;
  updaters.push((t) => {
    const land = outQuint(span(t, start, 20 * FRAME));
    const light = 1 - smooth(span(t, typeAt, glowTime));
    pill.style.opacity = halo.style.opacity = span(t, start, 2 * FRAME);
    pill.style.transform = `scale(${mix(1.25, 1, land)})`;
    pill.style.filter = land < 0.99 ? `blur(${6 * (1 - land)}px)` : "none";
    pill.style.boxShadow = `0 ${mix(60, 30, land)}px 70px -24px rgba(4,12,60,.6),0 0 ${70 * light}px rgba(255,176,112,${0.6 * light})`;
    glow.style.opacity = light;
    halo.style.scale = mix(0.7, 1, light);
    halo.style.filter = `opacity(${light})`;
    label.textContent = text.slice(0, Math.floor(span(t, typeAt, text.length * PER_CHAR) * text.length + 1e-6));
    caret.style.opacity = t > start + 2 * FRAME ? 1 - span(t, typeAt + glowTime, 0.25) : 0;
    wave.style.background = `rgba(217,80,30,${light})`;
    [...wave.children].forEach((bar, i) => {
      bar.style.height = `${[30, 16, 24, 13, 20][i] + 2.4 * Math.sin(t * 15 + i * 1.7)}px`;
      bar.style.background = rgb(INK_RGB, [255, 255, 255], light);
    });
  });
}

// vertical-word-roll-blur-cycle: 앞말은 고정하고 끝말만 세로 롤러로 바꾼다
function wordRoll(parent, words, steps, row) {
  const reel = html(parent, `<div class="reel" style="height:${row * 3}px"><div>${words.map((word) => `<div style="height:${row}px;line-height:${row}px">${word}</div>`).join("")}</div></div>`);
  const strip = reel.firstElementChild;
  const position = (t) => steps.reduce((sum, step) => {
    const p = span(t, step, 0.55);
    return sum + 0.7 * outQuint(p) + 0.3 * outBack(p);
  }, 0);
  const blurs = words.map((_, i) => verticalBlur(reel, `roll${i}`));
  updaters.push((t) => {
    const now = position(t);
    const speed = Math.abs(now - position(t - FRAME));
    strip.style.transform = `translateY(${row - now * row}px)`;
    [...strip.children].forEach((node, i) => {
      const d = Math.abs(i - now);
      node.style.opacity = d < 1 ? 1 - 0.65 * d : Math.max(0, 0.35 - 0.3 * (d - 1));
      node.style.color = rgb([150, 172, 255], [255, 255, 255], Math.max(0, 1 - 2.4 * d));
      node.style.filter = blurs[i]((d < 1 ? 7 * d : 7 + 4 * Math.min(d - 1, 1)) + Math.min(speed * 14, 6));
    });
  });
}
function verticalBlur(parent, id) {
  const svg = html(parent, `<svg width="0" height="0" style="position:absolute"><filter id="${id}" x="-5%" y="-30%" width="110%" height="160%"><feGaussianBlur stdDeviation="0 0"/></filter></svg>`);
  const blur = svg.querySelector("feGaussianBlur");
  return (amount) => {
    blur.setAttribute("stdDeviation", `0 ${amount.toFixed(2)}`);
    return amount < 0.05 ? "none" : `url(#${id})`;
  };
}

// typewriter-moves: 잘못 쓴 말을 멈칫한 뒤 지우고 더 빠르게 고쳐 쓴다. 끝나는 시각을 돌려준다
function retype(node, wrong, right, start) {
  const pauseAt = start + wrong.length * 3 * FRAME;
  const deleteAt = pauseAt + 18 * FRAME;
  const againAt = deleteAt + wrong.length * 1.5 * FRAME;
  const doneAt = againAt + right.length * 2 * FRAME;
  node.innerHTML = '<span></span><span class="caret"></span>';
  const [label, caret] = node.children;
  updaters.push((t) => {
    const isWrong = t < againAt;
    const typed = span(t, start, pauseAt - start) - span(t, deleteAt, againAt - deleteAt);
    const text = isWrong ? wrong : right;
    label.textContent = text.slice(0, Math.floor((isWrong ? typed : span(t, againAt, doneAt - againAt)) * text.length + 1e-6));
    label.style.color = isWrong ? "var(--mute)" : "";
    const blinkFrom = t >= doneAt ? doneAt : pauseAt;
    const isBlinking = (t >= pauseAt && t < deleteAt) || t >= doneAt;
    const isOff = isBlinking && Math.floor((t - blinkFrom) / (4.5 * FRAME)) % 2 === 1;
    caret.style.opacity = t < start - 0.2 || t > doneAt + 0.6 || isOff ? 0 : 1;
  });
  return doneAt;
}

// integration-hub-map: 옛 면을 한 번에 180° 뒤집어 새 중심으로 바꾼다. 옆면이 보이는 순간만 번쩍인다
function flipCard(card, start, { from, to }) {
  const [front, back, flash] = card.children;
  const place = ([x, y, scale], [x2, y2, scale2], p) => `translate(${mix(x, x2, p)}px,${mix(y, y2, p)}px) scale(${mix(scale, scale2, p)})`;
  updaters.push((t) => {
    const turn = outCubic(span(t, start, 35 * FRAME));
    const settle = smooth(span(t, start + 0.1, 36 * FRAME));
    card.style.transform = `${place(from, to, settle)} perspective(1400px) rotateY(${turn * 180}deg)`;
    const edge = Math.max(0, 1 - Math.abs(turn - 0.5) / 0.16);
    flash.style.opacity = edge;
    front.style.visibility = turn < 0.5 ? "visible" : "hidden"; // 투명도 애니메이션이 3D를 평면으로 만들어 backface-visibility 대신 쓴다
    back.style.visibility = turn < 0.5 ? "hidden" : "visible";
  });
}
function flowPulse(svg, d, start, offset, stopAt = Infinity) {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", d);
  path.setAttribute("class", "pulse");
  svg.append(path);
  const length = path.getTotalLength();
  path.style.strokeDasharray = `26 ${length + 26}`;
  updaters.push((t) => {
    const travel = (Math.max(0, t - start) * 138 + offset) % (length + 52); // 프레임당 약 4.6px
    path.style.strokeDashoffset = 26 - travel;
    path.style.opacity = span(t, start, 0.2) * (1 - span(t, stopAt, 0.2));
  });
}

// graze-face-tour: 떠 있던 요소가 같은 모양의 그림자를 거두며 화면에 내려앉는다
function floatLand(node, landAt, height = 150) {
  const holder = document.createElement("div");
  holder.className = "float";
  holder.style.cssText = `width:${node.classList.contains("bub") ? "100%" : "auto"};${node.dataset.hold ?? ""}`;
  node.replaceWith(holder);
  const shadow = node.cloneNode(true);
  shadow.classList.add("float-shadow");
  holder.append(shadow, node);
  updaters.push((t) => {
    const lift = 1 - fall(span(t, landAt - 0.75, 0.75));
    node.style.translate = `0 0 ${lift * height}px`;
    shadow.style.opacity = lift > 0.01 ? 0.12 + 0.16 * (1 - lift) : 0;
    shadow.style.transform = `translate(${lift * 34}px,${lift * 58}px)`;
    shadow.style.filter = `brightness(0) blur(${2 + lift * 13}px)`;
  });
}
// 기울어진 화면 위를 낮게 훑고 정면으로 돌아온다. path는 [시각, 초점 x, 초점 y, 배율, 기울기]
function grazeCamera(plane, home, path, haze) {
  updaters.push((t) => {
    const [fx, fy, zoom, tilt] = sample(path, t);
    const x = mix(home.x + fx, 960, tilt), y = mix(home.y + fy, 540, tilt);
    plane.style.transform = `translate(${x}px,${y}px) rotateX(${tilt * 50}deg) rotateZ(${tilt * -17}deg) scale(${zoom}) translate(${-fx}px,${-fy}px)`;
    haze.style.opacity = tilt;
  });
}

// list-stack-press: 카드가 아래에서 날아와 쌓이고, 닿을 때마다 먼저 쌓인 더미가 밀렸다 돌아온다
function stackPress(cards, cues) {
  const FLIGHT = 22 * FRAME;
  updaters.push((t) => {
    cards.forEach((card, i) => {
      const p = span(t, cues[i] - FLIGHT, FLIGHT);
      const y = 600 * (1 - (0.82 * smooth(p) + 0.18 * outBack(p)));
      const press = cues.slice(i).reduce((sum, cue) => sum - 7 * Math.sin(Math.PI * span(t, cue - FRAME, 9 * FRAME)), 0);
      const air = 1 - smooth(p);
      card.style.opacity = span(p, 0, 0.12);
      card.style.transform = `translateY(${y + press}px) rotate(${(i % 2 ? -2 : 2) * air}deg) scale(${1 + 0.06 * air})`;
      card.style.boxShadow = `0 ${mix(3, 46, air)}px ${mix(6, 60, air)}px rgba(11,16,32,${mix(0.1, 0.2, air)})`;
    });
  });
}
// 카드가 닿을 때마다 숫자 띠가 그만큼 굴러간다
function digitRoll(node, values, cues, row) {
  const last = values.at(-1);
  const strip = (count, first = "0") => `<span class="digit" style="height:${row}px"><span>${Array.from({ length: count + 1 }, (_, i) => `<b style="height:${row}px;line-height:${row}px">${i ? i % 10 : first}</b>`).join("")}</span></span>`;
  node.innerHTML = `${strip(Math.floor(last / 10), "&nbsp;")}${strip(last)}`;
  const [tens, ones] = [...node.children].map((digit) => digit.firstElementChild);
  const roll = (t, pick) => cues.reduce((sum, cue, i) => sum + (pick(values[i]) - pick(values[i - 1] ?? 0)) * outCubic(span(t, cue, 8 * FRAME)), 0);
  updaters.push((t) => {
    ones.style.transform = `translateY(${-roll(t, (value) => value) * row}px)`;
    const tensAt = roll(t, (value) => Math.floor(value / 10));
    tens.style.transform = `translateY(${-tensAt * row}px)`;
    tens.parentElement.style.width = `${Math.min(tensAt, 1) * 0.62}em`; // 한 자리일 때는 자리를 비우지 않는다
  });
}

// element-body-moves: 카드는 책상에서 떠오르고 그림자는 책상에 남아 커지며 옅어진다
function contactLift(card, shadows, start, isPicked) {
  const [core, ambient] = shadows;
  const lift = (t) => (isPicked ? 1.1 * spring(t - start) : outCubic(span(t, start, 10 * FRAME)) - inCubic(span(t, start + 24 * FRAME, 8 * FRAME)));
  updaters.push((t) => {
    const up = lift(t);
    const landed = start + 32 * FRAME;
    const squash = isPicked || t < landed ? 0 : 0.01 * (1 - span(t, landed, 5 * FRAME));
    card.style.transform = `translateZ(${2 + 96 * up}px) scale(${1 + 0.05 * up - squash})`;
    core.style.cssText += `;opacity:${0.3 - 0.16 * up};filter:blur(${3 + 22 * up}px);transform:translate(${2 + 18 * up}px,${4 + 36 * up}px)`;
    ambient.style.cssText += `;opacity:${0.08 + 0.14 * up};filter:blur(${14 + 40 * up}px);transform:translate(${10 + 40 * up}px,${14 + 60 * up}px)`;
  });
}

// word-relay-filmstrip: 말이 바뀌는 순간에만 증거 카드가 한 칸 움직인다
function filmstrip(cards, words, cues, pitch) {
  const STEP = 18 * FRAME;
  const position = (t) => cues.slice(1).reduce((sum, cue) => sum + smooth(span(t, cue - 0.2, STEP)), 0);
  updaters.push((t) => {
    const now = position(t);
    cards.forEach((card, i) => {
      const d = Math.min(Math.abs(i - now), 1);
      card.style.transform = `translateY(${(i - now) * pitch}px) scale(${1 - 0.06 * d})`;
      card.style.filter = d > 0.01 ? `blur(${3 * d}px) opacity(${1 - 0.6 * d})` : "none";
    });
    words.forEach((word, i) => {
      const leaveAt = cues[i + 1] ?? Infinity;
      const isShown = t >= cues[i] && t < leaveAt + 8 * FRAME;
      word.style.visibility = isShown ? "visible" : "hidden";
      const leave = inCubic(span(t, leaveAt, 8 * FRAME));
      [...word.children].forEach((letter, k) => {
        const enter = outQuint(span(t, cues[i] + (7 + k * 1.2) * FRAME, 16 * FRAME));
        letter.style.transform = `translateY(${mix(110, 0, enter) - 110 * leave}%)`;
      });
      word.style.color = rgb(BLUE_RGB, [120, 134, 180], span(t, leaveAt - 10 * FRAME, 10 * FRAME));
    });
  });
}
