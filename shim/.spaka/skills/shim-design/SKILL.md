---
name: shim-design
description: The Shim template's design notes — read before changing its pages, panel, styles or server modules.
---

# Shim

An app for booking appointments with one person, written with Basecoat (read the app-design skill first). Its direction is precise and calm, a tool a fitter would use herself: one booking panel on a quiet ground, cobalt on cool neutrals, figures that line up. Its signature is the ruler of the day, kept small at the head of the times: a bar from opening to closing, the taken spans hatched, lunch a gap, and the chosen time marked by a plumb line in cobalt.

## Type

- **Geist** for everything (`--theme-font-body` and `--theme-font-heading`), self-hosted in `fonts/` and declared in `styles/site.css`.
- **One title a screen**: 24 px, semibold, `text-2xl font-semibold tracking-tight` ("Book a fitting", "Your details", "See you Tuesday, Priya.").
- **Columns' heads, the services' names, the month**: 15 px semibold (`text-[15px] font-semibold`).
- **Text and the form**: 14 px (`text-sm`), 400 and 500. **Meta** (lengths, the zone, the policy line, the legend): 12 px, `text-xs text-muted-foreground`.
- **Figures are tabular** (`tabular-nums`) wherever times, prices, lengths and days line up.
- **Times are written as in the US** ("9:30 am"; the ruler's hours "9 am, 12 pm, 3, 6 pm"), the zone's name once, as the app bar's badge. A day is "Wednesday, December 9", or "Wed, Dec 9" as a column's head.

## Colors and shapes

- Six colors of the theme (`theme.css`, light and dark), seen through Basecoat's names: `bg-card` (the panel, the app bar), `bg-muted` (the ground behind the panel, free days' quiet buttons), `border-border` (hairlines), `text-foreground` and `text-muted-foreground`, and `primary`.
- **Cobalt** (`primary`) is for the chosen service (`border-primary bg-primary/5 ring-1 ring-primary`), the free days (`bg-primary/10 text-primary`) and the chosen day (`bg-primary text-primary-foreground`), the free times' figures, "Next", "Continue", "Book this time", the focus ring and the plumb line. Never a large area.
- **Ink** (`bg-foreground text-background`) is the chosen time, beside the cobalt "Next".
- **States** are badges in the theme's status colors, apart from cobalt: free in `bg-success/15 text-success` ("7 free", "Booked", "Moved"), a time taken meanwhile an `alert` with `data-variant="destructive"`, canceled a `secondary` badge.
- **Shapes**: `--theme-radius: 0.5rem`; 1 px borders, always written `border-border` (`border-b border-border`); one soft shadow, on the panel (`shadow-sm`).
- **Dark** (`:root[data-spaka-mode="dark"]`, chosen in the app bar's menu) keeps the same roles. Check both after a change.

## The shell

- **The app bar** (`parts/header.liquid`): the mark and the name, the street, the zone's badge, the light/dark menu (`dropdown-menu`, items with `data-spaka-mode-set`). No navigation of pages.
- **The ground**: every page's `body` is `bg-muted`, its `main` holds the tool on the first screen, at most `max-w-6xl`. No hero, no showcase, no biography: the person is an avatar and one line.
- **The footer** (`parts/footer.liquid`): one muted line, the address and its links.

## The booking panel

- **`parts/booking-panel.liquid`**, `#panel`: a `card` in three columns from `lg` (`lg:grid-cols-[17rem_minmax(0,1fr)_19rem]`), one column below. The services are `item`s (`data-variant="outline"`, `data-size="sm"`) on a desktop, rounded `btn` chips on a phone; the chosen one carries `aria-current="true"`.
- **Every choice is a link** (`?service=&day=&start=`): the page works with no script, and htmx swaps the panel in place (`hx-get`, `hx-select="#panel"`, `hx-target="#panel"`, `hx-swap="outerHTML"`, `hx-push-url="true"`, written once as `hx` and passed to the parts). No `scripts/` folder; inline `onclick` only to open and close a `dialog` or `sheet` and to copy the private link.
- **`parts/month.liquid`**: the calendar, Monday first (`grid-cols-7`), each day a link with `data-date`, `data-day` (free, full, soon, off, closed, later) and `data-free`; today dotted (`after:` a 4 px dot), days off struck (`line-through`), past days faded and not links. On a phone, a strip of the month's days (`overflow-x-auto [scrollbar-width:none]`).
- **`parts/day-times.liquid`**: the day's head and its free count, the ruler, then the free times as a grid of `btn`s (`grid-cols-3`), each `li` with `data-start`. The chosen time spans the row, beside "Next". A day or a month with nothing free is an `empty` (`data-nothing`) that says why and leads to the next free time.
- **On a phone**: the action is a bar kept at the bottom (`sticky bottom-0`, `pb-[calc(0.75rem+env(safe-area-inset-bottom))]`) that says what will be booked ("Sat 5 · 8:45 am", "Full fit · $300") and opens the details in a `sheet` (`data-side="bottom"`).
- **The details** (`parts/booking-details.liquid`): the summary column beside the `field`s, "Book this time" `data-size="lg"`. The answer (`fragments/booked.liquid`) takes the form's place, in the same two columns.

## The signature: the ruler of the day

- **`parts/day-ruler.liquid`** draws a day from `server/lib/week.ts`'s `drawDay`: `day.ruler.spans` (each `kind` taken, gap or soon, with `left` and `width` in percent), `day.ruler.marks` (the hours under it, `align` start, center or end) and the plumb line at `pick.at`. It is `aria-hidden`: the times below it are the controls.
- **Its styles are the only drawing of the template's own**: `.ruler`, `.ruler-track` (the bar, `bg` muted), `[data-kind="taken"]` (hatched), `[data-kind="gap"]` (the card's color between two hairlines), `[data-kind="soon"]` (pale), `.ruler-plumb` (2 px of cobalt with a small diamond bob), `.ruler-hours`. Their colors are Basecoat's variables (`var(--primary)`, `var(--border)`), never a value.
- **Keep it small**: one ruler a day, at the head of its times, never a week of rulers or a ruler as a control.
- **Movement**: still. Basecoat's own transitions (hover, focus, a sheet opening) and nothing else.

