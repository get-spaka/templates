## 2.0.1

- fix: the booking panel's steps follow the page's heading in order (h2), and the chosen service's length and the confirmations read at a contrast of 4.5:1.
- perf: each picture narrower than the screen says its width (sizes), so a phone or a laptop downloads a smaller copy.

## 2.0.0

- feat!: redone as an app written with Basecoat (Q711): one booking panel on the first screen, in three columns on a quiet ground, the person and the services, the month, and the chosen day's free times; the details are its second step, and a phone gets chips, a strip of days, a bar kept at the bottom and a sheet. The numbered index and the week of rulers are gone.
- feat: the ruler of the day, small at the head of the times: taken spans hatched, lunch a gap, the chosen time marked by a plumb line.
- feat: a day or a month with nothing free says why and leads to the next free time.
- feat: its blocks, forms-shim-panel (the booking panel) and forms-shim-ruler (the ruler of the day with its times), in place of forms-shim-week and services-shim-index.
- style: Geist in both roles, in place of Barlow and Barlow Semi Condensed.
- style: cobalt on cool neutrals tinted toward it, light and dark; corners of 0.5rem and one soft shadow, on the panel.
- style: the private link's page is a card, with the month and times again to move it and a dialog to cancel it.
- refactor: the server's free times give a month, a day with its ruler and a chosen time, in place of a week.
- chore: its three photos go; the person is an avatar of her initials.

## 1.0.0

- feat: Shim, appointments with one person. A visitor picks a service on the home page's index, takes a free time on the week's rulers, and gets a private link to move or cancel it; the studio is told by e-mail, and a reminder goes out the day before.
