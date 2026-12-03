---
name: shim-design
description: The Shim template's design notes — read before changing its pages, sections, styles or server modules.
---

# Shim

An app for booking appointments with one person. Its direction is precise, calm and plain, like a measuring tool on a clean bench: steel blue on a cool white, square corners, no shadows, figures that line up. It has one strong move: a day drawn as a ruler. The hours open are the rule, marked off in quarters; a taken span is a pale steel band with no name; every time free to take is a taller tick; the time chosen is a plumb line rising to its label. The same measure runs through the site: the index draws each service's length as a dimension line, and the logo is a plumb line dropped from a rule.

## Type

- **Headings and labels** are Barlow Semi Condensed (`--font-heading`), semibold for titles, medium in spaced capitals for small labels (`.section-label`, `.step`, `.index-n`, `.day-name`, `.facts dt`, `.footer-label`).
- **Body text** is Barlow (`--font-body`), 17 px.
- **One large size a page**: `.page-line`, the page's one line ("Book a fitting with Ines.", a service's name, "Your full fit, Tuesday…"). Everything else stays small and even.
- **Figures are tabular** everywhere times, lengths and prices show (`.tabular`, `.index`, `.ruler`, `.facts`).
- **Times are written as in the US** ("9:30 am", "2:00 pm"; the scale over the rulers "8 am, 9, 10, 11, 12 pm, 1…") with the zone's name once per page ("Times are Mountain Time."). A day is "Tuesday, December 8".

## Colors and shapes

- **Cool white** (`bg-base-100`) is the surface; its alternate (`bg-base-200`) holds the week. Never a cream.
- **Steel blue** (`primary`) is for the free ticks under the pointer, the chosen time's plumb line, the step that lights up, links and the primary buttons. Never a large area.
- **Pale steel** (`secondary`) is a taken span on a ruler, the time kept free after a service in the index, and the chosen day's ground.
- **Deep steel** (`accent`) is the private link's panel and the cancel's confirmation: the two moments that matter after booking.
- **The footer** is `bg-neutral`, the ink.
- **Shapes:** 4 px corners (`rounded-box`, `rounded-field`), 1 px borders `border-base-300`, no shadows, no gradients.
- **Dark** (`:root[data-spaka-mode="dark"]` in `theme.css`, switched by the footer's button) keeps the same roles: steel blue becomes a lighter steel, taken spans a dark steel band. Check both after a change.

## The signature: the rulers

- **`parts/day-ruler.liquid`** draws one day (`[data-ruler]`): its label (`.day-label`: name, date, how many times free) and its ruler (`.ruler`, a grid of `--quarters` columns), in hours (`.hour`) of four quarters (`.q`).
  - `.q-free` is a label around a radio `input name="start"` whose value is the start (`2026-12-08T10:00`), with its time as `.q-time` (hidden until hovered, focused or chosen). `.q-hour` marks the first quarter of an hour (a longer tick).
  - `.q-taken` is held by an appointment or its time kept free; `.q-open` is open but too short for this service before the next taken span or the close; `.q-soon` is open but within the notice; `.q-closed` is outside the hours.
  - A day with no time to take says why on a dashed rule (`.day-note.day-shut`): closed, the time-off's note, too soon, not open yet, or full.
- **`parts/week.liquid`** holds the week's head (its label, the zone, "← Earlier" and "Later →"), the scale of hours along the top, the seven rulers and, below, who is coming. It is one form: step 1, the time; step 2, the fields. Step 2's number lights up once a time is chosen (CSS `:has`, no script).
- **On a phone** (below 48rem) a ruler stands up: a row per hour, its four quarters across, closed hours left out, each free quarter a tappable cell with its time written. Keep both layouts when changing the ruler.
- **Movement**: only hover and focus, 150 ms, under `prefers-reduced-motion: no-preference`. No script.

## Lists and data

- **`{% load free-times %}`** (server/free-times.ts) gives `free-times.services[<id>].next` (`label`, `long`, `value`) for the index. **`{% load free-times service: record.id, week: params.week %}`** gives that service's `week` (`label`, `prev`, `next`, `today`), `scale` (`quarters`, `hours`), `days` (each with `date`, `label`, `long`, `kind`, `note`, `free`, `hours[].quarters[]`), `free` and `next`. Add `token: params.t` on the private link's page.
- **`{% load appointment token: params.t %}`** gives the private link's appointment: `state` (open, locked, past, canceled, unknown), `service`, `when`, `on`, `cutoff`, `studio`, `address`, `bring`, `calendar`, `token`.
- **Every place that shows a load shows something without it**: the index without next times, a service's page with the phone in place of the week.
- **The times' truth is the `holds` table** (one row a quarter held). Never count `appointments` records for free times: test records are not in SQL, and a record's `start` can be edited without moving its holds.
- **Values a visitor sent are escaped** in fragments (`| escape`): Liquid does not escape by itself.

## Rules for the site's whole life

- One large line a page. Sections are white or the alternate, and only the week sits on the alternate.
- A new list of times is drawn on the rulers, never as a calendar grid or a row of pill buttons.
- Every time shown is in the studio's zone and says so once.
- Write in the person's voice, plainly: "Book a fitting with Ines.", "See you Tuesday, Priya." Never "Seamless booking" or "Your journey".
- The e-mails, the answers and the pages say the same things in the same words: when, where, how long, what to bring, until when it can be moved.