## Lists and data

- **`{% load free-times service: …, day: params.day, month: params.month, start: params.start %}`** (server/free-times.ts) gives `service` (`id`, `name`, `summary`, `length`, `price`), `month` (`id`, `label`, `name`, `prev`, `next`, `cells`, `free`, `notes`), `day` (`date`, `short`, `long`, `weekday`, `kind`, `note`, `free`, `times[]` with `time`, `value`, `at`, and `ruler`), `pick` (`value`, `time`, `until`, `day`, `long`, `label`, `at`) and `next`. Add `token: params.t` on the private link's page.
- **`{% load appointment token: params.t %}`** gives the private link's appointment: `state` (open, locked, past, canceled, unknown), `service`, `when`, `on`, `cutoff`, `studio`, `address`, `bring`, `calendar`, `token`.
- **Every place that shows a load shows something without it**: the services, and the phone in place of the times.
- **The times' truth is the `holds` table** (one row a quarter held). Never count `appointments` records for free times: test records are not in SQL, and a record's `start` can be edited without moving its holds.
- **Values a visitor sent are escaped** in fragments (`| escape`): Liquid doesn't escape by itself.

## Rules for the app's whole life

- The tool is on the first screen; nothing to scroll past before it. Other information is one muted line under the panel.
- One accent, cobalt, in few places; states are badges in the status colors.
- Labels and buttons hold a third more text on one line (`whitespace-nowrap`).
- Every time shown is in the studio's zone and says so once.
- Write in the person's voice, plainly: "Book a fitting", "See you Tuesday, Priya.", "Nothing free on Thursday." Never "Seamless booking" or "Your journey".
- The e-mails, the answers and the pages say the same things in the same words: when, where, how long, what to bring, until when it can be moved.
