// The answer's two small helps, neither needed for the page to work:
// - a half-written answer is kept in the browser for this visit, so a reload
//   or a day opened without htmx gives it back (sessionStorage, in a try);
// - choosing a day in the month outlines its row in the answer at once, and
//   on a phone scrolls to it.

const within = (root, selector) =>
  root === document
    ? [...document.querySelectorAll(selector)]
    : [root, ...root.querySelectorAll(selector)].filter((el) => el.matches(selector));

const keyOf = (form) =>
  `calends:${form.getAttribute("hx-post")}:${form.dataset.answer}:${form.elements.t?.value ?? ""}`;

let stops = [];

function keep(form) {
  const key = keyOf(form);
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (saved) {
      for (const [name, value] of Object.entries(saved)) {
        const field = form.elements[name];
        if (!field || field.type === "hidden") continue;
        if (field instanceof RadioNodeList) {
          for (const radio of field) radio.checked = radio.value === value;
        } else field.value = value;
      }
    }
  } catch {}
  const save = () => {
    try {
      sessionStorage.setItem(key, JSON.stringify(Object.fromEntries(new FormData(form))));
    } catch {}
  };
  const sent = () => {
    try {
      sessionStorage.removeItem(key);
    } catch {}
  };
  form.addEventListener("change", save);
  form.addEventListener("input", save);
  form.addEventListener("submit", sent);
  stops.push(() => {
    form.removeEventListener("change", save);
    form.removeEventListener("input", save);
    form.removeEventListener("submit", sent);
  });
}

function choose(event) {
  const day = event.target.closest("a[data-date]");
  if (!day) return;
  const date = day.dataset.date;
  for (const cell of document.querySelectorAll("a[data-date]")) {
    if (cell.dataset.date === date) cell.setAttribute("aria-current", "date");
    else cell.removeAttribute("aria-current");
  }
  for (const row of document.querySelectorAll("[data-row]"))
    row.toggleAttribute("data-selected", row.dataset.row === date);
  const field = document.querySelector('form[data-answer] input[name="date"]');
  if (field) field.value = date;
  // On a phone the panel's top is hidden: the day's row is where its answer is.
  if (matchMedia("(width < 64rem)").matches) {
    document.getElementById(`row-${date}`)?.scrollIntoView({ block: "center" });
  }
}

export function start(root) {
  for (const form of within(root, "form[data-answer]")) keep(form);
  for (const month of within(root, "[data-month]")) {
    month.addEventListener("click", choose);
    stops.push(() => month.removeEventListener("click", choose));
  }
}

export function stop() {
  for (const s of stops) s();
  stops = [];
}
