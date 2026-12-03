// data-map-panel: List or Map (data-map-toggle), and the map itself: MapLibre
// GL with OpenFreeMap's tiles (no key, no account), loaded the first time Map
// is chosen. Its pins are the stands in the results, the cards' data-lat and
// data-lng, and a pin's card is the card's <template data-pin>: when htmx
// swaps the results, the pins follow. The map's colors are the theme's, read
// from the page, and change with the visitor's light or dark. Under reduced
// motion the map jumps rather than flies.
//
// MapLibre runs its tiles in a worker, a module of its own: the import
// below that never runs is how Spaka knows to make it, and setWorkerUrl
// points MapLibre to it.

const STYLE = "https://tiles.openfreemap.org/styles/positron";
const worker = () => import("maplibre-gl/dist/maplibre-gl-worker.mjs");

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const within = (root, selector) =>
  root === document
    ? [...document.querySelectorAll(selector)]
    : [root, ...root.querySelectorAll(selector)].filter((el) => el.matches(selector));

let library = null;
let map = null;
let markers = [];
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
    ground: of("var(--color-base-100)"),
    land: of("var(--color-base-200)"),
    green: of(mix("--color-primary", "--color-base-100", 20)),
    water: of(mix("--color-accent", "--color-base-100", 14)),
    road: of(mix("--color-base-content", "--color-base-100", 16)),
    major: of(mix("--color-base-content", "--color-base-100", 30)),
    building: of(mix("--color-base-content", "--color-base-100", 8)),
    border: of(mix("--color-base-content", "--color-base-100", 40)),
    text: of("var(--color-base-content)"),
    quiet: of(mix("--color-base-content", "--color-base-100", 70)),
    halo: of("var(--color-base-100)"),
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
    if (layer.type === "background") set("background-color", c.ground);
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
      set("text-color", /water/.test(what) ? c.quiet : c.text);
      set("text-halo-color", c.halo);
    }
  }
}

function place(panel) {
  if (!map || !library) return;
  for (const marker of markers) marker.remove();
  markers = [];
  const bounds = new library.LngLatBounds();
  for (const card of document.querySelectorAll("#results [data-stand]")) {
    const lat = Number.parseFloat(card.dataset.lat ?? "");
    const lng = Number.parseFloat(card.dataset.lng ?? "");
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const pin = document.createElement("button");
    pin.type = "button";
    pin.className = "pin";
    pin.setAttribute("aria-label", card.querySelector(".stand-name")?.textContent?.trim() ?? "");
    pin.setAttribute("aria-expanded", "false");
    const template = card.querySelector("template[data-pin]");
    const popup = new library.Popup({ closeButton: false, offset: 22, maxWidth: "18rem", focusAfterOpen: false });
    if (template) popup.setDOMContent(template.content.cloneNode(true));
    popup.on("open", () => pin.setAttribute("aria-expanded", "true"));
    popup.on("close", () => pin.setAttribute("aria-expanded", "false"));
    const marker = new library.Marker({ element: pin, anchor: "bottom" })
      .setLngLat([lng, lat])
      .setPopup(popup)
      .addTo(map);
    markers.push(marker);
    bounds.extend([lng, lat]);
  }
  const animate = !reduced();
  if (markers.length > 1) map.fitBounds(bounds, { padding: 56, maxZoom: 13, animate });
  else if (markers.length === 1) map.jumpTo({ center: bounds.getCenter(), zoom: 12 });
  else {
    const lat = Number.parseFloat(panel.dataset.lat ?? "");
    const lng = Number.parseFloat(panel.dataset.lng ?? "");
    if (Number.isFinite(lat) && Number.isFinite(lng)) map.jumpTo({ center: [lng, lat], zoom: 10 });
  }
}

async function open(panel) {
  if (map) {
    map.resize();
    place(panel);
    return;
  }
  library ??= await import("maplibre-gl");
  if (!panel.isConnected || panel.hidden) return;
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
    scrollZoom: false,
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
  map.once("load", () => place(panel));
}

export function start(root) {
  for (const panel of within(root, "[data-map-panel]")) {
    const finder = panel.closest(".finder") ?? document.body;
    const buttons = [...finder.querySelectorAll("[data-map-toggle]")];
    const show = (view) => {
      finder.dataset.view = view;
      panel.hidden = view !== "map";
      for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.mapToggle === view));
      if (view === "map") void open(panel);
    };
    const choose = (event) => show(event.currentTarget.dataset.mapToggle === "map" ? "map" : "list");
    for (const b of buttons) b.addEventListener("click", choose);
    // The visitor's light or dark, changed: the map's colors with it.
    const mode = new MutationObserver(() => tint(panel));
    mode.observe(document.documentElement, { attributes: true, attributeFilter: ["data-spaka-mode", "class"] });
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    const retint = () => tint(panel);
    scheme.addEventListener("change", retint);
    stops.push(() => {
      for (const b of buttons) b.removeEventListener("click", choose);
      mode.disconnect();
      scheme.removeEventListener("change", retint);
      for (const marker of markers) marker.remove();
      markers = [];
      map?.remove();
      map = null;
      delete finder.dataset.view;
      panel.hidden = true;
      for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.mapToggle === "list"));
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
