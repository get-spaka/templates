# Shim

Shim is an app for booking appointments with one person. Its home page lists the services as a numbered index, each with its length drawn to scale and its next free time. A service's page draws the coming week as one ruler a day, the hours open marked off in quarters, the taken spans in pale steel, and every time free to take as a taller tick. A visitor takes one, gives a name and an e-mail, and gets a private link that opens the appointment again to move or cancel it until a cutoff. Each booking sends a confirmation to the visitor and a notice to the maker, and a reminder goes the day before. It was written for True Line Bike Fit, Ines Marlow's bike-fitting studio in Fort Collins, Colorado. It suits anyone who sells their own time by the appointment: a fitter, a physical therapist or massage therapist, a tutor, a coach, a photographer's studio sessions, a tailor's fittings, a piano tuner, a lawyer's or accountant's first meeting. Keep the index, the rulers and the private link. Rewrite the person, the place, the services, the week and the rules.

**It is an app: it is published on a server.** Booking, moving, canceling and the reminders run in its server modules, so the site goes on Spaka's hosting, on a Node server or on Cloudflare, never as plain files. Say so to the maker before building. In the preview it works as published, with its own database.

**E-mails go once the maker connects a sending service.** The five e-mails (the confirmation, the notice to the maker, the reminder, moved and canceled) go through the e-mail plugin (`@get-spaka/email`). They are sent once the maker connects Resend or Postmark on the plugin's page in Spaka. Until then the app works all the same: nothing is sent, and the answer to a booking shows the private link the e-mail would have carried. In the preview every e-mail is kept and shown in the Content tab, never sent.

## How it is made

- **Header and footer, on every page.**
  - The header (`parts/header.liquid`) holds the wordmark (`parts/logo.liquid`: a plumb line, the name in two lines), `place` from `data/studio/`, and the `navigation` links whose place is header or both.
  - The footer (`parts/footer.liquid`, `id="contact"`) holds who (the person, the `about` text and the `photo` of `data/studio/`), where (the address and a map link), how to reach them (phone, e-mail), the policy of `data/booking-rules/`, the `navigation` links for the footer, the name with the image credits (`/credits`), and the light/dark switch.
- **The server modules (`server/`).** They need no secret.
  - `free-times.ts` is a `load`. Without arguments it gives each service's next free time, for the index. With `service:` (and `week:`, a date) it gives that service's week from that day: seven days, each with its hours in quarters and why it has no time when it has none (closed, time off, too soon, not open yet, full), the hours' scale, the weeks before and after, and the next free time when the week has none. With `token:` the appointment of that private link counts as free, for moving it.
  - `book.ts` is the `action` of the booking form. It checks the time against the rules, then holds its quarters, the time kept free after it included, in one SQL statement that refuses a quarter already held (`holds`, `server/migrations/0001-holds.sql`), so two people sending the same time at once never both get it. It adds the record to `appointments`, draws the private link (`links`), sends the confirmation and the notice, and answers with `fragments/booked.liquid`. A time taken meanwhile is answered with that day's ruler again, the visitor's fields kept.
  - `appointment.ts` is a `load`: the appointment of a private link, with its state (open, locked once past the cutoff, past, canceled, unknown).
  - `move.ts` and `cancel.ts` are the actions of the private link's page; their answers are `fragments/moved.liquid` and `fragments/canceled.liquid`. Both are refused past the cutoff, with the phone number.
  - `calendar.ts` is a `route` built on `ical-generator`: `/_server/calendar/<token>.ics` is one appointment for the visitor's calendar.
  - `remind.ts` is a `task` that runs at 6 pm (18:00) every day and sends the reminder for each of tomorrow's appointments, once (`reminded`, `server/migrations/0003-reminded.sql`).
  - `server/lib/` holds what they share: the studio as its datasources describe it (`studio.ts`), the clock in the studio's zone (`time.ts`), the week and its quarters (`week.ts`), the holds and links (`appointments.ts`), the answers (`answers.ts`) and the e-mails (`mail.ts`).
