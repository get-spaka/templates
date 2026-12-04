---
name: bunting-design
description: The Bunting template's design notes — read before changing its pages, parts, styles or server modules.
---

# Bunting

A sign-up sheet for a neighborhood event, written with Basecoat: an event page, as a product would draw it, with the sheet where the guest list would be. Clear and warm, a neighbor's sheet made by a tool. It is still: Basecoat's own transitions only, no script of its own. Its signature is the tally of pennants beside the event, one per row of the sheet, flag orange once its row is full.

## The shell

- On every page, on the quiet ground (`bg-muted`): the app bar (`parts/header.liquid`: the mark, the party's name, its short name and date on a phone, the organizer, My spots and the light/dark menu) and one muted line under the page (`parts/footer.liquid`: what the e-mail is for). No navigation, no "How it works", no footer of links.
- The first screen is two columns from `md` (`pages/index.liquid`): the event's column on the left, 15 to 17.5 rem (`parts/event.liquid`: the date tile, the one title, when and where, the tally, the organizer's note), the sheet's panel on the right (`parts/sheet.liquid`). On a phone, one column: the title, the date and place in one line, the tally, the sheet, then the note (`parts/note.liquid`).
- The private link's page (`pages/mine.liquid`) keeps the event's column and puts the person's spots in the panel's place.
- The festivity is the orange of the pennants, the date tile's band and the main button, nothing else: no garland across the top, no hand-lettered headings, no photo.

## Type

- **Figtree**, both roles, self-hosted in `fonts/` (Latin and Latin Extended) and declared in `styles/site.css` (weights 400 to 700).
- The party's title: 700, `text-2xl md:text-[1.75rem] tracking-tight leading-tight`, the screen's one title. The groups' heads: 600, `text-xs uppercase tracking-wide`, muted, with "N still needed" beside them. The rows' labels and the tally's count: 600, `text-[0.9375rem]`. Text and fields: `text-sm`. Meta (times, first names, the privacy line): `text-xs` or `text-[0.8125rem]`, muted.
- Counts ("1/2", "22 of 37"), times and the date tile's day are `tabular-nums`.
- **Words.** Short and neighborly, the way Theo would write them on a sheet taped to a door: "Take it", "Sign me up", "You're in, Sam.", "Plans change." Contractions. No hurry, no "Only 1 left!". Buttons and labels are `whitespace-nowrap` and hold a third more text.

## Colors and shapes

- **Light & dark**, both in `theme.css`; the visitor's device chooses until they pick in the app bar's menu. Dark is a summer evening on the street.
- **Flag orange** (`primary`) is the full pennants, a partial meter, Sign me up, the focus ring, the date tile's band and the open row's tint (`bg-primary/10`). In light it is never text: orange carries dark text (`text-primary-foreground`), and "2 spots left" is written in the text color beside an orange dot.
- **Warm neutrals** tinted toward it: the panel (`bg-card`, `bg-background`), the ground and the tally's box (`bg-muted`), hairlines (`border-border`), muted text (`text-muted-foreground`).
- **States** are the computed status colors, as a dot in an outline badge: full in `bg-success` (with the meter and the count in success), "1 spot open again" in `bg-warning`, closed in muted. The text beside the dot stays the text color.
- **Shapes:** `--theme-radius` 0.5 rem; borders of 1 px; one soft shadow, on the panel (`shadow-sm`); the date tile and the tally's box `rounded-xl`.
- Every color is a Basecoat name (`bg-primary`, `text-muted-foreground`, `bg-success`…), never a value.

## The signature: the tally

- `{% render 'tally', tally: sheet.tally %}` (`parts/tally.liquid`, `#tally`) draws "22 of 37 spots taken" over one small pennant per row, in the sheet's order: an SVG triangle, `fill-primary` once full, outlined (`fill-background stroke-muted-foreground/45`) while open, then "One flag per row · it fills when the row is full".
- The drawing is `aria-hidden`; its words are the count and a line for screen readers ("4 of 11 rows full."). Keep both with every tally.
- A take's answer swaps it whole (`<hx-partial hx-target="#tally">` in `fragments/taken.liquid`): a pennant turns with no animation. Keep it small and inside the event's column: never a garland across the page.

