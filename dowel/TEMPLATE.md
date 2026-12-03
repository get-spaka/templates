# Dowel

Dowel is an app: registrations for an event, with a waiting list. A visitor picks a session, sees what's left of each kind of place drawn as rows of folding chairs, registers in a short form and gets a code and a private link. When a kind is full, the same form puts them on its waiting list with their rank; when someone cancels, the first person waiting moves up by themself and is told. It was written for Fix-it Saturday, the repair café of the Elm Street Library in Kalamazoo, Michigan, with two kinds of place, 24 people bringing something and 8 volunteer fixers. It suits any free or pay-at-the-door event that repeats and has limited places: a workshop, a free talk, a trial class, a club's outing, an open house, a tasting, a library program. Keep the chairs, the code on its tag, the private link and the waiting list that moves by itself. Rewrite the event, the sessions, the kinds of place, their questions and the confirmation's words.

**It needs a server.** Registrations, the waiting list, the private link and the reminder run as server modules, so the site is published on Spaka's hosting, a Node server or Cloudflare. A static export shows the sessions but cannot take a registration. Tell the maker before building.

**It works with no secret.** The e-mails (the code and the private link, the move up from the waiting list, the reminder the day before, the notice to the organizer) go once the maker sets up the e-mail plugin with Resend or Postmark. Until then the answer on the page shows the code and the private link, and in the preview every e-mail is kept and shown in the Content tab, never sent.

## How it is made

