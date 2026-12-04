// The browser's voter id (Q719): drawn once with crypto.randomUUID() and kept in
// the browser's storage, then added to every vote this page sends and to every
// fragment it asks for, so a vote counts once per browser and the ideas this
// browser voted for show counted. It moves nothing.
//
// The page comes with every button uncounted (a page is the same for everyone);
// once loaded, the board (or the idea) is asked for again with the voter id,
// from its data-board-src. With no storage (a private window that refuses it),
// the id is new at each visit: the browser still votes. With no script (edit
// mode, scripts off), the counts show and a vote is refused with a line that
// says why.

const KEY = "corkboard-voter";
let fallback = null;

function voter() {
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    fallback ??= crypto.randomUUID();
    return fallback;
  }
}

/** Adds the voter id to a vote and to a fragment of the board or of an idea. */
function add(event) {
  const request = event.detail?.ctx?.request;
  const action = String(request?.action ?? "");
  if (
    !request?.body ||
    !/^\/(_server\/vote|fragments\/(board|idea|similar))\b/.test(new URL(action, location.href).pathname)
  )
    return;
  request.body.set("voter", voter());
}

let listening = false;

export function start(root) {
  if (!listening) {
    document.addEventListener("htmx:config:request", add);
    listening = true;
  }
  // Once per page: the board or the idea again, with this browser's votes counted.
  if (root !== document) return;
  const htmx = globalThis.htmx;
  if (!htmx?.ajax) return;
  for (const el of document.querySelectorAll("[data-board-src]")) {
    if (!el.id) continue;
    htmx.ajax("GET", el.getAttribute("data-board-src"), { target: `#${el.id}`, swap: "outerHTML" }).catch(() => {});
  }
}

export function stop() {
  document.removeEventListener("htmx:config:request", add);
  listening = false;
}
