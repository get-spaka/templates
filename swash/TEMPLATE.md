# Swash

Swash is the site of a surf school that reads today's sea. Its opening says whether this morning suits a first lesson, from the real swell, wind and water at the school's beach, beside a photo of a lesson in the whitewater. Every lesson time shows the places it has left, and a booking takes a time, a number of people, a name and an email. It was written for Fogline Surf School, a beginners' school at Linda Mar Beach in Pacifica, California. It suits a surf school or camp, a bodyboard or SUP school, a kitesurf or wing school (with the wind in the call rather than the waves), a sailing or paddling club with lessons on a timetable: any business on the water whose day depends on the conditions and whose lessons have limited places. Keep the split opening, the swell line and the ladder. Rewrite the beach, the lessons, the timetable, the coaches and the prices.

## How it is made

- **Header and footer, on every page.**
  - The header (`parts/header.liquid`) holds:
    - the name, from `parts/logo.liquid`;
    - the `navigation` links whose place is both or header;
    - today's waves as a chip;
    - "Book a lesson";
    - a menu button below 1088 px.
  - The footer (`parts/footer.liquid`) holds the closing line, the meeting place, the phone and email from `spot`, `navigation`, and the credit to Open-Meteo.
- **The server modules (`server/`).** Two give pages data and two answer visitors. They run in the preview and on a Node or Cloudflare server, and need no secret.
  - `conditions.ts` is a `load`. It calls Open-Meteo's marine and forecast APIs for the beach of `data/spot/` (its latitude, longitude, the way it faces, its time zone, its units, the biggest waves for a first lesson, where lessons go when it is too big). It returns today's call and figures, the tide's curve and turns, the day by three hours and the next three days. Its answers are kept 30 minutes. The header, `/` and `/conditions` load it.
  - `schedule.ts` is a `load`. It lays the week of `data/sessions/` over the next 14 days, less the places taken, which are counted in SQL in the `seats` table (`server/migrations/0001-seats.sql`). `/`, `/book` and each lesson's page load it.
  - `book.ts` is the `action` that answers the booking form (`parts/book-form.liquid`).
    - It takes the places in one SQL statement that cannot overbook.
    - It adds the booking to `bookings`, a collected datasource that the school reads in the Content tab, and gives the places back if the booking is refused.
    - It answers with `fragments/booked.liquid`.
  - `calendar.ts` is a `route`, built on the `ical-generator` package. `/_server/calendar` serves every lesson of the next eight weeks as a calendar to subscribe to, and `/_server/calendar/<day>_<session>.ics` serves one booked lesson.
  - `server/lib/` holds what they share: the beach's clock and the timetable.
- **Every list is a datasource.**
  - `lessons` fills `/lessons`, a page per lesson, the ladder's links and the timetable's titles.
  - `sessions` is the week: lesson, day, start time, length, places, coaches, and optional dates for a season.
  - `levels` fills the ladder (`parts/ladder.liquid`).
  - `morning` fills the first morning, `included` what every lesson brings, `voices` the students' words, `faq` the questions, and `coaches` `/school`.
- **Every page reads well when a load answers nothing.** That happens when Open-Meteo does not answer, or in a static export of a site that is not published. The opening then says `promise` from `data/spot/`, the today band says how the school makes the call, and the timetables show the week as it repeats. Keep that true of every change.
- **Page titles.** The pages other than the home page and a lesson's open with `parts/page-title.liquid`, whose title and line are written in the page.

## When adapting

- **The beach is the maker's.**
  - Ask where they teach, and set `latitude`, `longitude`, `facing` (the way the beach looks out to sea, in degrees: 270 is west, 180 south), `timezone` (as `Europe/Paris`), `units` (`metric` outside the United States) and `first_lesson_max` (in the units chosen) in `data/spot/linda-mar.md`, renamed after the beach.
  - Without a beach, keep Linda Mar's figures and say so in the line on what was invented.
  - `shelter`, where lessons go when the sea is too big, is never invented: ask for it, or leave it empty, and the call then says "Too big for first lessons today."
- **Open-Meteo's terms (Q562).**
  - Its free API, used with no key, is for non-commercial use. A school is a business, so tell the maker once: keeping the conditions on a published site means taking Open-Meteo's subscription (open-meteo.com/en/pricing) and giving its key.
  - Ask for the key with `ask_secret`, named `OPEN_METEO_KEY`, only when the maker says they have one. `server/conditions.ts` then calls Open-Meteo's commercial addresses with it, and works the same without it.
  - The credit "Sea and weather data by Open-Meteo.com" stays beside every place the conditions show (`parts/hero.liquid`, `parts/today.liquid`, `parts/forecast.liquid`) and in the footer: its CC BY licence asks for it.
