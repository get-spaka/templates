// data-swell: today's swell as one line, moving at the sea's own pace. The
// header carries today's figures from the conditions module
// (data-swell-height, 0 to 1, and data-swell-period, in seconds); each
// svg[data-swell] draws a filled wave: "across" along its top edge (a
// section's edge), "down" along its left edge (the opening's seam). Every
// seventh wave comes a little higher, as sets do. Under reduced motion, and
// in edit mode where no script runs, the line keeps the shape the page was
// written with.
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const within = (root, selector) =>
  root === document
    ? [...document.querySelectorAll(selector)]
    : [root, ...root.querySelectorAll(selector)].filter((el) => el.matches(selector));

let frame = 0;
let lines = [];

function today() {
  const header = document.querySelector("[data-swell-today]");
  const height = Number(header?.dataset.swellHeight);
  const period = Number(header?.dataset.swellPeriod);
  return {
    height: Number.isFinite(height) && height > 0 ? Math.min(1, height) : 0.35,
    period: Number.isFinite(period) && period > 0 ? period : 10,
  };
}

/** The line's points at a time, as a filled path in the svg's own box. */
function path({ svg, across, w, h, path: original }, t, sea) {
  // A swell's waves pass every `period` seconds; the line shows them at a
  // third of the pace a buoy would, so that it reads as calm, not busy.
  const phase = (t / sea.period) * Math.PI * 2 * 0.34;
  const set = 1 + 0.45 * Math.max(0, Math.sin(phase / 7)) ** 3;
  const amp = (across ? h * 0.22 : w * 0.24) * (0.45 + sea.height) * set;
  const length = across ? w : h;
  const waves = across ? Math.max(3, Math.round(svg.clientWidth / 260)) : 4;
  const mid = across ? h * 0.42 : w * 0.5;
  let d = across ? `M0 ${h} ` : `M${w} 0 `;
  for (let s = 0; s <= length; s += length / 80) {
    const v = mid + amp * Math.sin((s / length) * waves * Math.PI * 2 - phase);
    d += across ? `L${s.toFixed(1)} ${v.toFixed(2)} ` : `L${v.toFixed(2)} ${s.toFixed(1)} `;
  }
  original.setAttribute("d", `${d}L${w} ${h} Z`);
}

export function start(root) {
  if (reduced()) return;
  for (const svg of within(root, "svg[data-swell]")) {
    const target = svg.querySelector("path");
    const box = svg.viewBox.baseVal;
    if (!target || !box?.width) continue;
    lines.push({
      svg,
      path: target,
      across: svg.dataset.swell !== "down",
      w: box.width,
      h: box.height,
      d: target.getAttribute("d"),
    });
  }
  if (!lines.length || frame) return;
  const sea = today();
  const begun = performance.now();
  const tick = (now) => {
    const t = (now - begun) / 1000;
    for (const line of lines) if (line.svg.isConnected) path(line, t, sea);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}

export function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
  for (const line of lines) line.path.setAttribute("d", line.d);
  lines = [];
}
