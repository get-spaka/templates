---
name: fingerpost-design
description: The Fingerpost template's design notes — read before changing its pages, sections, styles or server modules.
---

# Fingerpost

A directory people search, filter and add to, built as a product rather than a website: fresh and neighborly, a tool to find eggs on a Sunday. Under a short app bar, a filter bar, then the list beside a map that fills the rest of the screen, as on Airbnb's or Google Maps' map view. No hero, no headline search: the search is the filter bar's first field. It is written with Basecoat (`"spaka": { "kit": "basecoat" }`): read the app-design skill before changing a component.

## Type

- **Schibsted Grotesk**, both roles, self-hosted in `fonts/` (OFL), declared in `styles/site.css`.
- A stand's name on its page, the screen's one title: 600, 26 to 28 px, `tracking-tight`.
- Rows' names, the count, the card's name: 600, 14 to 15 px (`text-[0.9375rem] font-semibold`).
- Text, chips, the form: 400 and 500, 14 px (`text-sm`).
- Meta (town, what and how, distance, hours): 12 to 13 px, `text-muted-foreground`; the week's hours `tabular-nums`.
- **Texts are a neighbor's.** "Honor box: open every day", "Last checked in May", "Know a stand that's missing?". Never "Discover" or "Explore our directory".

## Colors and shapes

Basecoat's names only (`bg-background`, `bg-muted`, `text-muted-foreground`, `border-border`, `bg-primary text-primary-foreground`), never a color of its own.

- **The grounds.** The list, the app bar and the map's card are the surface (`bg-background`); the filter bar, the pages around a sheet and a hovered row the alternate (`bg-muted`); hairlines between rows `border-border`.
- **Leaf green** (`primary`) is in few places: a chosen chip (filled), "Add a stand", the chosen row's edge (`border-primary bg-primary/5`), an open stand's pin, the months of a season, links in text, the focus ring.
- **The states** are badges with a dot (`parts/status.liquid`): open in the success color (`bg-success/15`, dot `bg-success`), opening later in the warning color (`bg-warning/20`, dot `bg-warning`), closed for the season muted. Their text stays the foreground, so it reads in both modes. Open now is the success color, apart from the leaf of the accent.
- **Shapes:** `--theme-radius` 0.5625 rem; chips and the Map button are pills (`rounded-full`), photos and fields `rounded-md`, the sheet Basecoat's card; borders of 1 px.
- **Light & dark.** `theme.css` has a dark palette after the light one; the app bar's menu (`data-spaka-mode-set`: light, dark, device) lets the visitor choose, kept in their browser.

## Effects

- **The list reordering** is the signature. The results (`#results`, `data-reorder`) are swapped by htmx as the visitor types (200 ms after the last key) or taps a chip, with the View Transitions API (`hx-swap="outerHTML transition:true"` on `parts/finder.liquid`).
  - Each row carries `view-transition-name: stand-<id>` (`parts/stand-row.liquid`): a row that stays slides to its new place in 300 ms `ease-out`, one that leaves fades out in 150 ms, one that comes fades in. The rules are in `styles/site.css`. Under reduced motion the swap is instant.
  - `scripts/reorder.js` moves nothing: it puts the results' address in the address bar (`data-address`), keeps the field's words, and keeps the focus on a chip tapped.
- **The map** (`scripts/map.js`, `data-map-panel`): MapLibre GL (`maplibre-gl`) with OpenFreeMap's `positron` tiles, tinted at load to the theme (land the alternate ground, roads the surface, lines the border, woods and water lightly tinted) and again when light or dark changes. It loads after the list: when the page is idle on a wide screen, or when Map (`data-map-toggle`) is tapped on a phone, where it opens full screen (`data-view="map"` on `[data-finder]`) with List to come back.
  - A pin is a row's `<template data-marker>` at its `data-lat` and `data-lng`: green when open, muted otherwise, in the text color when chosen (`data-chosen`). Its card is the row's `<template data-pin>`.
  - A row hovered marks its pin (`data-near` on the pin); a pin hovered or chosen marks its row (`data-near`, `data-chosen` on the row, read by `group/row`).
  - The credit "Map data © OpenStreetMap contributors, OpenFreeMap" stays in its corner.
- **Basecoat's own:** the More popover of chips (`.popover`), the light or dark menu (`.dropdown-menu`). Nothing else moves.
- **In edit mode** no script runs: the list shows every stand, and the map's place shows its fallback (`data-map-fallback`), the stands' towns as a list of links.

## Lists and data

- **`stands`** is the maker's entries: name, town, what (choices), how (choices), days, opens and closes (`7:00`, `5:30 pm`, `dawn`, `dusk`), a season (`season_from`, `season_to`) or `year_round`, pay, price (a line), address, a map link, `latitude` and `longitude`, phone, website, photos, `checked` (the day the maker last checked it) and a few words. Each has its page at `/stands/<id>`.
- **`proposals`** is collected (`review: true`): what visitors send from `/add`. The maker approves one in the Content tab, gives it `checked` and coordinates if they like, and it joins the list at `/stand?id=<id>`; `/stand` alone lists them, "Added by neighbors". A proposal with `corrects` is a correction of the entry it names: it never shows; the maker reads it and changes that entry. The proposer's name and e-mail never leave `server/lib/listing.ts`.
- **`directory`** is the directory itself: its name, line, area, keeper, e-mail (where proposals go), time zone (as `America/New_York`) and center, where distances are measured from.
- **`{% load search %}`** (server/search.ts) takes `q`, `what`, `how`, `when` (`now`, `weekend`), `snap`, and `toggle` (a chip tapped, `what:eggs`). It gives `search.stands` (each with `status`, `href`, `photo`, `weekend`, `snap`, `distance` and `miles`), the best match first then the nearest, `count`, `open` (how many are open now), `total`, `filtered`, `address` (the canonical query, as `?q=eggs&how=honor-box`), `chips` (`what` and `how` are the values the entries use, the most used first), `on` (the chips on, for the form's hidden fields) and `near`, for an empty result, the same search without one chip.
- **`{% load entry id: … %}`** (server/entry.ts) gives one entry with its `status`, its `week` (seven days, today marked) and its `season` (twelve months). Nothing for a proposal waiting, a correction or an unknown id.
- **The status** is computed in the directory's time zone: `open` (with `until`), `daily` (an honor box open dawn to dusk every day), `opens` (`day`, `at`), `later` (`date`, `at`) or `season` (`month`). `parts/status.liquid` says it in words and picks its tone.
- **`at`**, an instant (`2026-07-14T10:00:00-04:00`), sees the directory at that moment: the tests use it, and so can a link.
- **Proposals** go through `server/propose.ts` (an action, its answer `fragments/proposed.liquid`), which adds the record and sends two e-mails through `@get-spaka/email`: to the keeper, what was sent; to the proposer, thanks.

## Rules for the site's whole life

- The home is the tool: the filter bar, the list and the map from the first screen, nothing above them.
- Leaf green stays rare: a screen where everything is green has no accent.
- A state is a badge with a dot, never a color of text alone.
- Every row carries its own `view-transition-name`, unique on the page; a new list of rows takes another prefix.
- A filter lives in the address: a new one is a field of `search` that `addressOf` writes and a chip of `parts/facets.liquid`.
- Buttons, chips and labels hold a third more text on one line (`whitespace-nowrap`).
- An entry's page always says when it was last checked, or that a neighbor added it and it is not checked yet, and offers "Suggest a correction".
- Listings are never paid for: keep that line in the footer true or remove it.