- **The name** (Fogline Surf School) is in `school` of `data/spot/`, `parts/logo.liquid` (Fogline, and "Surf School" beside it), the titles and descriptions of every page in `pages/`, and the email's domain. The mark in `parts/logo.liquid` is a wave in a buoy-orange circle and suits any school on the water.
- **The beach and the town** (Linda Mar, Pacifica, California):
  - in `data/spot/`, which most parts read;
  - written out in the titles and descriptions of `pages/`, the title of `pages/school.liquid`, `parts/the-beach.liquid` (its text, the parking on Crespi Drive and the SamTrans bus, which are facts to ask for or leave out), `data/coaches/rosa.md` and `teo.md`.
- **The meeting place** (the orange van at the south end of the lot) is in `parts/footer.liquid`, `fragments/booked.liquid`, `data/morning/meet.md`, `data/included/shower.md` and the description of `server/calendar.ts`.
- **The phone and the email** are `phone` and `email` of `data/spot/`. The email is also in `parts/book-form.liquid`.
- **The prices are facts.**
  - They are `price` in `data/lessons/` and the parking's $8 in `parts/the-beach.liquid`. Ask for them once the lessons are built.
  - "You pay on the beach" is in `parts/book-form.liquid`.
  - The policies are in `parts/book-form.liquid`, `data/faq/cancel.md` and `bad-day.md`: free moves when the sea is wrong, changes up to 48 hours before.
  - The ages and the ratio of one coach to four are in `data/lessons/`, `parts/how-we-call.liquid` and `data/faq/age.md`.
- **The timetable is the maker's.** Each record of `data/sessions/` is a lesson at a day and time, named after both (`sat-0830-first-waves`).
  - `lesson` is a record's name in `data/lessons/`, letter for letter.
  - `day` is a weekday, `weekdays` or `weekends`.
  - `time` is written `08:30`.
  - `places` is the number the school takes.
  - A summer camp or a season takes `from` and `until`.
  - Ask for the real week; until then keep this one and say so.
- **The people are the maker's.** Never keep the invented coaches (`data/coaches/`, and their names in `coach` of `data/sessions/`, `data/morning/tailgate.md`, `data/voices/june.md` and `harriet.md`) or the students' words (`data/voices/`): ask for the real ones with their permission, or remove the section. The school's story (since 2011, one van, forty boards) is in `pages/school.liquid` and `data/coaches/rosa.md`.
- **The water.**
  - The water's temperature, the wetsuits and the seasons for booties are written for cold water in `data/faq/cold.md`, `data/included/` (suit, booties), `data/lessons/first-waves.md`, the opening's line without conditions (`parts/hero.liquid`), `parts/how-we-call.liquid` and `pages/lessons/index.liquid`.
  - For warm water, rewrite them: a spring suit or boardshorts. The suit advice that `server/conditions.ts` computes follows the real water already.

## Pages

### Home (`/`)

The opening:
- a split screen: a lesson in the whitewater, and the buoy-orange panel with today's call;
- the call's four figures and the next lesson with its places left;
- the seam between them, today's swell.

Below it: the sea this morning with the tide, the ladder of three levels, the next lessons with places, a first morning hour by hour, what every lesson brings, students' words, and questions.

#### How do people book a lesson?

- **Online, with the places left** (as built).
  - The form on `/book` books against the places of the timetable, and the school reads the bookings in the Content tab.
  - It needs the site published on a server (Node or Cloudflare): a static export shows the timetable but cannot take a booking. Say so to the maker.
  - Nothing to change.
- **A request the school confirms.** For a site published as static files, or a school that prefers to confirm by hand:
  - Make `bookings` a plain collected form: in `parts/book-form.liquid`, post to `/_data/bookings` in place of `/_server/book`, and replace the select of times with a day (`day`, a date field) and the lesson (`lesson`, a select of `data/lessons/`).
  - Add `answer: bookings-thanks` to `data/bookings/_datasource.yaml` with a fragment `fragments/bookings-thanks.liquid` that says the school will confirm. Delete `server/book.ts` and `fragments/booked.liquid`.
  - The places left go from `parts/next-lessons.liquid`, `parts/timetable.liquid` and the opening's next lesson (`parts/hero.liquid`): show the sessions' times without counts, and "Places are limited" once.
  - The form's title becomes "Ask for a place" and its first promise "We confirm within a day".
