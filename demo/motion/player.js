const view = document.querySelector("#view");
const fit = document.querySelector("#fit");
const play = document.querySelector("#play");
const bar = document.querySelector("#seek");
const clock = document.querySelector("#clock");
const isRender = new URLSearchParams(location.search).has("render");
let time = 0, last = null; // last가 null이면 정지 상태

function resize() {
  const scale = Math.min(fit.clientWidth / 1920, fit.clientHeight / 1080);
  view.style.transform = `translate(${(fit.clientWidth - 1920 * scale) / 2}px,${(fit.clientHeight - 1080 * scale) / 2}px) scale(${scale})`;
}
function show(t) {
  time = Math.min(Math.max(t, 0), DURATION);
  seek(time);
  bar.value = time;
  clock.textContent = `${Math.floor(time)} / ${DURATION}초`;
}
function tick(now) {
  if (last === null) return;
  show(time + (now - last) / 1000);
  last = now;
  if (time >= DURATION) { pause(); return; }
  requestAnimationFrame(tick);
}
function pause() { last = null; play.textContent = "재생"; }
function toggle() {
  if (last !== null) { pause(); return; }
  if (time >= DURATION) time = 0;
  last = performance.now();
  play.textContent = "일시 정지";
  requestAnimationFrame(tick);
}
bar.max = DURATION;
bar.oninput = () => { pause(); show(Number(bar.value)); };
play.onclick = toggle;
addEventListener("resize", resize);
addEventListener("keydown", (event) => {
  if (event.key !== " " || event.target === play) return;
  event.preventDefault();
  toggle();
});
document.documentElement.classList.toggle("render", isRender);
resize();
show(0);
if (!isRender && !matchMedia("(prefers-reduced-motion: reduce)").matches) toggle();
