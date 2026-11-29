---
name: swash-design
description: The Swash template's design notes — read before changing its pages, sections, styles or server modules.
---

# Swash

A surf school's site that reads today's sea. Its direction is salty, bright and sure of itself, like a coach who tells you plainly whether it is a good morning. It has one strong move: the split opening. On one side is a lesson in the whitewater; on the other, a buoy-orange panel carries the day's call, written from the real conditions. One line runs through the whole site: today's swell, drawn at the sea's own height and pace.

## Type

- **Headings** (`h1` to `h4`, `.heading`) are Sofia Sans Extra Condensed, black, in capitals, tight (`line-height: 0.92`).
- **The call** (`.call`) is the same face slanted, heavier and tighter. It is used for the day's call, the page titles on orange and a booking's answer. Keep it to the first screen of a page and that answer.
- **Labels** (`.label`) are Sofia Sans, 13 px, bold, spaced capitals, above every section's heading.
- **Body text** is Sofia Sans, with tabular figures everywhere so the waves, times and places line up.
- **Headings say something about this beach.** "Standing up by nine fifteen", "Bring a towel. We bring the rest." The call is three short fragments, each ending with a period, as surf schools speak: "Knee to waist-high. Clean. Good for a first wave."

## Colors and shapes

- **Fog** (`bg-base-100`) is the surface: a cold white, never a cream. Its alternate (`bg-base-200`) is a step greyer.
- **Buoy orange** (`bg-primary`, text `text-primary-content`, the sea ink) is for:
  - the opening's panel and the page titles;
  - the ladder's last step;
  - the slots with three places left or fewer;
  - the primary buttons.

  Text on orange is always ink, never white.
- **The Pacific** (`bg-secondary`) is a band on most pages: the next lessons, how the school makes the call, and the footer.
- **The accent** (`text-accent`) is a darker orange for small marks on fog: a step's number, a level's name, a few places left. Never a large area.
- **Shapes:** corners of `rounded-box` on cards, pills (`rounded-field`) on buttons, chips and the places left. Borders are fine, `border-base-300`, and there are no shadows.

## Effects

- **The swell line (`scripts/swell.js`).**
  - Any `svg[data-swell]` with one `path` is a filled wave. `data-swell="across"` waves along its top edge and fills below. `data-swell="down"` waves down its left edge and fills to the right; it is the opening's seam (`parts/seam.liquid`).
  - A section gets its top edge from `{% render 'swell', class: 'text-base-200 absolute -top-[1.9rem] inset-x-0' %}` as its first child, in the section's own color (`text-base-200`, `text-secondary`), the section being `relative`.
  - The line's height and pace are today's: the header (`parts/header.liquid`) loads `conditions` and sets `data-swell-today`, `data-swell-height` (0 to 1) and `data-swell-period` (seconds).
  - Without conditions, under reduced motion, or in edit mode, the line keeps the calm shape written in the part.
  - One wave edge per section at most, and never two colored bands in a row with an edge between them.
- **The ladder (`scripts/ladder.js`).** `data-ladder` on a list makes its children climb once into view, one after another. The steps also stand higher to the right on a wide screen (`.ladder-step-1` to `-3` in `styles/site.css`).
- **The booking form (`scripts/booking.js`).** `form[data-booking]` chooses the time an address's `?slot=` names, and counts down the places left beside "People". No movement.
- **The menu (`scripts/menu.js`)** closes when one of its links is followed.

## Lists and data

- **`{% load conditions %}`** (server/conditions.ts) gives:
  - `conditions.call`, `verdict`, `size`, `surface`, `good`;
  - the figures `waves`, `period`, `wind`, `wind_side`, `wind_from`, `water`, `wetsuit`, `updated`;
  - `tide` (`path`, `turns`), `hours` and `days`.

  It reads the beach from `data/spot/`. Its answers are kept 30 minutes.
- **`{% load schedule %}`** (server/schedule.ts) gives `schedule.days` (each with its `slots`), `schedule.next` and `schedule.first`.
  - Each slot has `key`, `day`, `time_label`, `title`, `url`, `coach`, `places`, `left`, `few` and `full`.
  - `lesson: "green-waves"` keeps one lesson's slots, `next: 4` sets how many in `next`, and `days: 7` sets how far ahead.
  - The week comes from `data/sessions/`, the places taken from SQL (`seats`).
- **Every place that shows a load shows something without it.** `{% if conditions %}…{% else %}…{% endif %}`, and the week of `data/sessions/` where there is no `schedule`. That is how the page reads when Open-Meteo does not answer, and on a static export.
- **Credit Open-Meteo.** Wherever the conditions show, say "Sea and weather data by Open-Meteo.com" (CC BY 4.0).
- **Bookings.** They go through `server/book.ts` (an action, its answer `fragments/booked.liquid`), which takes the places in SQL before adding the record to `bookings`. A new form that books posts to `/_server/book` with `slot` and `people`.

## Rules for the site's whole life

- The opening stays a split screen with the call on orange. On a phone, the photo goes above and the seam turns across.
- One orange title band a page, at its top. Every other section is on fog, its alternate, or the Pacific.
- Write texts for this beach: its water's temperature, its wetsuits, its meeting place. Never "Welcome" or "Ride the wave".
- A table of figures stays a table, with tabular figures and a scroll of its own on a phone (`overflow-x-auto`).
