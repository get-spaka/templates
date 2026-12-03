---
name: dowel-design
description: The Dowel template's design notes — read before changing its pages, parts, styles or server modules.
---

# Dowel

Registrations for an event with a waiting list. Its direction is sturdy, practical and neighborly: a workbench in a library's back room, labels on everything. It is still: no script, hover and focus only. Its signature is the places drawn as rows of folding chairs, one filling at each registration, the last free one marked in red.

## Type

- **Zilla Slab** (`--font-heading`), 600 and 700: page titles and section titles (`h1` to `h4`, `.slab`), session titles, and the dates in large figures (`.figures`, 700, tight). The next session's date is `text-5xl md:text-6xl`. The code on its tag is Zilla Slab 700 at 2 rem, spaced.
- **Asap** (`--font-body`), a variable font with a width axis: text at 1.0625 rem, relaxed. `.label` is Asap 600 narrowed to 87.5 % at 0.875 rem with tabular figures: every count beside the chairs ("19 of 24 taken"), every field's label, the facts' terms.
- **`.tape`** is a strip from a label maker: small capitals, spaced, on the neutral color (`.tape-inverse` on the dark footer). It names what needs a name: "Next session", "How it works", "Registered", "Waiting list". One per section at most.
- **Words.** Short and plain, the way a librarian would put it on a sign: "Show this code at the door, or just say your name." Contractions. No "Only 2 left!", no hurry: a free library morning.

## Colors and shapes

- **Light & dark**, both in `theme.css` (`:root` and `:root[data-spaka-mode="dark"]`); the visitor's device chooses until they press the footer's switch.
- **The page** (`bg-base-100`) is a pale tint of machine green; `bg-base-200` is the pegboard and the form's panel.
- **Machine green** (`primary`) is the gray-green of old lathes: taken chairs, buttons, links, the step numbers.
- **Pale green** (`secondary`): the code's tag and the waiting list's band.
- **Tag red** (`accent`) is a mark only: the last free chair, "Last place", "1 place free: come by.", the confirm button of a cancellation. Never a large area.
- **The footer** is `bg-neutral`, a dark green-gray.
- **Shapes:** 0.375 rem corners, borders of 1 px (`border-base-300`), no shadows (`--depth: 0`). No colors written in the styles: every color is a theme variable.

## The signature: the chairs

- `{% render 'chairs', total: …, taken: …, waiting: …, mine: …, size: "sm" %}` draws a kind's places as small folding chairs in inline SVG, in rows of eight with an aisle after the fourth, like a room's rows (`[data-chairs]` in `styles/site.css`).
- Taken: filled green. Free: outlined in the text color. The last free one: filled red. Full: every chair filled, and a small stool behind the row for each person waiting (sixteen at most).
- `mine` rings one chair: the answer to a registration marks the chair just taken, with "ringed: yours".
- `size: "sm"` is one line of tiny chairs, in the list of sessions.
- The drawing is `aria-hidden`; the part says the count in words for screen readers ("19 of 24 places taken, 2 waiting").
- `parts/kind-status.liquid` says where a kind stands beside its chairs. Keep it beside every row of chairs.

## Other parts

- **The pegboard** (`.pegboard`): the next session's background, a hole every 1.5 rem. Only there.
- **The code on its tag** (`parts/code-tag.liquid`, `.code-tag`): pale green, corners cut, a punched hole with its ring. Only for a registration's code.
- **The kind cards** (`.kind-option`) are radio buttons in the form; the chosen kind's question, note and button show by CSS alone (`[data-register]` with `[data-for-kind="N"]`, up to six kinds). A seventh kind needs its line in `styles/site.css`.
- **Asked again in its row** (`details.confirm`): a cancellation opens its confirmation where the button was; "Keep it" reloads the page.
- **Session rows** (`.session-row`): the date on a small card, the title turning green on hover.

## Lists and data

- `{% load places %}` (server/places.ts): `places.next`, `places.later`, `places.past`. `{% load places session: record.id %}`: `places.session`. A session has `id`, `url`, `title`, `theme`, `weekday`, `month`, `mon`, `day`, `date_label` ("Saturday, December 12"), `short_label`, `hours` ("10 am to 1 pm"), `starts_label`, `ends_label`, `closes_label` ("6 pm on Friday"), `today`, `tomorrow`, `open`, `frozen`, `started`, `past`, `closed`, `left`, `waiting`, `full` and `kinds`. A kind has `id`, `label`, `question`, `example`, `note`, `total`, `taken`, `left`, `waiting`, `full`, `last`, `state` and, after the session, `came`.
- `{% load registration token: params.t %}` (server/registration.ts): `found`, `status` (registered, waiting, canceled, came), `name`, `first_name`, `code`, `answer`, `rank`, `rank_label` ("2nd"), `kind`, `session`, `can_cancel`, `calendar`.
- The answer of `register` (`fragments/registered.liquid`): `status`, `first_name`, `code`, `link`, `calendar`, `session`, `kind` (with its counts after this registration), `mine`, `rank_label`. Of `cancel` (`fragments/canceled.liquid`): `was` (registered or waiting), `moved_up`, `frozen`, `session`, `kind`.
- Every page reads well with no load: the parts take a record of Sessions or Kinds in place of a load's session or kind (every chair free).

## Server modules

- A place is taken in one statement (`server/lib/line.ts`): `UPDATE places SET taken = taken + 1 … AND taken < total AND NOT EXISTS (SELECT 1 FROM waitlist …)`, so two people can't both get the last place and nobody jumps the line.
- A canceled place passes to the first person waiting in the same step (`passOn`), so the count never drops in between; after the event's `list_closes` the day before (`frozen`), it goes back to the free places instead.
- E-mails go through `@get-spaka/email` (`server/lib/mail.ts`) and never stop an action: kept in the preview, sent once the plugin is set up.
- The time is the event's (`timezone` of `data/event/`), whatever the server's.
- Tests are in `tests/`: `pnpm template:test apps/desktop/templates/dowel` plays them in the preview, the Node export and the Cloudflare export.
