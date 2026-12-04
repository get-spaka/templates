# Shim

Shim is an app for booking appointments with one person. Its home page is one booking panel, on a quiet ground: the person and the services on the left, the month in the middle (free days tinted, time off struck), and the chosen day on the right, with the ruler of the day above its free times. A visitor picks a service, a day and a time, gives a name and an e-mail in the panel's second step, and gets a private link that opens the appointment again to move or cancel it until a cutoff. Each booking sends a confirmation to the visitor and a notice to the maker, and a reminder goes out the day before. It was written for True Line Bike Fit, Ines Marlow's bike-fitting studio in Fort Collins, Colorado. It suits anyone who sees people one at a time: a hairdresser working alone, an osteopath, a coach, a private tutor, a photographer's sittings, a tattoo artist's consultations. Keep the panel, the ruler and the private link. Rewrite the person, the place, the services, the week and the rules.

**It is an app: it is published on a server.** Booking, moving, canceling and the reminders run in its server modules, so the site goes on Spaka's hosting, on a Node server or on Cloudflare, never as plain files. Say so to the maker before building. In the preview it works as published, with its own database.

**E-mails go once the maker connects a sending service.** The five e-mails (the confirmation, the notice to the maker, the reminder, moved and canceled) go through the e-mail plugin (`@get-spaka/email`). They're sent once the maker connects Resend or Postmark on the plugin's page in Spaka. Until then the app works all the same: nothing is sent, and the answer to a booking shows the private link the e-mail would have carried, and says it's the only copy. In the preview every e-mail is kept and shown in the Content tab, never sent.

## How it is made

- **An app, written with Basecoat** (`"spaka": { "kit": "basecoat" }` in `package.json`): its components (`card`, `item`, `btn`, `badge`, `field`, `alert`, `empty`, `dialog`, `sheet`, `avatar`, `dropdown-menu`) and Tailwind's utilities with Basecoat's color names. The design notes (`.spaka/skills/shim-design/`) say how.
- **The app bar and the footer, on every page.**
  - The app bar (`parts/header.liquid`) holds the mark and the name (`parts/logo.liquid`), the street and town from `data/studio/`, the zone's name from `data/booking-rules/` as a badge, and the light/dark menu.
  - The footer (`parts/footer.liquid`) is one line: the name, the address, the map link and the `navigation` links whose place is footer or both.
- **The booking panel** (`parts/booking-panel.liquid`) is the home page's first step: `parts/person.liquid` (the avatar with the person's initials, or the studio's `photo`), the panel's title (`line`) and one line under it (`about`), the services as items (chips on a phone), `parts/month.liquid` (the calendar, a strip of days on a phone) and `parts/day-times.liquid` (the chosen day, its ruler `parts/day-ruler.liquid`, and its free times). Every choice is a link (`?service=&day=&start=`), swapped in place by htmx. On a phone a bar kept at the bottom says what will be booked and opens the details in a sheet.
- **The details** (`parts/booking-details.liquid`, the fields in `parts/booking-fields.liquid`) are the panel's second step, at `/book/<service>?start=…`: a summary column, then who is coming and "Book this time".
- **The server modules (`server/`).** They need no secret.
  - `free-times.ts` is a `load`. With `service:`, `day:`, `month:` and `start:` (each optional) it gives that service's `month` as the calendar draws it (each day free or why not, the months before and after, the time off in it), the chosen `day` (its free times and its ruler; by default the first day of the month with a free time), the chosen time `pick` (by default the day's first), and `next`, the next free time when the day or the month has none. With `token:` the appointment of that private link counts as free, for moving it.
  - `book.ts` is the `action` of the details. It checks the time against the rules, then holds its quarters, the time kept free after it included, in one SQL statement that refuses a quarter already held (`holds`, `server/migrations/0001-holds.sql`), so two people sending the same time at once never both get it. It adds the record to `appointments`, draws the private link (`links`), sends the confirmation and the notice, and answers with `fragments/booked.liquid`. A time taken meanwhile is answered with that day's times again (`parts/taken-again.liquid`), the visitor's fields kept.
  - `appointment.ts` is a `load`: the appointment of a private link, with its state (open, locked once past the cutoff, past, canceled, unknown).
  - `move.ts` and `cancel.ts` are the actions of the private link's page; their answers are `fragments/moved.liquid` and `fragments/canceled.liquid`. Both are refused past the cutoff, with the phone number.
  - `calendar.ts` is a `route` built on `ical-generator`: `/_server/calendar/<token>.ics` is one appointment for the visitor's calendar.
  - `remind.ts` is a `task` that runs at 6 pm (18:00) every day and sends the reminder for each of tomorrow's appointments, once (`reminded`, `server/migrations/0003-reminded.sql`).
  - `server/lib/` holds what they share: the studio as its datasources describe it (`studio.ts`), the clock in the studio's zone (`time.ts`), the days, the month and the ruler (`week.ts`), the holds and links (`appointments.ts`), the answers (`answers.ts`) and the e-mails (`mail.ts`).
