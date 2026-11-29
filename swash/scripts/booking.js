// The booking form (data-booking): a lesson chosen on the timetable, or in an
// address's ?slot=, is chosen in the form; beside "People", the places left
// at the chosen time, counting down as more people are added. No movement:
// it only keeps the form in step.
const within = (root, selector) =>
  root === document
    ? [...document.querySelectorAll(selector)]
    : [root, ...root.querySelectorAll(selector)].filter((el) => el.matches(selector));

let stops = [];

export function start(root) {
  for (const form of within(root, "form[data-booking]")) {
    const choice = form.querySelector("[data-slot-choice]");
    const people = form.querySelector("[data-people]");
    const left = form.querySelector("[data-places-left]");
    if (!choice || !people || !left) continue;
    const wanted = new URLSearchParams(location.search).get("slot");
    if (wanted && [...choice.options].some((o) => o.value === wanted)) choice.value = wanted;
    const show = () => {
      const places = Number(choice.selectedOptions[0]?.dataset.left);
      if (!Number.isFinite(places)) {
        left.textContent = "";
        return;
      }
      for (const option of people.options) option.disabled = Number(option.value) > places;
      if (Number(people.value) > places) people.value = String(places);
      const after = places - Number(people.value);
      left.textContent = after
        ? `${after} ${after === 1 ? "place" : "places"} left after yours`
        : "The last places: you fill it";
    };
    show();
    choice.addEventListener("change", show);
    people.addEventListener("change", show);
    stops.push(() => {
      choice.removeEventListener("change", show);
      people.removeEventListener("change", show);
      left.textContent = "";
    });
  }
}

export function stop() {
  for (const off of stops) off();
  stops = [];
}