- **Through a booking service or by message.** For a school that uses a booking service (FareHarbor, Bókun, Peek or another) or WhatsApp:
  - Ask for the address, never invent it. It is a link that leaves the site, never the service's widget.
  - Every "Book a lesson" and the timetable's times link to it, in `parts/header.liquid`, `parts/hero.liquid`, `parts/next-lessons.liquid`, `parts/footer.liquid` and the lesson pages.
  - `parts/book-form.liquid` becomes a short band with that link, the phone and the policies.
  - Delete `server/book.ts`, `fragments/booked.liquid` and `data/bookings/`. Keep `server/schedule.ts` without places: remove `left`, `few` and `full` from the parts.

#### Where do the conditions come from?

- **Live, from Open-Meteo** (as built). Set the beach in `data/spot/` and tell the maker about Open-Meteo's terms (When adapting).
- **The school's own morning call, written by hand.**
  - Add a text field `call` to `data/spot/_datasource.yaml` and the morning's sentence to the record.
  - In `parts/hero.liquid` and `parts/today.liquid`, show it where `conditions.call` and `conditions.verdict` are.
  - Remove `{% load conditions %}` from `parts/header.liquid`, `pages/index.liquid` and `pages/conditions.liquid`, then delete `server/conditions.ts`, `parts/forecast.liquid`, `parts/tide.liquid` and the page `/conditions` with its navigation record.
  - The swell line keeps its calm default shape.

### Lessons (`/lessons`)

The lessons' title, the ladder, the lessons as cards with their length, group and price from, and what every lesson brings. A lesson's page has its title on the buoy orange, its picture, what you learn, its facts and story, its next times with their places, and questions.

#### Are prices on the site?

- **Prices from** (as built): `price` of `data/lessons/`, shown on the cards, the ladder and the lesson pages.
- **On request**:
  - Empty `price` in every record.
  - In `parts/lesson-cards.liquid` and `parts/lesson-detail.liquid`, replace the "From" figure with "Ask us"; in `parts/ladder.liquid`, remove "from {{ lesson.price }}".
  - Rewrite the line of `pages/lessons/index.liquid`, which says prices are from.

When removed: delete `pages/lessons/`, `parts/lesson-cards.liquid`, `parts/lesson-detail.liquid` and the navigation record `data/navigation/lessons.md`. Keep `data/lessons/`, which the timetable and the ladder read for their titles. The ladder's links then lead to `/book`, and the slots' links to `/book?slot=…`.

### Book (`/book`)

The page's title, the next two weeks of lessons with their places left, the booking form with its promises, and questions.

#### Do people pay when they book?

- **On the beach, on the day** (as built): "You pay on the beach, by card or cash" in `parts/book-form.liquid`.
- **A deposit online**: it needs a payment service (Stripe or another) and its secret key, which this template does not hold. Tell the maker it is a change of its own, made after the adaptation: a module that creates the payment and a route that confirms it, with the key asked for by `ask_secret`. Until then keep "on the beach".

When removed: delete `pages/book.liquid`, `parts/timetable.liquid`, `parts/book-form.liquid`, `fragments/booked.liquid`, `server/book.ts` and `data/navigation/book.md`. Follow "Through a booking service or by message" for every "Book a lesson".

### Conditions (`/conditions`)

Today's call as the title with the figures in its line, the sea this morning with the tide, the day by three hours, the next three days, and how the school makes the call with the wetsuit for the water.

When removed: delete `pages/conditions.liquid`, `parts/forecast.liquid` and `data/navigation/conditions.md`. The links "The whole report" (`parts/today.liquid`) and the header's chip (`parts/header.liquid`) go.

### The school (`/school`)

The school's story as the title, the coaches, how the school makes the call, the beach and how to get there, and students' words.

#### Who appears on the page?

- **The coaches, by name, with their photo** (as built): ask for the real people, their photo and their permission.
- **The school without faces**:
  - Remove `parts/coaches.liquid` from `pages/school.liquid` and delete `data/coaches/`.
  - Remove the coaches' names from `coach` of `data/sessions/`, which the slots show (empty it), from `data/morning/tailgate.md` and from `data/voices/`.
  - The title's line speaks of the school, not of Rosa.

When removed: delete `pages/school.liquid`, `parts/coaches.liquid`, `parts/the-beach.liquid`, `data/coaches/` and `data/navigation/school.md`. The meeting place stays in the footer.