- **The times' truth is `holds`.** A quarter of an hour is held by one appointment or by none. `appointments` (a collected datasource the maker reads in the Content tab) keeps who, which service, `start` and `status` (booked, canceled, came, no-show). Marking an appointment canceled in the Content tab frees its time at the next page view. Changing `start` there does not move it: moving goes through the private link, or the maker cancels and books again.
- **Every list is a datasource.**
  - `studio` is one record: the name, the person, the line of the home page, the place, the address, the map link, the phone, the e-mail, the photo and a few lines about them.
  - `services` fills the index and a page per service (`/book/<service>`): name, summary, `minutes`, `buffer` (the time kept free after it), price, picture and what to bring. Each length is rounded up to the quarter hour.
  - `hours` is the week: one record a span (`day`, `opens`, `closes`), two a day where there is a lunch break.
  - `time-off` holds the days closed, from a date to a date, with the note the rulers show.
  - `booking-rules` is one record: the time zone and its name, the step between times offered, the notice (hours ahead), how many weeks are open, the cutoff (hours before) and the policy sentence.
- **Its examples are for the preview only.** `server/seeds/0001-week.sql` holds seven appointments over the coming week (and one about three hours away, for the tests), dated from SQLite's date functions so the week always shows taken times; `.spaka/test-records/appointments/` holds six appointments for the Content tab. Neither is published.
- **Its tests** (`tests/booking.test.ts`) book, race, move, cancel, remind and read the calendar file, and `pnpm template:test` plays them in the preview, on Node and on Cloudflare. A change to the modules keeps them passing.
- **Every page reads without the server.** Where a load answers nothing (a static export), the index still leads to each service, and a service's page gives the phone in place of the week.

## When adapting

- **The person and the place are the maker's.** Ask for them and rewrite `data/studio/true-line.md` (renamed after the business): `name`, `person`, `line` (the home page's one line, "Book a fitting with Ines."), `place`, `street`, `city`, `map` (an OpenStreetMap search of the address), `phone`, `email`, `photo` and the `about` text. Never keep Ines's story.
- **The name** (True Line Bike Fit) is also in `parts/logo.liquid` (True Line, and "Bike Fit" below it) and in the titles and descriptions of `pages/index.liquid`, `pages/book/[services].liquid` and `pages/appointment.liquid`. The plumb line of the logo suits any trade of measure and care; another trade can keep it.
- **The town** (Fort Collins, Colorado) is in `data/studio/`, the titles and descriptions of `pages/`, and the services' texts.
- **The time zone is the maker's.** Set `zone` (as `Europe/Paris`) and `zone_name` (as `Paris time`) in `data/booking-rules/rules.md`. Every time on the site, in the e-mails and in the calendar file is in that zone.
- **The services, the week and the rules are facts.** Ask for them; until then keep these and say so in the line on what was invented.
  - `data/services/`: one record a service, named after it (`full-fit.md`), with its real length and the time the maker needs after it.
  - `data/hours/`: the real opening hours, a record a span (`tue-morning.md`).
  - `data/time-off/`: the real days off, or none.
  - `data/booking-rules/rules.md`: the notice, the weeks open, the cutoff, and the policy that says them.
  - The prices are `price` of `data/services/`: never invent them.
- **The trade's words.** "Fitting", "rider" and "bike" are in the services' texts, the policy, the home page's titles, the `line` and `pages/appointment.liquid` ("Book a fitting"). Rewrite them in the maker's words: a session, a lesson, a consultation.
- **The examples are replaced.** Rewrite the six test records of `.spaka/test-records/appointments/` with the maker's own services (`service` is a record's name in `data/services/`) and kind of clients, and their notes in the clients' words. In `server/seeds/0001-week.sql`, keep the dates' functions and set each example's length (`quarters`, its minutes and buffer over 15) to the maker's services. Then call `reset_database` so the preview's database plays them again.
- **The e-mails** (`server/lib/mail.ts`) are signed with `person` and speak of "the studio". Their sentences are in English: rewrite them for a site in another language, as are the modules' sentences in `server/lib/answers.ts` and `server/lib/week.ts`, and the days and months of `server/lib/time.ts`. Its times are written as in the US ("9:30 am", the scale's "8 am, 9, … 12 pm, 1"): for a site elsewhere, `clock` and `hourMark` there write them 24-hour ("14:30", "8, 9, … 13").

