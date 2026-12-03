---
name: fingerpost-design
description: The Fingerpost template's design notes — read before changing its pages, sections, styles or server modules.
---

# Fingerpost

A directory people search, filter and add to. Its direction is fresh, open-air and neighborly: a painted board by the road, the kind that says EGGS and points down a lane. Its one move is the search as the headline. The home page opens on a short question and the search field set large on a sprout-green board shaped like a fingerpost's arm, the chips under it, the count, then the entries. Typing is the first thing to do.

## Type

- **National Park** (`--font-heading`), after the routed signs of the US parks, says what a board by the road would say:
  - the search field, 800, `text-3xl` then `text-5xl` (`.search-field`);
  - page titles (`.stand-title`), the empty result (`.empty-title`) and the question above the search (`.lede`), 700 to 800;
  - entries' names (`.stand-name`), 700 at 1.25 rem, tight;
  - chips, the count, labels (`.chip-label`), tags and the status word, 600 to 700 at 0.9375 rem.
- **Vollkorn** (`--font-body`) is for reading: an entry's few sentences, the form, the footer. 1.0625 to 1.125 rem, `leading-relaxed`, `max-w-prose`. Figures are lining everywhere (`font-variant-numeric: lining-nums` on the body), so days and hours line up.
- **Texts are a neighbor's.** "Eggs at the end of a drive", "Honor box: open every day", "Last checked in May". Never "Discover" or "Explore our directory".

## Colors and shapes

- **The page** (`bg-base-100`) is a pale green-white; its alternate (`bg-base-200`) holds the form, a stand's sign panel, and the ground of a card without a photo.
- **Sprout** (`bg-primary`, text `text-primary-content`, which is soil) is a ground, never a text color:
  - the search board;
  - a chip chosen (`aria-pressed="true"`), with a dot before it;
  - the primary buttons, today in a stand's week, the months of its season;
  - an open stand's dot and the map's pins.
- **Leaf** (`text-accent`) is the color of the status word when a stand is open, of links in text and of "Clear all".
- **Soil** (`bg-secondary`) is the footer's band and the Map toggle when chosen. The header sits on the page with a soil rule under it (`border-b-2 border-neutral`).
- **Shapes:** `rounded-box` (0.75 rem) on cards, photos and panels; pills (`rounded-field`) on chips, buttons and fields; borders of 1 px in `border-base-300`; no shadows.
- **The fingerpost's arm** is a board with a point on its right, cut with `clip-path`: the search (`.search-board`) and the painted board of a card without a photo (`.board`, the first thing it sells in capitals). Keep the arm to those two.
- **Light & dark.** `theme.css` has a dark palette after the light one; the footer's switch (`data-spaka-mode-set="toggle"`) lets the visitor choose. Colors come from the theme's variables only, so both work.

## Effects

- **The list reordering** is the signature. The results (`#results`, `data-reorder`) are swapped by htmx as the visitor types (200 ms after the last key) or taps a chip, with the View Transitions API (`hx-swap="outerHTML transition:true"` on `parts/finder.liquid`).
  - Each card carries `view-transition-name: stand-<id>` (`parts/stand-card.liquid`): a card that stays slides to its new place in 300 ms, one that leaves fades out in 150 ms, one that comes fades in. The rules are at the end of `styles/site.css`.
  - The rest of the page changes at once. Under reduced motion every card does too.
  - `scripts/reorder.js` moves nothing: it puts the results' address in the address bar (`data-address`), keeps the field's words, and keeps the focus on a chip tapped.
- **Chips** fill with sprout in 150 ms. **The map's panel** opens in 250 ms (`grid-template-rows`). Nothing else moves.
- **The map** (`scripts/map.js`, `data-map-panel`): List or Map (`data-map-toggle`), then MapLibre GL (`maplibre-gl`) with OpenFreeMap's `positron` tiles, loaded only once Map is chosen. Its colors are the theme's, read from the page at load and when the visitor's light or dark changes. A pin is a card's `data-lat` and `data-lng`; its card on tap is the card's `<template data-pin>`. The credit under it, "OpenFreeMap © OpenMapTiles Data from OpenStreetMap", stays wherever the map is.
- In edit mode no script runs: the home shows every entry, the search field empty, the map closed.

## Lists and data

- **`stands`** is the maker's entries: name, town, what (choices), how (choices), days, opens and closes (`7:00`, `5:30 pm`, `dawn`, `dusk`), a season (`season_from`, `season_to`) or `year_round`, pay, address, a map link, `latitude` and `longitude`, phone, website, photos, `checked` (the day the maker last checked it) and a few words. Each has its page at `/stands/<id>`.
- **`proposals`** is collected (`review: true`): what visitors send from `/add`. The maker approves one in the Content tab, gives it `checked` and coordinates if they like, and it joins the list at `/stand?id=<id>`; `/stand` alone lists them, "Added by neighbors". A proposal with `corrects` is a correction of the entry it names: it never shows; the maker reads it and changes that entry. The proposer's name and e-mail never leave `server/lib/listing.ts`.
- **`directory`** is the directory itself: its name, line, the question above the search (`ask`), area, keeper, e-mail (where proposals go), time zone (as `America/New_York`) and the map's center.
- **`{% load search %}`** (server/search.ts) takes `q`, `what`, `how`, `when` (`now`, `weekend`), `snap`, and `toggle` (a chip tapped, `what:eggs`). It gives `search.stands` (each with `status`, `href`, `photo`, `weekend`, `snap`), `count`, `total`, `filtered`, `address` (the canonical query, as `?q=eggs&how=honor-box`), `chips` (`what` and `how` are the values the entries use, the most used first: change the choices and the chips follow), `on` (the chips on, for the form's hidden fields) and `near`, for an empty result, the same search without one chip.
- **`{% load entry id: … %}`** (server/entry.ts) gives one entry with its `status`, its `week` (seven days, today marked) and its `season` (twelve months). Nothing for a proposal waiting, a correction or an unknown id.
- **The status** is computed in the directory's time zone: `open` (with `until`), `daily` (an honor box open dawn to dusk every day), `opens` (`day`, `at`), `later` (`date`, `at`) or `season` (`month`). `parts/status.liquid` says it in words. Dawn and dusk are the sun's, from the directory's latitude and longitude.
- **`at`**, an instant (`2026-07-14T10:00:00-04:00`), sees the directory at that moment: the tests use it, and so can a link.
- **Every page reads well when a load answers nothing**: the home then lists `data.stands` with no status, and a stand's page shows its days and hours as written.
- **Proposals** go through `server/propose.ts` (an action, its answer `fragments/proposed.liquid`), which adds the record and sends two e-mails through `@get-spaka/email`: to the keeper, what was sent; to the proposer, thanks.

## Rules for the site's whole life

- The home is the tool: the search on its board first, no hero above it.
- Sprout is never text, and stays a ground under soil text.
- Every card carries its own `view-transition-name`, unique on the page; a new list of cards takes another prefix.
- A filter lives in the address: a new one is a field of `search` that `addressOf` writes and a chip of `parts/facets.liquid`.
- An entry's page always says when it was last checked, or that a neighbor added it and it is not checked yet, and offers "Suggest a correction".
- Listings are never paid for: keep that line in the footer true or remove it.
