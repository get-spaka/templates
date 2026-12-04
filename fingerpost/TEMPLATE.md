# Fingerpost

Fingerpost is a directory that people search, filter and add to, built as a product: under a short app bar, a filter bar (the search field, chips for open now, this weekend, SNAP/EBT and what is sold, then More), and below it the list beside a map that fills the rest of the screen, as on Airbnb's or Google Maps' map view. Each row says in a badge whether the stand is open now, and the rows slide to their new places as the visitor types; the address keeps the search so a link opens the same results. Anyone can propose an entry or a correction; the maker approves it in the Content tab before it shows. It was written for Hollis Farm Stands, a volunteer's list of the farm stands, honor boxes and CSAs around Hollis, New Hampshire. It suits any local directory of places with days and hours: farm stands, markets, thrift shops, food pantries, little free libraries, repair cafés, a town's makers or studios; with a line of text for when they're open (a choice below), it suits listings that aren't places with hours too: associations, therapists, tutors.

**It is an app: it needs to be published on a server** (Spaka's hosting, Node or Cloudflare). The search, the status of each entry and the form all run there; a static export refuses it. Say so to the maker before building.

- **E-mails** go once the maker sets up the e-mail plugin (Resend or Postmark). Until then the directory works the same: proposals are kept in the Content tab, and in the preview each e-mail is kept and shown there, never sent.
- **The map's tiles come from OpenFreeMap**: no key, no account, no limit on views, but no guarantee: it runs on donations and may stop. The map then shows a plain ground with its pins, and the list is unchanged. `template:check` warns that `scripts/map.js` reaches tiles.openfreemap.org: that is the map, on purpose.

## How it is made

- **The app bar** (`parts/header.liquid`): the mark and name (`parts/logo.liquid`), "Kept by" and the keeper, the `navigation` links whose place is both or header ("Add a stand"), and the light or dark menu (`parts/mode-menu.liquid`).
- **The footer** (`parts/footer.liquid`) is one muted line: the area, "Listings are free, and never paid for", the footer's links. On the home page it sits at the foot of the list.
- **The home page is the tool** (`parts/finder.liquid`): the filter bar (`parts/facets.liquid`), the count (`parts/count.liquid`), the rows (`parts/results.liquid`, each `parts/stand-row.liquid` with its status, `parts/status.liquid`) and the map. It is written with Basecoat (`"spaka": { "kit": "basecoat" }` in `package.json`).
- **The data.**
  - `stands` holds the maker's entries, a page each at `/stands/<id>`.
  - `proposals` is collected (`review: true`): what visitors send from `/add`. An approved proposal joins the list and opens at `/stand?id=<id>`; one with `corrects` is a correction and never shows.
  - `directory` is one record: the name, the line, the area, the keeper, the e-mail where proposals go, the time zone and the center (where distances are measured from).
  - `navigation` holds the app bar's and footer's links.
- **The server modules (`server/`)** need no secret.
  - `search.ts` is a `load`: the entries (stands and approved proposals) matched by the words typed and by the chips, the best match first, then the nearest; each with its status now, the chips, the count, the address of these results and, for an empty result, what is near. `/` and `fragments/directory.liquid` (which htmx asks for as the visitor types) load it.
  - `entry.ts` is a `load`: one entry with its week and season, for its page and for a correction's form.
  - `propose.ts` is the `action` of the form on `/add`: it adds the proposal and sends the two e-mails, and answers with `fragments/proposed.liquid`.
  - `server/lib/hours.ts` reads days, hours (`7:00`, `5:30 pm`, `dawn`, `dusk`) and seasons, and says the status in the directory's time zone; `server/lib/listing.ts` makes the entries and their distance in miles.
- **Opening full.** The eight stands of `data/stands/` and three test records of `.spaka/test-records/proposals/` (an approved stand, a correction, one waiting) fill it from the start.
- **Every page reads well when a load answers nothing**, as on a static export: the home lists the stands without their status.
- **Its tests** are in `tests/directory.test.ts`, played by `pnpm template:test` in the preview, on Node and on Cloudflare at fixed instants (`at`).

## When adapting

- **The entries are the maker's.** Never keep Hollis's invented stands.
  - Replace `data/stands/` with the maker's listings, or with three or four plainly of their trade if they have none yet, and say so in the line on what was invented. Each with its photo (below).
  - Replace `.spaka/test-records/proposals/` with the same three cases from their trade (one approved with `checked`, one correction with `corrects` naming one of the new entries, one with `status: pending`), then call reset_database.
  - Rename the datasource `stands` (folder, `pages/stands/`, `data.stands` in `parts/results.liquid`, `parts/finder.liquid`, `parts/propose-form.liquid` and the row block, and `data.list("stands")` in `server/lib/listing.ts` and `server/propose.ts`) only if the maker's entries are plainly something else (`shops`, `pantries`); otherwise keep it and change the words.
- **What an entry is.** The fields `what`, `how` and `pay` hold choices in `data/stands/_datasource.yaml` and `data/proposals/_datasource.yaml`, and the form's lists in `parts/propose-form.liquid` (`whats`, `hows`, `pays`). Set the three to the maker's trade: a thrift shop's `what` is clothes, books, furniture; its `how` is drop-off, shop, pick-up. The chips follow the values the entries use, the most used first: the first five of `what` sit in the bar, the rest and `how` under More, with nothing to change in `server/search.ts`.
  - "Takes SNAP/EBT" is a chip when some entry's `pay` holds SNAP or EBT (`snap` in `server/lib/listing.ts`). Outside the United States, rename or remove it: `parts/facets.liquid`, `server/search.ts` (`snap`) and the payment choices.
  - `town` is a choice of the towns the directory covers: set them in both datasources.
  - `price` is a line a row shows under its distance ("$6 a dozen"): leave it empty where there is none.
- **The directory.** In `data/directory/hollis.md`, renamed after it: the name, the line, the area, the keeper and their first name, the e-mail where proposals go, the time zone (as `Europe/Paris`) and the center (`latitude`, `longitude`), the town the distances are measured from. The keeper is a real person: ask their name, never invent it; until then write the directory's name.
  - The name is also in the pages' titles (`pages/index.liquid`: "farm stands, honor boxes and CSAs near you").
  - The footer's link "Write to Meg" (`data/navigation/contact.md`) takes the keeper's first name and e-mail.
- **Words of the trade** in the parts: "stand" and "stands" in `parts/count.liquid`, `parts/results.liquid`, `parts/finder.liquid`, `parts/stand-page.liquid`, `pages/add.liquid`, `pages/stand.liquid`, `fragments/proposed.liquid`, `server/propose.ts` (the e-mails) and the navigation records; "Honor box: open every day" in `parts/status.liquid`; the search's placeholder "Eggs, apples, a CSA…".
- **The clock and the distances.** Times read as a sign in the United States says them ("Open now until 5 pm", "Opens Wednesday at 7 am"), distances in miles. Elsewhere, write a 24-hour clock in `clock` of `server/lib/hours.ts` ("17:00"), kilometers in `milesBetween` of `server/lib/listing.ts` (its comment says how) and "km" in `parts/stand-row.liquid` and `parts/stand-page.liquid`, and the time zone in the directory.
- **Coordinates.** Each entry's `latitude` and `longitude` place it on the map, give its distance and give dawn and dusk; ask for addresses and look them up, never guess. An entry without them is in the list, not on the map.
- **A pin's label** is the first two words of the entry's name ("Witch Brook"), in `parts/stand-row.liquid`. For names that read badly cut short, give the pin the first thing it sells instead.
- **Photos: one for every entry.** Each row opens on a square photo. Give each of the maker's entries one: the maker's own, or one of their trade found with find_images and placed with use_image, credited (`media/<name>.json`), a different one for each, never Hollis's. The leaf in a muted square is for an entry a neighbor adds later without one, never the look of the whole list.

## Pages

### Home (`/`)

The filter bar (the search field, then the chips: Open now, This weekend, Takes SNAP/EBT, what is sold, More), then the list and the map side by side: the count with Clear all and "Nearest first", the stands as rows (a square photo, the name, the town, what and how, the status badge, the distance and a price line), and the map with a pin per stand. A row hovered marks its pin, a pin chosen marks its row and opens a small card. On a phone the list comes first and a Map button kept at the bottom opens the map full screen. An empty result says how many match without one chip, with a button to them.

#### Is there a map?

- **Beside the list, loaded once the page is shown** (as built). On a wide screen the map loads when the page is idle; on a phone, behind the Map button. Nothing to change; tell the maker the tiles come from OpenFreeMap with no guarantee.
- **No map.** For entries without a place (therapists, tutors) or a maker who doesn't want one:
  - Delete `scripts/map.js`, remove `maplibre-gl` from `package.json`, and the map's rules from `styles/site.css` (from "the map: MapLibre GL JS" to the end).
  - In `parts/finder.liquid`, remove the map's column (`data-map-panel`) and the Map button at the bottom, and let the list take the width (`lg:grid-cols-…` goes, the list's column gets `mx-auto w-full max-w-3xl`); in `parts/stand-row.liquid`, the two templates (`data-marker`, `data-pin`).
  - `latitude` and `longitude` stay in `data/directory/` and the entries: they give the distances, dawn and dusk.

