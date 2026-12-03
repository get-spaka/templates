# Fingerpost

Fingerpost is a directory that people search, filter and add to. Its home page is the search itself: a question, the search field set large on a sprout-green board shaped like a fingerpost's arm, chips for what, how and when, the count, then the entries as cards, each saying whether it is open now. The cards move to their new places as the visitor types, and the address keeps the search so a link opens the same results. A map shows them as pins. Anyone can propose an entry or a correction; the maker approves it in the Content tab before it shows. It was written for Hollis Farm Stands, a volunteer's list of the farm stands, honor boxes and CSAs around Hollis, New Hampshire. It suits any local directory of places with days and hours: farm stands, markets, thrift shops, food pantries, little free libraries, repair cafés, a town's makers or studios; with a line of text for when they're open (a choice below), it suits listings that aren't places with hours too: associations, therapists, tutors.

**It is an app: it needs to be published on a server** (Spaka's hosting, Node or Cloudflare). The search, the status of each entry and the form all run there; a static export refuses it. Say so to the maker before building.

- **E-mails** go once the maker sets up the e-mail plugin (Resend or Postmark). Until then the directory works the same: proposals are kept in the Content tab, and in the preview each e-mail is kept and shown there, never sent.
- **The map's tiles come from OpenFreeMap**: no key, no account, no limit on views, but no guarantee: it runs on donations and may stop. The map then shows a plain ground with its pins, and the list is unchanged. `template:check` warns that `scripts/map.js` reaches tiles.openfreemap.org: that is the map, on purpose.

## How it is made

- **Header and footer, on every page.**
  - The header (`parts/header.liquid`): the name with a fingerpost's mark (`parts/logo.liquid`), the directory's line on a wide screen, and the `navigation` links whose place is both or header ("Add a stand").
  - The footer (`parts/footer.liquid`) on soil: who keeps the directory, how listings are checked (the `directory` record's text), the e-mail, the footer's links, the area, "Listings are free, and never paid for", and the light or dark switch.
- **The data.**
  - `stands` holds the maker's entries, a page each at `/stands/<id>`.
  - `proposals` is collected (`review: true`): what visitors send from `/add`, waiting for the maker. An approved proposal joins the list and opens at `/stand?id=<id>`; one with `corrects` is a correction and never shows.
  - `directory` is one record: the name, the line, the question above the search (`ask`), the area, the keeper, the e-mail where proposals go, the time zone and the map's center.
  - `navigation` holds the header's and footer's links.
- **The server modules (`server/`)** need no secret.
  - `search.ts` is a `load`: the entries (stands and approved proposals) matched by the words typed and by the chips, each with its status now, the chips, the count, the address of these results and, for an empty result, what is near. `/` and `fragments/directory.liquid` (which htmx asks for as the visitor types) load it.
  - `entry.ts` is a `load`: one entry with its week and season, for its page and for a correction's form.
  - `propose.ts` is the `action` of the form on `/add`: it adds the proposal and sends the two e-mails, and answers with `fragments/proposed.liquid`.
  - `server/lib/hours.ts` reads days, hours (`7:00`, `5:30 pm`, `dawn`, `dusk`) and seasons, and says the status in the directory's time zone; `server/lib/listing.ts` makes the entries.
- **Opening full.** The eight stands of `data/stands/` and three test records of `.spaka/test-records/proposals/` (an approved stand, a correction, one waiting) fill it from the start.
- **Every page reads well when a load answers nothing**, as on a static export: the home lists the stands without their status.
- **Its tests** are in `tests/directory.test.ts`, played by `pnpm template:test` in the preview, on Node and on Cloudflare at fixed instants (`at`).

## When adapting

- **The entries are the maker's.** Never keep Hollis's invented stands.
  - Replace `data/stands/` with the maker's listings, or with three or four plainly of their trade if they have none yet, and say so in the line on what was invented. Each with its photo (below).
  - Replace `.spaka/test-records/proposals/` with the same three cases from their trade (one approved with `checked`, one correction with `corrects` naming one of the new entries, one with `status: pending`), then call reset_database.
  - Rename the datasource `stands` (folder, `pages/stands/`, `data.stands` in `parts/results.liquid`, `parts/propose-form.liquid` and the card block, and `data.list("stands")` in `server/lib/listing.ts` and `server/propose.ts`) only if the maker's entries are plainly something else (`shops`, `pantries`); otherwise keep it and change the words.
- **What an entry is.** The fields `what`, `how` and `pay` hold choices in `data/stands/_datasource.yaml` and `data/proposals/_datasource.yaml`, and the form's lists in `parts/propose-form.liquid` (`whats`, `hows`, `pays`). Set the three to the maker's trade: a thrift shop's `what` is clothes, books, furniture; its `how` is drop-off, shop, pick-up. The chips follow the values the entries use, the most used first, with nothing to change in `server/search.ts`.
  - "Takes SNAP/EBT" is a chip when some entry's `pay` holds SNAP or EBT (`snap` in `server/lib/listing.ts`). Outside the United States, rename or remove it: `parts/facets.liquid`, `server/search.ts` (`snap`) and the payment choices.
  - `town` is a choice of the towns the directory covers: set them in both datasources.
- **The directory.** In `data/directory/hollis.md`, renamed after it: the name, the line, the question above the search (`ask`, in the trade's words: "Eggs at the end of a drive… What are you after?"), the area, the keeper and their first name, who they are, the e-mail where proposals go, the time zone (as `Europe/Paris`) and the map's center (`latitude`, `longitude`). Its text says how listings are checked. The keeper is a real person: ask their name, never invent it; until then write the directory's name.
  - The name is also in the pages' titles (`pages/index.liquid`: "farm stands, honor boxes and CSAs near you") and the footer's line.
  - The footer's link "Write to Meg" (`data/navigation/contact.md`) takes the keeper's first name and e-mail.
- **Words of the trade** in the parts: "stand" and "stands" in `parts/count.liquid`, `parts/results.liquid`, `parts/stand-page.liquid`, `pages/add.liquid`, `pages/stand.liquid`, `fragments/proposed.liquid`, `server/propose.ts` (the e-mails), the navigation records and the aria labels of `parts/finder.liquid`; "Honor box: open every day" in `parts/status.liquid`; the search's placeholder "Eggs, apples, a CSA…".
- **The clock.** Times read as a sign in the United States says them ("Open now until 5 pm", "Opens Wednesday at 7 am"). Elsewhere, write a 24-hour clock in `clock` of `server/lib/hours.ts` ("17:00"), and the time zone in the directory.
- **Coordinates.** Each entry's `latitude` and `longitude` place it on the map and give dawn and dusk; ask for addresses and look them up, never guess. An entry without them is in the list, not on the map.
- **Photos: one for every entry.** Each of the template's entries has a photo, and the list opens on them. Give each of the maker's entries one too: the maker's own, or one of their trade found with find_images and placed with use_image, credited (`media/<name>.json`), a different one for each, never Hollis's. With eight entries, that is eight photos; the fewer there are, the more the list looks unfinished. The painted board, with the first thing an entry sells, is for an entry a neighbor adds later without one, never the look of the whole list.

## Pages

### Home (`/`)

The question and the search field on its board, the chips (What, How, When, Takes SNAP/EBT), the count with Clear all, List or Map, then the entries as cards: a photo or a painted board, the status (open now until when, or when it opens), the name, the town, what it sells and how you buy. An empty result says how many match without one chip, with a link to them.

#### Is there a map?

- **Behind a toggle, loaded when opened** (as built). Visitors see the entries as pins once they choose Map. Nothing to change; tell the maker the tiles come from OpenFreeMap with no guarantee.
- **No map.** For entries without a place (therapists, tutors) or a maker who doesn't want one:
  - Delete `scripts/map.js`, remove `maplibre-gl` from `package.json`, and the map's rules from `styles/site.css` (from `.finder[data-view="map"]` to `.pin-card .status`).
  - In `parts/finder.liquid`, remove the List and Map buttons (`.view-toggle`) and the `.map-panel`; in `parts/stand-card.liquid`, the `<template data-pin>` and the `data-lat`, `data-lng` attributes.
  - `latitude` and `longitude` stay in `data/directory/` and the entries: they give dawn and dusk.

#### Who adds entries?

- **Anyone proposes, the maker approves** (as built). Visitors send entries and corrections from `/add`; the maker reads them in the Content tab, under Proposals, and approves or rejects each. Nothing to change.
- **Only the maker.** For a directory one person keeps from what they know:
  - Delete `pages/add.liquid`, `pages/stand.liquid`, `parts/propose-form.liquid`, `fragments/proposed.liquid`, `server/propose.ts`, `data/proposals/`, `.spaka/test-records/proposals/`, `data/navigation/add.md` and `added.md`; remove `@get-spaka/email` from `package.json`.
  - In `server/lib/listing.ts`, `entriesAt` reads `stands` alone: remove the loop over proposals.
  - "Suggest a correction" in `parts/stand-page.liquid` becomes a link to write to the keeper: `mailto:` the directory's e-mail, its subject "A correction for" and the entry's name.
  - Remove the tests that propose or correct from `tests/directory.test.ts`.

#### What does an entry say about when it's open?

- **Days, hours and season, with today's status** (as built). Each card says whether it is open now; the When chips find what is open now or this weekend.
- **A line of text.** For listings that aren't places with hours (associations, therapists, tutors):
  - Replace `days`, `opens`, `closes`, `season_from`, `season_to` and `year_round` with one text field `hours` ("By appointment, weekdays") in both datasources and the form.
  - Remove the When fieldset from `parts/facets.liquid`, `when` from `server/search.ts`, and `{% render 'status' … %}` from `parts/stand-card.liquid` and `parts/stand-page.liquid`. The sign panel's week and season become `stand.hours`; `server/entry.ts` and `server/lib/hours.ts` go, the pages reading the record alone.
  - Remove the tests on the status from `tests/directory.test.ts`.

### A stand (`/stands`)

An entry's page: back to all, its status, its name, town and what it sells, up to three photos, then two columns. On the left, its few words, what it sells, how you buy and how to pay as tags, the address with a map link, the phone and website, when the keeper last checked it, and "Suggest a correction"; on the right, the sign panel, which stays in view as the page scrolls: its week (today marked) and its season month by month.

#### Photos?

- **One to three per entry** (as built): the first on its card, up to three on its page. Ask the maker for their own or take credited ones.
- **None.** For entries the maker has no pictures of:
  - Remove the `photos` field from `data/stands/_datasource.yaml`, the `.photo-row` from `parts/stand-page.liquid`, and the image from `parts/stand-card.liquid`, keeping its painted board (`.board-ground`) for every card or none: without it, the card's name goes to `text-2xl`.

When removed: delete `pages/stands/`. Every entry then opens at `/stand?id=<id>`, which reads stands too: in `server/lib/listing.ts`, `entryOf` gives that `href` to both kinds, and `parts/stand-card.liquid` falls back to it rather than `/stands/<id>`. Photos stay on the cards.

### A proposed stand (`/stand`)

Without an id, the stands added by neighbors as cards, "Added by neighbors", linked from the footer. With one (`/stand?id=<id>`), the same page as a stand's, for a proposal the maker approved, read through the `entry` load; without a photo until the maker moves it to the entries. An id it doesn't list (waiting, a correction, a typo) says that stand isn't listed.

When removed: as "Only the maker" under Home, with the footer's link `data/navigation/added.md`.

### Add a stand (`/add`)

What a proposal asks for, then the form: the entry's name, town and address, what it sells and how you buy, its days, hours and season, how to pay, the phone and website, a few words, and the proposer's name and e-mail (never shown). Sent, it thanks them and says the keeper checks every listing before it shows. With `?corrects=<id>` it is a correction: the form filled with what the entry says, and "What changed?" first.

When removed: as "Only the maker" under Home.