- **Header and footer, on every page.**
  - The header (`parts/header.liquid`) holds the wordmark (`parts/logo.liquid`: a folding chair in a green square, the event's name and "at the Elm Street Library") and the `navigation` links (the first alone on a phone).
  - The footer (`parts/footer.liquid`, `#contact`) holds the photo of a tool wall, where (room, address, bus), who (the organizer), the e-mail and phone, what to leave at home (`leave_at_home` of `data/event/`), the image credits and the light/dark switch (`parts/mode-switch.liquid`).
- **Authored datasources.**
  - `event`, one record: the name, host, room, address, directions, organizer and their role, the e-mail where notices go, phone, `code_prefix` (`FIX`), `timezone` (`America/Detroit`), `list_closes` (`18:00`, when the waiting list stops moving the day before) and `leave_at_home`. Its body is the short "how it works" text.
  - `kinds`: each kind of place with its `label`, its `places` per session, the `question` the form asks, an `example` answer (the field's placeholder) and a `note`.
  - `sessions`: `title` ("December 12"), `date`, `starts`, `ends`, `theme`, `kinds` (the kinds this session has; empty means all), `closed` (the organizer stops registrations) and the program as its body. Each has a page, `/sessions/<id>`.
  - `navigation`.
- **Collected datasource `registrations`.** Name, e-mail, kind, session (the session's id, given by the action) and the visitor's answer. Two maker's fields: `status` (registered, waiting, canceled, came) and `code`. The organizer reads them in the Content tab and sets came at the door.
- **The site's own tables** (`server/migrations/`): `places` (each session's kind with its total and taken), `waitlist` (who waits, in order), `links` (the private links' tokens) and `reminded`.
- **The server modules (`server/`).**
  - `places.ts`, a `load`: `{% load places %}` gives `places.next`, `places.later` and `places.past`; `{% load places session: record.id %}` gives `places.session`. Each kind has `total`, `taken`, `left`, `waiting`, `full`, `last` and `state`; a session says `open`, `frozen` (past the day before's hour), `started`, `past` and `closed`, with its date's parts and labels.
  - `register.ts`, an `action` (the session page's form): takes a place in one SQL statement that never passes the total nor goes ahead of anyone waiting, or joins the waiting list; adds the record with its status and code; draws the private link; sends the e-mails. Its answer is `fragments/registered.liquid`.
  - `registration.ts`, a `load` for `/registration?t=<token>`.
  - `cancel.ts`, an `action` (the private link's page): frees the place, which passes straight to the first person waiting of that kind until the day before's hour, or leaves the waiting list. Its answer is `fragments/canceled.liquid`.
  - `calendar.ts`, a `route`: `/_server/calendar/<token>.ics`, the session in a calendar file.
  - `remind.ts`, a `task` each hour: before the day before's hour it moves people up where the organizer added places; after it, it reminds each registered person once.
  - `server/lib/` holds what they share: the sessions' state, the waiting list, the links, the e-mails, the event's clock.
- **The chairs** (`parts/chairs.liquid`) draw a kind's places from its total and taken: rows of eight with an aisle, taken chairs filled green, the last free one red, stools behind for the people waiting.
- **Every page reads well when a load answers nothing** (a static export, a check): the home and the blocks then show the sessions from their records, every place free.

## When adapting

- **The examples are the maker's.** The seeds (`server/seeds/0001-places.sql`: the places taken, the waiting list, the links) and the test records (`.spaka/test-records/registrations/`) are Fix-it Saturday's. Replace them with the maker's sessions and kinds and people of their trade, keeping one full kind with two people waiting and one kind a place from full, so the pictures still show the waiting list and the last chair; then call reset_database.
- **The event** is `data/event/`, renamed after it: its name, host, room, address, directions, organizer, e-mail, phone. Ask for the e-mail where notices go and the address; never invent a real place. Set `timezone` to where the event happens. `code_prefix` is three or four letters from the event's name.
- **The kinds of place** are `data/kinds/`, with `order` in `_datasource.yaml`. Each has its number of places, its question and an example answer in the visitor's words. A kind's places can change later: the totals follow the records for sessions to come.
- **The sessions** are `data/sessions/`, named after their date (`december-12`), with `order` in `_datasource.yaml` (the first is the one photographed). Ask for the real dates; until then keep these and say so. Past sessions stay: their page shows who came.
- **The name** (Fix-it Saturday, the Elm Street Library) is in `data/event/`, `parts/logo.liquid`, the titles and descriptions of `pages/`, and the e-mail's domain.
- **The words of a repair café** ("bringing something", "fixers", "what to leave at home", "the coffee is on the library") are in `data/kinds/`, `data/sessions/`, `parts/how-it-works.liquid`, `parts/session-facts.liquid` (Cost) and `parts/footer.liquid` (Who, Please leave at home). Rewrite them for the maker's event.
- **The waiting list's hour** is `list_closes` of `data/event/`, the day before: after it, a freed place stays open for whoever walks in. An event with no walk-ins can set it close to the start (`09:00` for a 10:00 start).
- **The e-mails** are written in `server/lib/mail.ts`, in the event's voice. They go once the maker sets up the e-mail plugin with Resend or Postmark (its page in the app); suggest it when the maker asks how people learn they moved up.
- **Canceling by hand.** A registration the organizer sets to canceled in the Content tab does not free its place: the organizer's notice e-mail carries the person's private link, from which a cancellation frees it and moves the waiting list. Tell the maker so.

## Pages

### Home (`/`)

The next session as facts on a pegboard: its date in large slab figures, the hours, the room and the address, the way there, and beside them each kind of place as rows of chairs with "Register" (or "Join the waiting list") under each. Then the sessions after it as rows (the date on a small card, the theme, one line of small chairs a kind), how it works in four steps, and the last session.

#### What happens when a kind is full?

- **A waiting list that moves up by itself** (as built): the first person waiting gets a freed place until the day before's hour, and is told.
- **A waiting list the organizer moves by hand:**
  - In `server/cancel.ts`, never call `passOn`: a canceled place goes back (`giveBack`).
  - In `server/remind.ts`, remove the part before the waiting list stops (the `fill`).
  - The organizer sets a waiting person to registered in the Content tab; there is no e-mail on a status change yet, so they write to them. Rewrite "you'll move up by yourself" in `parts/register-form.liquid`, `parts/kind-places.liquid`, `parts/how-it-works.liquid` (step 3), `fragments/registered.liquid` and `pages/registration.liquid` as "we'll write to you if a place opens".
- **No waiting list:**
  - In `server/register.ts`, answer a full kind with a problem ("This kind is full: see the next session.") in place of `join`.
  - In `parts/register-form.liquid`, disable a full kind's card and drop its band and button; in `parts/kind-places.liquid` and `parts/session-row.liquid`, show "Full" in place of "Join the waiting list" and "Waiting list".
  - Remove step 3 of `parts/how-it-works.liquid` and the waiting branch of `fragments/registered.liquid` and `pages/registration.liquid`.

#### Does each registration get a code?

- **Yes, a short code said at the door** (as built): `code_prefix` and four letters and figures with no 0, O, 1 or I.
- **No, a name is enough:** remove `parts/code-tag.liquid`'s renders from `fragments/registered.liquid` and `pages/registration.liquid`, step 2's code in `parts/how-it-works.liquid`, and the code lines of `server/lib/mail.ts` and `server/calendar.ts`. The `code` field may stay, empty.

#### Is it free?

- **Free** (as built): "It's free." in `parts/register-form.liquid` and the Cost line of `parts/session-facts.liquid`.
- **Paid at the door:** add a `price` text field to `data/kinds/_datasource.yaml` and each record, show it beside the kind's label in `parts/kind-places.liquid` and `parts/register-form.liquid`, write the Cost line as "Paid at the door: …", and add it to the e-mails in `server/lib/mail.ts`. Paying online is a change of its own (a payment service and its key), not part of the adaptation.

### A session (`/sessions`)

A session's page: its date and theme, its facts (when, where, getting there, cost) and program on one side; on the other the registration: each kind as a card to choose with its chairs and where it stands, the name and e-mail, the chosen kind's question and note, and "Register" or, when full, "This kind is full. Join the waiting list: you'll move up by yourself if a place opens." with "Join the waiting list". The answer replaces the form with the code on its tag, the chairs with yours ringed, the private link and "Add to my calendar". Once the waiting list stops, the page says registrations closed and how many places are free for whoever walks in; once the session is over, how many of each kind came.

#### How many kinds of place?

- **Several, each with its question** (as built).
- **One:** keep one record in `data/kinds/`. The form then has one card, already chosen (`data-single`), and one row of chairs; the home's next session shows one card. Rewrite "bringing something or coming to fix" in `parts/how-it-works.liquid`.

### The private link (`/registration`)

The registration a private link opens: its status as the title ("See you Saturday, Dana.", "You're 2nd on the waiting list."), the code on its tag, the session's facts, what the visitor wrote, the kind's chairs, "Add to my calendar", and "Cancel my place" or "Leave the waiting list", asked again in its row. A canceled one says "You canceled this place. Thanks for freeing it."; a link it does not know opens nothing and says so.

When removed: canceling goes through the organizer by e-mail, the waiting list moves only by hand (follow "A waiting list the organizer moves by hand"); delete `pages/registration.liquid`, `server/registration.ts`, `server/cancel.ts`, `fragments/canceled.liquid` and `parts/private-link.liquid`'s renders, and the link lines of `server/lib/mail.ts`. Keep `links` for the calendar file, or delete `server/calendar.ts` too.
