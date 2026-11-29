// data-ladder: the ladder's steps climb once into view, one after another,
// each a little higher than the last (Motion). Under reduced motion and in
// edit mode they stand where the page puts them.
import { animate, inView } from "motion";

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const within = (root, selector) =>
  root === document
    ? [...document.querySelectorAll(selector)]
    : [root, ...root.querySelectorAll(selector)].filter((el) => el.matches(selector));

let stops = [];

export function start(root) {
  if (reduced()) return;
  for (const ladder of within(root, "[data-ladder]")) {
    const steps = [...ladder.children];
    for (const step of steps) {
      step.style.opacity = "0";
      step.style.transform = "translateY(56px)";
      stops.push(() => {
        step.style.opacity = "";
        step.style.transform = "";
      });
    }
    stops.push(
      inView(
        ladder,
        () => {
          for (const [i, step] of steps.entries())
            animate(
              step,
              { opacity: [0, 1], y: [56, 0] },
              { duration: 0.75, delay: 0.14 * i, ease: [0.22, 1, 0.36, 1] },
            );
        },
        { amount: 0.2 },
      ),
    );
  }
}

export function stop() {
  for (const off of stops) off();
  stops = [];
}
