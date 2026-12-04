---
name: dowel-design
description: The Dowel template's design notes — read before changing its pages, parts, styles or server modules.
---

# Dowel

Registrations for an event with a waiting list, written with Basecoat: an event page, as a product would draw it, not a website. Warm and practical, a neighbor's invitation. It is still: Basecoat's own transitions only, no script of its own. Its signature is the people registered stacked as initials beside the places left: "Dana, Lena and 21 others", then "1 place left".

## The shell

- On every page, on the quiet ground (`bg-muted`): the app bar (`parts/header.liquid`: the mark, the event and its host, the light/dark menu) and one muted line under the page (`parts/footer.liquid`). No navigation, no "How it works", no biography: the organizer is an avatar of initials and one line.
- The first screen is the panel (`parts/panel.liquid`): two columns from `md`, the cover on the left (17 to 20 rem), the session on the right; one column on a phone, the cover a short band, the facts, then a bar kept at the bottom (`sticky bottom-0`, safe-area inset) until the form is reached.
- The next sessions sit under the panel, full width, as rows in one card.

## Type

- **Instrument Sans**, both roles, self-hosted in `fonts/` and declared in `styles/site.css` (weights 400 to 700).
- The cover's date: 700, `text-[2.5rem] leading-none tracking-tight`, the screen's one large figure. The session's title: `text-2xl font-semibold tracking-tight`. Facts and rows' titles: `text-sm font-semibold`. Text and the form: `text-sm`. Meta: `text-xs` or `text-[0.8125rem]`, muted.
- Counts, dates and the code are `tabular-nums`; the code is `text-2xl font-semibold tracking-wider` in its field (`parts/code.liquid`).
- **Words.** Short and plain, the way a librarian would put it on a sign: "Show this code at the door, or just say your name." Contractions. No "Only 2 left!", no timer, no hurry: a free library morning. Buttons and labels are `whitespace-nowrap` and hold a third more text.

## Colors and shapes

- **Light & dark**, both in `theme.css`; the visitor's device chooses until they pick in the app bar's menu.
- **Tomato** (`primary`) is the cover, the main button, the chosen kind's focus, the calendar tiles' month and the meter. Few places besides: never a second tomato block.
- **Warm neutrals** tinted toward it: the panels (`bg-card`, `bg-background`), the ground (`bg-muted`), hairlines (`border-border`), muted text (`text-muted-foreground`).
- **States** are the computed status colors, as a dot in an outline badge (`parts/kind-state.liquid`) and the meter's color: open `bg-success`, last place `bg-warning`, full `bg-error`. The text beside the dot stays the text color.
- **Shapes:** `--theme-radius` 0.625 rem; borders of 1 px; one soft shadow, on the panel's card (`shadow-sm`). The cover is `rounded-xl`.
- Every color is a Basecoat name (`bg-primary`, `text-muted-foreground`, `bg-success`…), never a value.

## The signature: the stack

- `{% render 'stack', kind: kind, session: session %}` draws a kind's `stack` (from `server/lib/people.ts`): up to three initials in an `.avatar-group` (`-space-x-1.5`), a `+21` count, the label ("Dana, Lena and 21 others"), "23 of 24 taken", the state's badge and a thin `.progress`. `meter: false` leaves the meter out.
- Only first names and initials ever reach a page: never a surname or an e-mail. The faces are the records registered (or came); the rest of the places taken are "others".
- In the answer to a registration, the visitor comes first, their initials on the accent: "You, Dana and 22 others".
- Its count is said in words for screen readers ("23 of 24 places taken, 2 waiting."). Keep it with every stack.

## Components

- **The kinds** are a segmented control of links (`.button-group`, the chosen one `data-variant="secondary"` with `aria-pressed="true"` and `border-border`, the others `outline`), each `?kind=<id>` and swapped by htmx (`hx-select="#register"`). From `sm` it is horizontal with a state dot; on a phone, vertical with "1 left" or "Full". A session with one kind has none.
- **The form** is a `.card` with `.field`s; a full kind adds an `.alert` and its button says "Join the waiting list".
- **Badges** for states are `.badge data-variant="outline"` with a dot (`size-1.5 rounded-full bg-success`).
- **Calendar tiles** (`parts/date-tile.liquid`) carry dates in the facts and the rows.
- **The private link** (`parts/private-link.liquid`) is a read-only input with a Copy button in a `.button-group`, then "Add to my calendar".
- **Cancel** opens a `.dialog` that asks again; a canceled place, an unknown link and a cancellation's answer are `.empty` states in the card's place.

## Lists and data

- `{% load places %}` (server/places.ts): `places.next`, `places.later`, `places.past`. `{% load places session: record.id %}`: `places.session`. A session has `id`, `url`, `title`, `theme`, `weekday`, `wkd`, `month`, `mon`, `day`, `date_label` ("Saturday, December 12"), `short_label` ("Sat, Dec 12"), `hours` ("10 am to 1 pm"), `starts_label`, `ends_label`, `closes_label` ("6 pm on Friday"), `today`, `tomorrow`, `open`, `frozen`, `started`, `past`, `closed`, `left`, `waiting`, `full` and `kinds`. A kind has `id`, `label`, `question`, `example`, `note`, `total`, `taken`, `left`, `waiting`, `full`, `last`, `state`, `stack` and, after the session, `came`.
- `{% load registration token: params.t %}` (server/registration.ts): `found`, `status` (registered, waiting, canceled, came), `name`, `first_name`, `code`, `answer`, `rank`, `rank_label` ("2nd"), `kind`, `session`, `can_cancel`, `calendar`.
- The answer of `register` (`fragments/registered.liquid`): `status`, `first_name`, `code`, `link`, `calendar`, `session`, `kind` (with its counts and `stack` after this registration), `rank_label`. Of `cancel` (`fragments/canceled.liquid`): `was` (registered or waiting), `moved_up`, `frozen`, `session`, `kind`.
- Every page reads well with no load: the parts take a record of Sessions or Kinds in place of a load's session or kind (every place free, no stack).

## Server modules

- A place is taken in one statement (`server/lib/line.ts`): `UPDATE places SET taken = taken + 1 … AND taken < total AND NOT EXISTS (SELECT 1 FROM waitlist …)`, so two people can't both get the last place and nobody jumps the line.
- A canceled place passes to the first person waiting in the same step (`passOn`), so the count never drops in between; after the event's `list_closes` the day before (`frozen`), it goes back to the free places instead.
- E-mails go through `@get-spaka/email` (`server/lib/mail.ts`) and never stop an action: kept in the preview, sent once the plugin is set up.
- The time is the event's (`timezone` of `data/event/`), whatever the server's.
- Tests are in `tests/`: `pnpm template:test apps/desktop/templates/dowel` plays them in the preview, the Node export and the Cloudflare export.