## Components

- **The segments** All, Still open, Mine are links (`?show=open`, `?show=mine`) drawn as a segmented control (a muted track, the chosen one raised: `bg-background shadow-sm ring-1 ring-border`, `aria-current="page"`), swapped by htmx (`hx-select="#sheet"`, `hx-push-url`). Mine needs the private link's `t`; without it, it says where the link is.
- **A row** (`parts/row.liquid`, `#row-<id>`): the label and its time, the people (`parts/people.liquid`: up to three initials on `bg-primary/20`, "Lena, Omar & 2 more"), a thin `.progress` with "1/2" (from `sm`; the count alone on a phone), and Take it (`.btn data-variant="outline" data-size="sm"`), a "Full" badge, or "You're in" on the private link's rows.
- **Take it** is a link (`?take=<id>`) that swaps the sheet with that row opened: tinted, "2 spots left · you're taking one", then its fields (`parts/take-form.liquid`: first name, e-mail "only Theo sees it", and a note for a thing to bring) and Sign me up; Cancel closes it (`?take=none`). With no `take`, the first row no one has taken is open.
- **The answer** replaces the row: its count up, the visitor's initial first on the accent, "You're in, Sam.", and the first time an e-mail signs up the private link with a Copy button (`parts/private-link.liquid`). A row filled meanwhile answers full with an `.alert`: "Someone took the last spot a moment ago."
- **Stepping out** is asked again in the row on `/mine` (`?out=<sign-up id>`, `parts/spot.liquid`), then posted; its answer (`fragments/stepped-out.liquid`) says "You stepped out."
- Empty states (`parts/sheet-empty.liquid`, the unknown link on `/mine`) are `.empty` in the panel's place.

## Lists and data

- `{% load sheet show: params.show, t: params.t, take: params.take %}` (server/sheet.ts): `sheet.party` (the record's fields and `weekday`, `wkd`, `month`, `mon`, `day`, `hours` "2 – 6 pm", `when` "Saturday, May 22 · 2 – 6 pm", `short_date`, `where`, `open`, `started`, `past`), `sheet.groups` (each `id`, `label`, `needed`, `rows`), `sheet.tally` (`taken`, `total`, `rows`, `full_rows`, `flags`), `sheet.show`, `sheet.open` (the row opened), `sheet.token`, `sheet.you`, `sheet.all_full`. A row has the record's fields (`label`, `group`, `time`, `cap`, `asks_note`, `example`) and `taken`, `left`, `full`, `reopened`, `state` (open, full, closed), `title`, `yours` and `people` (`faces`, `label`, `count`).
- `{% load mine token: params.t %}` (server/mine.ts): `found`, `token`, `first_name`, `spots` (each `signup`, `note`, `row`), `can_step_out`, `party`.
- The answer of `take` (`fragments/taken.liquid`): `got`, `first_name`, `row`, `group`, `first`, `tally`, `link` (only the first time), `mailed`. Of `step-out` (`fragments/stepped-out.liquid`): `signup`, `row`, `token`.
- Every page reads well with no load: the sheet then shows the rows from `data.needs`, grouped by `data.groups`, every spot free.

## Server modules

- A spot is taken in one statement (`server/take.ts`): `UPDATE takes SET taken = taken + 1 … WHERE need = ? AND taken < cap`, so two neighbors never both get the last spot. Stepping out gives it back and counts it in `reopened`, which a take counts down.
- One private link per e-mail (`server/lib/links.ts`), made the first time it signs up; a second row from the same e-mail shares it.
- Only first names and their initials leave the server: never an e-mail or a surname (`peopleOf` in `server/lib/sheet.ts`).
- E-mails go through `@get-spaka/email` (`server/lib/mail.ts`) and never stop an action: kept in the preview, sent once the plugin is set up.
- The time is the party's (`timezone` of `data/party/`), whatever the server's. The reminder (`server/remind.ts`) runs each hour and sends from 18:00 the day before, once per e-mail.
- Tests are in `tests/`: `pnpm template:test apps/desktop/templates/bunting` plays them in the preview, the Node export and the Cloudflare export.
