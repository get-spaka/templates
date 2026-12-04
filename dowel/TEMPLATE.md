# Dowel

Dowel is an app: registrations for an event, with a waiting list, laid out as an event page. A visitor sees the next session's cover, a square in the accent with its date set large, beside its registration panel: the facts, a segmented control for the kinds of place, the people already registered stacked as initials beside what is left, and a short form. They get a code and a private link. When a kind is full, the same form puts them on its waiting list with their rank; when someone cancels, the first person waiting moves up by themself and is told. It was written for Fix-it Saturday, the repair café of the Elm Street Library in Kalamazoo, Michigan, with two kinds of place, 24 people bringing something and 8 volunteer fixers. It suits any free or pay-at-the-door event that repeats and has limited places: a workshop, a free talk, a trial class, a club's outing, an open house, a tasting, a library program. Keep the cover and its date, the stacked initials, the code, the private link and the waiting list that moves by itself. Rewrite the event, the sessions, the kinds of place, their questions and the confirmation's words.

**It needs a server.** Registrations, the waiting list, the private link and the reminder run as server modules, so the site is published on Spaka's hosting, a Node server or Cloudflare. A static export shows the sessions but cannot take a registration. Tell the maker before building.

**It works with no secret.** The e-mails (the code and the private link, the move up from the waiting list, the reminder the day before, the notice to the organizer) go once the maker sets up the e-mail plugin with Resend or Postmark. Until then the answer on the page shows the code and the private link, and in the preview every e-mail is kept and shown in the Content tab, never sent.

## How it is made

- **The app bar and the footer, on every page.**
  - The app bar (`parts/header.liquid`) holds the mark (a wrench on the accent), the event's name and its host, and the light/dark menu (light, dark, or the visitor's device), kept in the visitor's browser.
  - The footer (`parts/footer.liquid`) is one muted line: the address, the way there (`directions`) and the phone.
