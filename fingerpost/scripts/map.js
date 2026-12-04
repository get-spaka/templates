// data-map-panel: the map beside the list, MapLibre GL with OpenFreeMap's
// tiles (no key, no account). It loads after the list: once the page is idle
// on a wide screen, or when the Map button (data-map-toggle) is tapped on a
// phone, where it opens full screen with List to come back. Until then, and in
// edit mode, its place shows the stands' towns (data-map-fallback).
//
// Its pins are the rows of the results (#results [data-stand]), at their
// data-lat and data-lng, made from each row's <template data-marker>; when htmx
// swaps the results, the pins follow. A row hovered marks its pin (data-near),
// a pin chosen marks its row (data-chosen) and opens the row's
// <template data-pin> as a small card. The map's colors are the theme's, read
// from the page, and change with the visitor's light or dark. Under reduced
// motion the map jumps rather than flies.
//
// MapLibre runs its tiles in a worker, a module of its own: the import below
// that never runs is how Spaka knows to make it, and setWorkerUrl points
// MapLibre to it.

const STYLE = "https://tiles.openfreemap.org/styles/positron";
const worker = () => import("maplibre-gl/dist/maplibre-gl-worker.mjs");

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const wide = () => matchMedia("(min-width: 64rem)").matches;
const within = (root, selector) =>
  root === document
    ? [...document.querySelectorAll(selector)]
    : [root, ...root.querySelectorAll(selector)].filter((el) => el.matches(selector));

let library = null;
let map = null;
let popup = null;
/** The pins, by the id of their stand: { marker, pin, row }. */
let pins = new Map();
let chosen = null;
let stops = [];

/** A theme color as MapLibre reads it, "rgba(r, g, b, a)": the page's CSS, drawn once. */
function colorOf(css, probe, paint) {
  probe.style.color = "";
  probe.style.color = css;
  paint.clearRect(0, 0, 1, 1);
  paint.fillStyle = getComputedStyle(probe).color;
  paint.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = paint.getImageData(0, 0, 1, 1).data;
  return `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`;
}

/** The map's colors: the list's surface for the land, the ground for roads' casing, the border for lines. */
function palette(panel) {
  const probe = document.createElement("span");
  probe.hidden = true;
  panel.append(probe);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const paint = canvas.getContext("2d", { willReadFrequently: true });
  const mix = (a, b, share) => `color-mix(in oklch, var(${a}) ${share}%, var(${b}))`;
  const of = (css) => colorOf(css, probe, paint);
  const colors = {
    land: of("var(--color-muted)"),
    green: of(mix("--color-primary", "--color-muted", 22)),
    water: of(mix("--color-info", "--color-muted", 35)),
    road: of("var(--color-background)"),
    major: of("var(--color-background)"),
    building: of(mix("--color-border", "--color-muted", 60)),
    border: of("var(--color-border)"),
    text: of("var(--color-muted-foreground)"),
    halo: of("var(--color-muted)"),
  };
  probe.remove();
  return colors;
}

/** Positron, in the theme's colors: each layer by what it draws. */
function tint(panel) {
  if (!map?.isStyleLoaded()) return;
  const c = palette(panel);
  for (const layer of map.getStyle().layers ?? []) {
    const what = `${layer["source-layer"] ?? ""} ${layer.id}`;
    const set = (property, value) => {
      try {
        map.setPaintProperty(layer.id, property, value);
      } catch {}
    };
    if (layer.type === "background") set("background-color", c.land);
    else if (layer.type === "fill") {
      if (/water/.test(what)) set("fill-color", c.water);
      else if (/park|wood|grass|forest|landcover|wetland/.test(what)) set("fill-color", c.green);
      else if (/building/.test(what)) set("fill-color", c.building);
      else set("fill-color", c.land);
      set("fill-outline-color", "rgba(0, 0, 0, 0)");
    } else if (layer.type === "line") {
      if (/water/.test(what)) set("line-color", c.water);
      else if (/boundary|admin/.test(what)) set("line-color", c.border);
      else if (/motorway|trunk|primary|major/.test(what)) set("line-color", c.major);
      else set("line-color", c.road);
    } else if (layer.type === "symbol") {
      set("text-color", c.text);
      set("text-halo-color", c.halo);
    }
  }
}

/** A stand chosen on the map, or none: its pin and row marked, its card open. */
function choose(id) {
  if (chosen && pins.has(chosen)) {
    const was = pins.get(chosen);
    delete was.pin.dataset.chosen;
    was.pin.setAttribute("aria-expanded", "false");
    if (was.row.isConnected) delete was.row.dataset.chosen;
  }
  popup?.remove();
  popup = null;
  chosen = id && pins.has(id) ? id : null;
  if (!chosen) return;
  const { marker, pin, row } = pins.get(chosen);
  pin.dataset.chosen = "";
  pin.setAttribute("aria-expanded", "true");
  row.dataset.chosen = "";
  row.scrollIntoView({ block: "nearest", behavior: reduced() ? "auto" : "smooth" });
  const template = row.querySelector("template[data-pin]");
  popup = new library.Popup({
    closeButton: false,
    closeOnClick: true,
    offset: 18,
    maxWidth: "none",
    focusAfterOpen: false,
  });
  if (template) popup.setDOMContent(template.content.cloneNode(true));
  popup.setLngLat(marker.getLngLat()).addTo(map);
  popup.on("close", () => {
    if (chosen === id) choose(null);
  });
}