## Pages

### Home (`/`)

The one line of the studio, the time zone, then the services as a numbered index: each one's name and summary, its length with a dimension line drawn to scale (the time kept free after it in pale steel), its price, its next free time and "Choose a time". The policy below.

#### Where does the appointment happen?

- **At the studio** (as built): the address in the footer, the answer, the e-mails and the calendar file.
- **At the client's place.**
  - Add a text field `address` (required) to `data/appointments/_datasource.yaml`, an input for it in `parts/booking-fields.liquid`, and pass it through `fieldsOf` in `server/lib/answers.ts` and `data.add` in `server/book.ts`.
  - Add the travel time to each service's `buffer` in `data/services/`.
  - In `server/lib/mail.ts`, `answerOf` (`server/lib/answers.ts`) and `server/calendar.ts`, say the client's address where the studio's is.
  - The footer keeps the area served (`place`), not a street.
- **Online.**
  - Add a text field `call_link` to `data/studio/_datasource.yaml` and the maker's video-call link to the record.
  - In `server/lib/mail.ts`, the confirmation and the reminder carry it in place of "Where"; `server/calendar.ts` sets it as the event's location.
  - Remove the address and map from `parts/footer.liquid` and the "Where" fact of `fragments/booked.liquid` and `pages/appointment.liquid`.

#### Is a booking confirmed at once?

- **Yes** (as built): "Booked", and the time leaves the week.
- **It's a request.**
  - Add `requested` to the choices of `status` in `data/appointments/_datasource.yaml`, and set it in `server/book.ts`.
  - The time is still held, so no one else takes it.
  - `fragments/booked.liquid` says "Requested" and that the maker will confirm by e-mail; the confirmation in `server/lib/mail.ts` says the same.
  - The maker confirms in the Content tab and writes back themself: no e-mail goes on a change of status (Q639).

#### Are prices shown?

- **Yes** (as built): `price` of `data/services/`, in the index, a service's page and the answer.
- **"From" prices**: write them as such in `price` ("From $80").
- **No prices**: empty `price` in every record, and remove the price from `parts/service-index.liquid`, `pages/book/[services].liquid` and `fragments/booked.liquid`; the confirmation leaves it out by itself.

### A service (`/book`)

Its name, length and price, its summary, its picture and what to bring, then the week: a ruler a day with the free times to take, the weeks before and after, and below it who is coming (name, e-mail, phone, a note) and "Book this time". The answer takes the form's place: "See you Tuesday", the facts, the private link and what to bring.

#### How does a visitor pick a time?

- **On the day rulers** (as built): `parts/day-ruler.liquid`, styled under "The signature" in `styles/site.css`.
- **A plain list of times under each day**, for a maker with a few set times a day: in `parts/day-ruler.liquid`, keep the day's label and replace the ruler with a list of the `q-free` quarters as buttons-like radios (`<label class="btn btn-outline btn-sm">` around the same `input name="start"`), with no hours or taken spans. Remove the `.scale` from `parts/week.liquid`.

When removed: no page books, so the site is no longer an app. Do not remove it; follow the home page's choices instead.

### The private link (`/appointment`)

Opened from the link in the e-mails and the answer (`/appointment?t=…`): the appointment's facts, what to bring, the week again to move it, and a cancel that asks once. Past the cutoff it gives the phone; canceled or past, it says so and leads to booking again. It is not indexed.

When removed: the link to it goes from `parts/private-link.liquid` (keep its calendar button) and from the e-mails in `server/lib/mail.ts`; delete `pages/appointment.liquid`, `server/appointment.ts`, `server/move.ts`, `server/cancel.ts`, `fragments/moved.liquid` and `fragments/canceled.liquid`. Keep the `links` table: the calendar file is found by its token. The policy in `data/booking-rules/rules.md` becomes "To move or cancel, call the studio."