- **The times' truth is `holds`.** A quarter of an hour is held by one appointment or by none. `appointments` (a collected datasource the maker reads in the Content tab) keeps who, which service, `start` and `status` (booked, canceled, came, no-show). Marking an appointment canceled in the Content tab frees its time at the next page view. Changing `start` there doesn't move it: moving goes through the private link, or the maker cancels and books again.
- **Every list is a datasource.**
  - `studio` is one record: the name, the person, the panel's title (`line`), the line beside the person's name (`place`), the address, the map link, the phone, the e-mail, an optional photo for the avatar, and one line under the title (`about`).
  - `services` fills the panel and a page per service (`/book/<service>`): name, summary, `minutes`, `buffer` (the time kept free after it), price and what to bring. Each length is rounded up to the quarter hour.
  - `hours` is the week: one record a span (`day`, `opens`, `closes`), two a day where there is a lunch break.
  - `time-off` holds the days closed, from a date to a date, with the note the panel shows.
  - `booking-rules` is one record: the time zone and its name, the step between times offered, the notice (hours ahead), how many weeks are open, the cutoff (hours before) and the policy sentence, shown under the panel.
- **Its examples are for the preview only.** `server/seeds/0001-week.sql` holds seven appointments over the coming week (and one about three hours away, for the tests), dated from SQLite's date functions so the days always show taken times; `.spaka/test-records/appointments/` holds six appointments for the Content tab. Neither is published.
- **Its tests** (`tests/booking.test.ts`) book, race, move, cancel, remind and read the calendar file, and `pnpm template:test` plays them in the preview, on Node and on Cloudflare. They read the panel by its `data-date`, `data-day`, `data-free` and `data-start` attributes: keep them. A change to the modules keeps the tests passing.
- **Every page reads without the server.** Where a load answers nothing (a static export), the services still show, and the panel gives the phone in place of the times.

## When adapting

- **The person and the place are the maker's.** Ask for them and rewrite `data/studio/true-line.md` (renamed after the business): `name`, `person`, `line` ("Book a fitting"), `place` ("Bike fitter · by appointment"), `street`, `city`, `map` (an OpenStreetMap search of the address), `phone`, `email`, and the line under the title. A `photo` goes in the avatar only if the maker gives one. Never keep Ines's details.
- **The name** (True Line Bike Fit) is also in the titles and descriptions of `pages/index.liquid`, `pages/book/[services].liquid` and `pages/appointment.liquid`. The mark (a plumb line dropped from a rule) suits any trade of measure and care; another trade can keep it.
- **The town** (Fort Collins, Colorado) is in `data/studio/`, the titles and descriptions of `pages/`, and the services' texts.
- **The time zone is the maker's.** Set `zone` (as `Europe/Paris`) and `zone_name` (as `Paris time`) in `data/booking-rules/rules.md`. Every time on the site, in the e-mails and in the calendar file is in that zone.
- **The services, the week and the rules are facts.** Ask for them; until then keep these and say so in the line on what was invented.
  - `data/services/`: one record a service, named after it (`full-fit.md`), with its real length and the time the maker needs after it.
  - `data/hours/`: the real opening hours, a record a span (`tue-morning.md`).
  - `data/time-off/`: the real days off, or none.
  - `data/booking-rules/rules.md`: the notice, the weeks open, the cutoff, and the policy that says them.
  - The prices are `price` of `data/services/`: never invent them.
- **The trade's words.** "Fitting", "rider" and "bike" are in the services' texts, the policy, the pages' titles, the `line` and `pages/appointment.liquid` ("Book a fitting"). Rewrite them in the maker's words: a session, a lesson, a consultation.
- **The examples are replaced.** Rewrite the six test records of `.spaka/test-records/appointments/` with the maker's own services (`service` is a record's name in `data/services/`) and kind of clients, and their notes in the clients' words. In `server/seeds/0001-week.sql`, keep the dates' functions and set each example's length (`quarters`, its minutes and buffer over 15) to the maker's services. Then call `reset_database` so the preview's database plays them again.
- **The e-mails** (`server/lib/mail.ts`) are signed with `person` and speak of "the studio". Their sentences are in English: rewrite them for a site in another language, as are the modules' sentences in `server/lib/answers.ts` and `server/lib/week.ts`, and the days and months of `server/lib/time.ts`. Times are written as in the US ("9:30 am", the ruler's "9 am, 12 pm, 3, 6 pm"): for a site elsewhere, `clock` and `hourMark` there write them 24-hour ("14:30", "9, 12, 15, 18"). The calendar's week starts on Monday (`monthOf` in `server/lib/week.ts`, the weekdays' heads in `parts/month.liquid`).