- **Authored datasources.**
  - `event`, one record: the name, host, room, address, directions, organizer and their role, the e-mail where notices go, phone, `code_prefix` (`FIX`), `timezone` (`America/Detroit`), `list_closes` (`18:00`, when the waiting list stops moving the day before) and `leave_at_home`. Its body, `about`, is not shown on the pages: use it in a description if the maker wants one.
  - `kinds`: each kind of place with its `label`, its `places` per session, the `question` the form asks, an `example` answer (the field's placeholder) and a `note`.
  - `sessions`: `title` ("December 12"), `date`, `starts`, `ends`, `theme`, `kinds` (the kinds this session has; empty means all), `closed` (the organizer stops registrations) and the program as its body. Each has a page, `/sessions/<id>`.
  - `navigation`: one link to the sessions, which no page shows; the app bar has no navigation.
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
- **The panel** (`parts/panel.liquid`) is a session's cover and registration panel, on the home and on a session's page: the cover, who runs it (the organizer's initials and one line), what to leave at home or the session's program, the facts, then the form (`parts/register-form.liquid`) or, once registrations stop, where each kind stands (`parts/session-closed.liquid`). The kinds are links (`?kind=bringing`), which htmx swaps in place.
- **The stack** (`parts/stack.liquid`, `server/lib/people.ts`): the initials of the people registered for a kind, "Dana, Lena and 21 others", the count, a badge for where it stands (`parts/kind-state.liquid`) and a thin meter. Only first names and initials leave the server.
- **The next sessions** (`parts/sessions.liquid`, `parts/session-row.liquid`) are rows with a calendar tile, a meter of the first kind's places and Register or Waiting list.
- **Every page reads well when a load answers nothing** (a static export, a check): the home and the blocks then show the sessions from their records, every place free.

## When adapting

- **The examples are the maker's.** The seeds (`server/seeds/0001-places.sql`: the places taken, the waiting list, the links) and the test records (`.spaka/test-records/registrations/`) are Fix-it Saturday's. Replace them with the maker's sessions and kinds and people of their trade, keeping one full kind with two people waiting and one kind a place from full, and two or three test records registered for the first session, so the pictures still show the waiting list, the last place and the stacked initials; then call reset_database.
- **The event** is `data/event/`, renamed after it: its name, host, room, address, directions, organizer, e-mail, phone. Ask for the e-mail where notices go and the address; never invent a real place. Set `timezone` to where the event happens. `code_prefix` is three or four letters from the event's name.
- **The kinds of place** are `data/kinds/`, with `order` in `_datasource.yaml`. Each has its number of places, its question and an example answer in the visitor's words. A kind's places can change later: the totals follow the records for sessions to come.
- **The sessions** are `data/sessions/`, named after their date (`december-12`), with `order` in `_datasource.yaml` (the first is the one photographed). Ask for the real dates; until then keep these and say so. Past sessions stay: their page shows who came.
- **The name** (Fix-it Saturday, the Elm Street Library) is in `data/event/`, the titles and descriptions of `pages/`, and the e-mail's domain.
- **The words of a repair café** ("bringing something", "fixers", "what to leave at home", "the coffee is on the library") are in `data/kinds/`, `data/sessions/`, `data/event/` (`leave_at_home`) and `parts/panel.liquid` ("with volunteer fixers"). Rewrite them for the maker's event.
- **The waiting list's hour** is `list_closes` of `data/event/`, the day before: after it, a freed place stays open for whoever walks in. An event with no walk-ins can set it close to the start (`09:00` for a 10:00 start).
- **The e-mails** are written in `server/lib/mail.ts`, in the event's voice. They go once the maker sets up the e-mail plugin with Resend or Postmark (its page in the app); suggest it when the maker asks how people learn they moved up.
- **Canceling by hand.** A registration the organizer sets to canceled in the Content tab does not free its place: the organizer's notice e-mail carries the person's private link, from which a cancellation frees it and moves the waiting list. Tell the maker so.

## Pages

### Home (`/`)

The next session: its cover (the date set large on the accent, who runs it, what to leave at home) beside its registration panel (the title, the date and the place as facts, the segmented control of the kinds, the people stacked with the places left, the form), then "Next sessions" as rows. On a phone, one column with a bar kept at the bottom ("Sat, Dec 12 · 1 place left", Register) until the form is reached.

#### What happens when a kind is full?

- **A waiting list that moves up by itself** (as built): the first person waiting gets a freed place until the day before's hour, and is told.
- **A waiting list the organizer moves by hand:**
  - In `server/cancel.ts`, never call `passOn`: a canceled place goes back (`giveBack`).
  - In `server/remind.ts`, remove the part before the waiting list stops (the `fill`).
  - The organizer sets a waiting person to registered in the Content tab; there is no e-mail on a status change yet, so they write to them. Rewrite "you'll move up by yourself" in `parts/register-form.liquid`, `fragments/registered.liquid` and `pages/registration.liquid` as "we'll write to you if a place opens".
- **No waiting list:**
  - In `server/register.ts`, answer a full kind with a problem ("This kind is full: see the next session.") in place of `join`.
  - In `parts/register-form.liquid`, show the full kind's alert as "This kind is full." and leave out its form; in `parts/session-row.liquid`, show "Full" in place of "Waiting list".
  - Remove the waiting branch of `fragments/registered.liquid` and `pages/registration.liquid`.

#### Does each registration get a code?

- **Yes, a short code said at the door** (as built): `code_prefix` and four letters and figures with no 0, O, 1 or I.
- **No, a name is enough:** remove `parts/code.liquid`'s renders from `fragments/registered.liquid` and `pages/registration.liquid`, and the code lines of `server/lib/mail.ts` and `server/calendar.ts`. The `code` field may stay, empty.

#### Is it free?

- **Free** (as built): "It's free." in `parts/register-form.liquid`.
- **Paid at the door:** add a `price` text field to `data/kinds/_datasource.yaml` and each record, show it beside the kind's label in the segmented control of `parts/register-form.liquid` and in the facts of `parts/panel.liquid` ("Paid at the door: …"), and add it to the e-mails in `server/lib/mail.ts`. Paying online is a change of its own (a payment service and its key), not part of the adaptation.

### A session (`/sessions`)

A session's page: the same cover and panel for that session, its program under the cover (what the fixers can do, what not to bring). The answer to a registration replaces the form: the code large in its field, the visitor's initials joining the stack ("You, Dana and 22 others"), the private link with a Copy button and "Add to my calendar"; on the waiting list, the rank. Once the waiting list stops, the panel says registrations closed and how many places are free for whoever walks in; once the session is over, how many of each kind came.

#### How many kinds of place?

- **Several, each with its question** (as built).
- **One:** keep one record in `data/kinds/`. The segmented control then disappears, and the panel shows one count and one stack. Rewrite "bringing something or fixing" in the pages' descriptions.

### The private link (`/registration`)

A card: the registration (its status as the title, "See you Saturday, Dana." or "You're 2nd on the waiting list."), its code in a field, the session's facts, what the visitor wrote, "Add to my calendar", and "Cancel my place" or "Leave the waiting list", asked again in a dialog. A canceled one says "You canceled this place. Thanks for freeing it."; a link it does not know opens nothing and says so.

When removed: canceling goes through the organizer by e-mail, the waiting list moves only by hand (follow "A waiting list the organizer moves by hand"); delete `pages/registration.liquid`, `server/registration.ts`, `server/cancel.ts`, `fragments/canceled.liquid` and `parts/private-link.liquid`'s renders, and the link lines of `server/lib/mail.ts`. Keep `links` for the calendar file, or delete `server/calendar.ts` too.
