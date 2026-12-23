// 모든 움직임은 시각 t(초)만으로 정해진다. seek(t)를 부르면 어느 프레임이든 똑같이 그려진다.
const EASE = { out: "cubic-bezier(.16,1,.3,1)", io: "cubic-bezier(.65,0,.35,1)", pop: "cubic-bezier(.3,1.5,.5,1)" };
const animations = [];
const updaters = [];
const CELL = { w: 2200, h: 1360 };
const GRID = [[0, 0], [1, 0], [2, 0], [2, 1], [1, 1], [0, 1], [0, 2], [1, 2], [2, 2]]; // 지그재그 경로
const origin = (n) => ({ x: GRID[n][0] * CELL.w, y: GRID[n][1] * CELL.h });

function animate(node, at, duration, frames, { ease = EASE.out, fill = "both" } = {}) {
  const animation = node.animate(frames, { delay: at * 1000, duration: duration * 1000, easing: ease, fill });
  animation.pause();
  animations.push(animation);
}
function html(parent, markup) {
  const box = document.createElement("template");
  box.innerHTML = markup.trim(); // 이 폴더의 고정 문구만 넣는다
  const node = box.content.firstElementChild;
  parent.append(node);
  return node;
}
const rise = (node, at, y = 36) => animate(node, at, 0.7, [{ opacity: 0, transform: `translateY(${y}px)` }, { opacity: 1, transform: "none" }]);
const pop = (node, at) => animate(node, at, 0.45, [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "none" }], { ease: EASE.pop });
const hide = (node, at) => animate(node, at, 0.3, [{ opacity: 1 }, { opacity: 0 }], { fill: "forwards" });
const tint = (node, at, color, border = color) =>
  animate(node, at, 0.3, [{}, { backgroundColor: color, borderColor: border }], { fill: "forwards" });
function line(svg, d, at, duration = 0.8, className = "wire") {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", d);
  path.setAttribute("class", className);
  path.setAttribute("pathLength", 1);
  path.style.strokeDasharray = "1 1.1";
  svg.append(path);
  animate(path, at, duration, [{ strokeDashoffset: 1.05, opacity: 0 }, { opacity: 1, offset: 0.05 }, { strokeDashoffset: 0, opacity: 1 }], { ease: EASE.io });
  return path;
}
function type(node, text, at, perSecond = 16) {
  updaters.push((t) => { node.textContent = text.slice(0, Math.max(0, Math.floor((t - at) * perSecond))); });
}
function count(node, to, at, duration, suffix = "") {
  updaters.push((t) => {
    const p = Math.min(Math.max((t - at) / duration, 0), 1);
    node.textContent = Math.round(to * (1 - (1 - p) ** 3)) + suffix;
  });
}
const smooth = (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);

// [시각, 값...] 목록 사이를 부드럽게 잇는다. 같은 값이 이어지면 멈춰 있는다.
function sample(points, t) {
  const next = points.findIndex(([at]) => at > t);
  if (next === 0) return points[0].slice(1);
  if (next < 0) return points.at(-1).slice(1);
  const [a, b] = [points[next - 1], points[next]];
  const p = smooth((t - a[0]) / (b[0] - a[0]));
  return a.slice(1).map((value, i) => value + (b[i + 1] - value) * p);
}
function seek(t) {
  for (const animation of animations) animation.currentTime = t * 1000;
  for (const update of updaters) update(t);
}