## Pages

### Home (`/`)

The booking panel, on the first screen: the person with the services, the month with its free days, then the chosen day's ruler and free times, the chosen one with "Next" beside it. The policy and the phone in one line under it.

#### Where does the appointment happen?

- **At the studio** (as built): the address in the app bar, the details, the answer, the e-mails and the calendar file.
- **At the client's place.**
  - Add a text field `address` (required) to `data/appointments/_datasource.yaml`, an input for it in `parts/booking-fields.liquid`, and pass it through `fieldsOf` in `server/lib/answers.ts` and `data.add` in `server/book.ts`.
  - Add the travel time to each service's `buffer` in `data/services/`.
  - In `server/lib/mail.ts`, `answerOf` (`server/lib/answers.ts`) and `server/calendar.ts`, say the client's address where the studio's is.
  - The app bar and the footer keep the area served, not a street.
- **Online.**
  - Add a text field `call_link` to `data/studio/_datasource.yaml` and the maker's video-call link to the record.
  - In `server/lib/mail.ts`, the confirmation and the reminder carry it in place of "Where"; `server/calendar.ts` sets it as the event's location.
  - Remove the address from `parts/header.liquid` and `parts/footer.liquid`, and the "Where" of `parts/booking-details.liquid`, `fragments/booked.liquid` and `pages/appointment.liquid`.

#### Is a booking confirmed at once?

- **Yes** (as built): "Booked", and the time leaves the panel.
- **It's a request.**
  - Add `requested` to the choices of `status` in `data/appointments/_datasource.yaml`, and set it in `server/book.ts`.
  - The time is still held, so no one else takes it.
  - `fragments/booked.liquid` says "Requested" and that the maker will confirm by e-mail; the confirmation in `server/lib/mail.ts` says the same.
  - The maker confirms in the Content tab and writes back themself: no e-mail goes on a change of status (Q639).

#### Are prices shown?

- **Yes** (as built): `price` of `data/services/`, in the panel, the details, the phone's bar and the answer.
- **"From" prices**: write them as such in `price` ("From $80").
- **No prices**: empty `price` in every record; the panel, the details and the answer leave it out by themselves, and so does the confirmation.

### A service (`/book`)

The panel's second step for one service: the summary (service, day, time, place, price, "Change") beside who is coming, and "Book this time"; with no time given, the service's first free time. The answer takes the form's place: booked, the summary, the private link to keep with a Copy button, "Add to my calendar" and what to bring.

#### How does a visitor pick a time?

- **A day in the month, then its free times as a grid** (as built): `parts/month.liquid` and `parts/day-times.liquid`, with the ruler of the day (`parts/day-ruler.liquid`, styled by `.ruler` in `styles/site.css`).
- **The week's set times as a list**, for a maker with a few set times a day: the month and the ruler go. In `parts/booking-panel.liquid`, replace the month's column with a list of the next days, each with its free times as buttons (`free-times.day.times`, one `{% load free-times %}` a day with `day:`), and drop the `day-ruler` render from `parts/day-times.liquid`. Set `step` in `data/booking-rules/rules.md` to the length between the set times.

When removed: no page books, so the site is no longer an app. Don't remove it; follow the home page's choices instead.

### The private link (`/appointment`)

Opened from the link in the e-mails and the answer (`/appointment?t=…`): a card with the appointment, where, how long, the price and what to bring; "Move it", the panel's month and times again; and "Cancel it", a dialog that asks once. Past the cutoff an alert gives the phone; canceled, past or unknown, it says so and leads to booking again. It is not indexed.

When removed: the link to it goes from `parts/private-link.liquid` (keep its calendar button), from the footer's `navigation` record and from the e-mails in `server/lib/mail.ts`; delete `pages/appointment.liquid`, `server/appointment.ts`, `server/move.ts`, `server/cancel.ts`, `fragments/moved.liquid` and `fragments/canceled.liquid`. Keep the `links` table: the calendar file is found by its token. The policy in `data/booking-rules/rules.md` becomes "To move or cancel, call the studio."