#### Who adds entries?

- **Anyone proposes, the maker approves** (as built). Visitors send entries and corrections from `/add`; the maker reads them in the Content tab, under Proposals, and approves or rejects each. Nothing to change.
- **Only the maker.** For a directory one person keeps from what they know:
  - Delete `pages/add.liquid`, `pages/stand.liquid`, `parts/propose-form.liquid`, `fragments/proposed.liquid`, `server/propose.ts`, `data/proposals/`, `.spaka/test-records/proposals/`, `data/navigation/add.md` and `added.md`; remove `@get-spaka/email` from `package.json`, and the line "Know a stand that's missing?" from `parts/finder.liquid`.
  - In `server/lib/listing.ts`, `entriesAt` reads `stands` alone: remove the loop over proposals.
  - "Suggest a correction" in `parts/stand-page.liquid` becomes a link to write to the keeper: `mailto:` the directory's e-mail, its subject "A correction for" and the entry's name.
  - Remove the tests that propose or correct from `tests/directory.test.ts`.

#### What does an entry say about when it's open?

- **Days, hours and season, with today's status** (as built). Each row says whether it is open now; the Open now and This weekend chips find what is open then.
- **A line of text.** For listings that aren't places with hours (associations, therapists, tutors):
  - Replace `days`, `opens`, `closes`, `season_from`, `season_to` and `year_round` with one text field `hours` ("By appointment, weekdays") in both datasources and the form's second step.
  - Remove the When chips from `parts/facets.liquid`, `when` from `server/search.ts`, and `{% render 'status' … %}` from `parts/stand-row.liquid` and `parts/stand-page.liquid`; the pins all take the muted look. The page's "When it's open" panel shows `stand.hours`; `server/entry.ts` and `server/lib/hours.ts` go, the pages reading the record alone.
  - Remove the tests on the status from `tests/directory.test.ts`.