function place(_panel, fit = true) {
  if (!map || !library) return;
  const was = chosen;
  choose(null);
  for (const { marker } of pins.values()) marker.remove();
  pins = new Map();
  const bounds = new library.LngLatBounds();
  for (const row of document.querySelectorAll("#results [data-stand]")) {
    const lat = Number.parseFloat(row.dataset.lat ?? "");
    const lng = Number.parseFloat(row.dataset.lng ?? "");
    const template = row.querySelector("template[data-marker]");
    const pin = template?.content.firstElementChild?.cloneNode(true);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !pin) continue;
    const id = row.dataset.stand;
    pin.setAttribute("aria-expanded", "false");
    pin.addEventListener("click", (event) => {
      event.stopPropagation();
      choose(chosen === id ? null : id);
    });
    pin.addEventListener("pointerenter", () => (row.dataset.near = ""));
    pin.addEventListener("pointerleave", () => delete row.dataset.near);
    const marker = new library.Marker({ element: pin, anchor: "bottom" }).setLngLat([lng, lat]).addTo(map);
    pins.set(id, { marker, pin, row });
    bounds.extend([lng, lat]);
  }
  if (was && pins.has(was)) choose(was);
  if (!fit) return;
  const animate = !reduced();
  if (pins.size > 1) map.fitBounds(bounds, { padding: 64, maxZoom: 13, animate });
  else if (pins.size === 1) map.jumpTo({ center: bounds.getCenter(), zoom: 12 });
}

async function open(panel) {
  if (map) {
    map.resize();
    return;
  }
  library ??= await import("maplibre-gl");
  if (!panel.isConnected || map) return;
  library.setWorkerUrl(import.meta.resolve("maplibre-gl/dist/maplibre-gl-worker.mjs"));
  const canvas = panel.querySelector("[data-map-canvas]");
  const lat = Number.parseFloat(panel.dataset.lat ?? "");
  const lng = Number.parseFloat(panel.dataset.lng ?? "");
  map = new library.Map({
    container: canvas,
    style: STYLE,
    center: Number.isFinite(lat) && Number.isFinite(lng) ? [lng, lat] : [0, 0],
    zoom: 10,
    attributionControl: false,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    fadeDuration: reduced() ? 0 : 300,
  });
  map.touchZoomRotate.disableRotation();
  map.addControl(new library.NavigationControl({ showCompass: false }), "top-right");
  // A tile that does not come (offline, OpenFreeMap down) leaves the ground plain: nothing to report.
  map.on("error", () => {});
  map.on("style.load", () => tint(panel));
  map.once("load", () => {
    const fallback = panel.querySelector("[data-map-fallback]");
    if (fallback) fallback.hidden = true;
  });
  place(panel);
}

export function start(root) {
  for (const panel of within(root, "[data-map-panel]")) {
    const finder = panel.closest("[data-finder]") ?? document.body;
    const buttons = [...finder.querySelectorAll("[data-map-toggle]")];
    const list = finder.querySelector("[data-list]");
    const show = (view) => {
      if (view === "map") finder.dataset.view = "map";
      else delete finder.dataset.view;
      if (view === "map") void open(panel).then(() => map?.resize());
    };
    const toggle = (event) => show(event.currentTarget.dataset.mapToggle);
    for (const b of buttons) b.addEventListener("click", toggle);

    // On a wide screen the map loads once the list is shown and the page idle.
    const screen = matchMedia("(min-width: 64rem)");
    let idle = 0;
    const soon = () => {
      if (!wide() || map) return;
      idle =
        "requestIdleCallback" in window
          ? requestIdleCallback(() => void open(panel), { timeout: 1500 })
          : setTimeout(() => void open(panel), 300);
    };
    const resized = () => {
      if (wide()) {
        delete finder.dataset.view;
        soon();
      }
      map?.resize();
    };
    screen.addEventListener("change", resized);
    soon();

    // A row hovered or focused marks its pin.
    const near = (event) => {
      const row = event.target instanceof Element ? event.target.closest("[data-stand]") : null;
      for (const { pin, row: r } of pins.values()) {
        if (r === row) pin.dataset.near = "";
        else delete pin.dataset.near;
      }
    };
    const far = () => {
      for (const { pin } of pins.values()) delete pin.dataset.near;
    };
    list?.addEventListener("pointerover", near);
    list?.addEventListener("focusin", near);
    list?.addEventListener("pointerleave", far);

    // The visitor's light or dark, changed: the map's colors with it.
    const mode = new MutationObserver(() => tint(panel));
    mode.observe(document.documentElement, { attributes: true, attributeFilter: ["data-spaka-mode-shown"] });

    stops.push(() => {
      for (const b of buttons) b.removeEventListener("click", toggle);
      screen.removeEventListener("change", resized);
      if (idle) ("cancelIdleCallback" in window ? cancelIdleCallback : clearTimeout)(idle);
      list?.removeEventListener("pointerover", near);
      list?.removeEventListener("focusin", near);
      list?.removeEventListener("pointerleave", far);
      mode.disconnect();
      choose(null);
      for (const { marker, row } of pins.values()) {
        marker.remove();
        delete row.dataset.near;
      }
      pins = new Map();
      map?.remove();
      map = null;
      delete finder.dataset.view;
      const fallback = panel.querySelector("[data-map-fallback]");
      if (fallback) fallback.hidden = false;
    });
  }
  // New results: the pins follow.
  if (root !== document && map && within(root, "[data-reorder]").length) {
    const panel = document.querySelector("[data-map-panel]");
    if (panel) place(panel);
  }
}

export function stop() {
  for (const off of stops) off();
  stops = [];
}

void worker;
