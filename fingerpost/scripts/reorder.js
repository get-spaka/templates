// data-reorder: the stands' list, which htmx swaps as the visitor types and
// taps chips, with the View Transitions API: the cards move in
// styles/site.css, not here. This module only keeps the page in step with
// the results: the address becomes theirs (data-address), so that a link
// shared opens the same stands; the field holds their words when the visitor
// is not typing in it; and a chip tapped keeps the focus once the chips are
// swapped. No movement of its own.
const within = (root, selector) =>
  root === document
    ? [...document.querySelectorAll(selector)]
    : [root, ...root.querySelectorAll(selector)].filter((el) => el.matches(selector));

let chip = null;
let stops = [];

const remember = (event) => {
  const tapped = event.target instanceof Element ? event.target.closest("#facets [name='toggle']") : null;
  chip = tapped ? tapped.value : null;
};

export function start(root) {
  if (root === document) {
    document.addEventListener("focusin", remember);
    stops.push(() => document.removeEventListener("focusin", remember));
  }
  for (const results of within(root, "[data-reorder]")) {
    const address = results.dataset.address ?? "";
    const here = location.pathname + location.search;
    const there = location.pathname + address;
    if (here !== there) history.replaceState(history.state, "", there + location.hash);
    const field = document.getElementById(results.dataset.field || "q");
    const words = results.dataset.q ?? "";
    if (field && document.activeElement !== field && field.value !== words) field.value = words;
  }
  for (const facets of within(root, "#facets")) {
    if (!chip || (document.activeElement && document.activeElement !== document.body)) continue;
    const again = [...facets.querySelectorAll("[name='toggle']")].find((b) => b.value === chip);
    again?.focus({ preventScroll: true });
  }
}

export function stop() {
  for (const off of stops) off();
  stops = [];
  chip = null;
}