### A stand (`/stands`)

An entry's page, a sheet on the quiet ground: its photos as a strip, the status badge, the name, the town and how, what it sells as badges, its few words, how you buy, how to pay, its prices, the address with Directions, the phone and website; beside them its week as a small table with today in bold and its season month by month; then "Last checked in May" and Suggest a correction.

#### Photos?

- **One to three per entry** (as built): the first on its row, up to three on its page. Ask the maker for their own or take credited ones.
- **None.** For entries the maker has no pictures of:
  - Remove the `photos` field from `data/stands/_datasource.yaml`, the photo strip from `parts/stand-page.liquid`, and the image and its muted square from `parts/stand-row.liquid` (its grid loses its first column, `grid-cols-[minmax(0,1fr)_auto]`); the page's name goes to `text-[2rem]`.

When removed: delete `pages/stands/`. Every entry then opens at `/stand?id=<id>`, which reads stands too: in `server/lib/listing.ts`, `entryOf` gives that `href` to both kinds, and `parts/stand-row.liquid` and the map's fallback in `parts/finder.liquid` link to it rather than `/stands/<id>`.

### A proposed stand (`/stand`)

Without an id, the stands added by neighbors as rows in a card, "Added by neighbors", linked from the footer. With one (`/stand?id=<id>`), the same page as a stand's, for a proposal the maker approved, read through the `entry` load; without a photo until the maker moves it to the entries. An id it doesn't list (waiting, a correction, a typo) says that stand isn't listed.

When removed: as "Only the maker" under Home, with the footer's link `data/navigation/added.md`.

### Add a stand (`/add`)

A card with the form in two steps: the stand (its name, town and address, what it sells and how you buy), then when it's open and paying (its days, hours and season, how to pay, the phone and website, a few words, and the proposer's name and e-mail, never shown). Sent, it thanks them and says the keeper checks every listing before it shows. With `?corrects=<id>` it is a correction: the form filled with what the entry says, and "What changed?" first.

When removed: as "Only the maker" under Home.
