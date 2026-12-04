# Calends

Calends is an app: a date poll, laid out as a month with a panel beside it. The dates proposed are shaded on the month by how many people can come, each day's count written in its cell, and the date that suits the most is ringed and said in words ("Thursday the 14th suits the most: 8 of 9 can come, 2 of them if need be. 1 can't."). A visitor marks yes, if need be or no for each date, with a first name and an optional note and e-mail, and gets a private link to change their answer. Once the organizer picks the date, the page announces it with Add to my calendar, those who left an e-mail are told once, and their e-mails are deleted. It was written for Second Thursday, a book club in Tucson, Arizona, that meets at Café Ocotillo, choosing an evening for *Middlemarch*. It suits any group that meets now and then and has to find a date: a reunion dinner, an association's meeting, a choir's rehearsal, an annual general meeting, an outing with friends. Keep the month and its shades, the lead in words, the three marks shown at once and the private link. Rewrite the group, the question, the dates, the place and the marks' words if the group speaks otherwise.

**It needs a server.** The answers, the private link, the calendar file and the announcement run as server modules, so the site is published on Spaka's hosting, a Node server or Cloudflare. A static export shows the dates but cannot take an answer. Tell the maker before building.

**It works with no secret.** The e-mails (the private link after answering, the chosen date) go once the maker sets up the e-mail plugin with Resend or Postmark. Until then the answer on the page shows the private link, saying it's the only copy, and the chosen date is on the page; in the preview every e-mail is kept and shown in the Content tab, never sent.

## How it is made

- **The app bar and the footer, on every page.**
  - The app bar (`parts/header.liquid`) holds the club's mark (its initials on the accent) and name, the poll's title and book, a badge for where the poll stands (closes on its date, answers closed, date chosen), Share (copies the page's address) and the light/dark menu (light, dark, or the visitor's device), kept in the visitor's browser.
  - The footer (`parts/footer.liquid`) is one muted line: the place and its address, the host, and what happens to an e-mail.
- **Authored datasources.**
  - `club`, one record: the name, its `mark` (two or three letters), the city, the usual place and its address, the host, the e-mail people write back to, `timezone` (`America/Phoenix`) and `length` (how long a meeting lasts, for the calendar file, in minutes).
  - `polls`: `title` ("January meeting"), `question`, `book` (or what the meeting is about), `place` (only when not the club's usual one), `options` (each date as `2027-01-14 19:00`, on the club's clock), `deadline` (answers close at the end of that day), `chosen` (one of the options, written the same way; empty until the date is picked) and a `note`. Each poll has a page, `/polls/<id>`; the home page shows the open poll closing first, else the last one whose date was chosen.
  - `navigation`: one link to the poll, which no page shows; the app bar has no navigation.
- **No collected datasource.** The answers are read on the page and each person changes their own, so they live in the site's own tables (`server/migrations/`): `answers` (a first name, the note, the e-mail until the date is told, the private link's token), `marks` (yes, maybe or no for each date of an answer) and `announced` (the polls whose date was e-mailed).
- **The server modules (`server/`).**
  - `poll.ts`, a `load`: `{% load poll %}` gives the home page's poll, `{% load poll id: record.id %}` one poll, `date: params.date` the date its panel shows, `which: "chosen"` the last poll whose date was chosen. A poll has its dates, each with its counts (`yes`, `maybe`, `no`, `can`, `total`), its shade (`step`, 0 to 3), whether it is `lead`, `level`, `chosen` or `selected`, and who said what (`people.yes`…); the poll has its `lead.text`, its `months` with their cells, `state` (open, closed, chosen), `when` ("7 pm at Café Ocotillo, Saturday at 4"), `notes` and `past`.
  - `answer.ts`, an `action` (the panel's form): checks a first name and a mark for every date, keeps the answer and its marks, draws the private link, e-mails it when an e-mail was left. Its answer is `fragments/answered.liquid`, which also swaps the month, the lead and the panel's top. Ten answers in ten minutes from one visitor, as a household answers on one device.
  - `mine.ts`, a `load` for `/answer?t=<token>`: the answer the link opens, to fill the form.
  - `change.ts`, an `action` (the private link's form): replaces the answer's marks, name, note and e-mail.
  - `calendar.ts`, a `route`: `/_server/calendar/<poll>.ics`, the chosen date in a calendar file.
  - `announce.ts`, a `task` each hour: for a poll whose `chosen` is set and was not announced, one e-mail to each answer with an e-mail, then those e-mails set to null.
  - `server/lib/` holds what they share: the polls and the lead (`poll.ts`), the club's clock (`time.ts`), the e-mails (`mail.ts`).
- **The tool** (`parts/poll.liquid`): the question, the lead in words (`parts/lead.liquid`), the month (`parts/month.liquid`) and the past polls on the left; on the right the panel: the date shown (`parts/date-panel.liquid`, who said what with `parts/people.liquid`) and the answer (`parts/answer-form.liquid`). A chosen date adds `parts/chosen.liquid` over the month.
- **`scripts/answer.js`** keeps a half-written answer for the visit and outlines the row of the day chosen in the month; the page works without it.
- **Every page reads well when a load answers nothing** (a check): it then shows the poll's dates as a list from its record (`parts/unopened.liquid`).

## When adapting

- **The examples are the maker's.** The seeds (`server/seeds/0001-january.sql`: nine answers to the January poll; `server/seeds/0002-december.sql`: seven answers to the December poll, two with an `@example.com` e-mail) are the book club's. Replace them with answers in the names the maker's group uses, keeping one date clearly ahead by one, one far behind, and a note or two, so the pictures still show the shades, the ring and the lead; keep a past poll whose date is chosen. Then call reset_database.
- **The group** is `data/club/`, renamed after it: its name, mark, city, place and address, host and e-mail. Ask for the e-mail and the address; never invent a real place. Set `timezone` to where the group meets and `length` to how long it meets.
- **The polls** are `data/polls/`, one record per poll, `order` in `_datasource.yaml`. Ask for the real dates and the deadline; until then keep these and say so. A poll's dates are written `2027-01-14 19:00`, and `chosen` is one of them written the same way.
- **The words of a book club** ("Which evening for *Middlemarch*?", "Books one to four", "June brings the cookies") are in `data/polls/` and `data/club/`, and the pages' descriptions in `pages/`. "First name", "Note", the three marks' words and the e-mails' sentences (`server/lib/mail.ts`) suit most groups; rewrite them in the group's voice if needed.
- **Choosing the date.** The organizer writes it into the poll's `chosen` in the Content tab, or asks the agent; the announcer sends the e-mail within the hour. Tell the maker that changing `chosen` after it was announced does not send a second e-mail.

## Pages

### Home (`/`)

The current poll: the question and the time and place, the lead in words, the month with the dates shaded by how many can come and the leading day ringed, then the past polls; beside it the panel of the date shown (who said yes, if need be or no) and the answer, a row per date with its three marks. On a phone, one column: the month, the lead, the rows with their counts, and Save in a bar at the bottom.

#### Do people see the others' answers before answering?

- **Yes, the counts, shades and names** (as built): everyone sees who can come, which helps a group agree.
- **After they answer:** the month keeps its counts and shades, and the names show once this browser has answered. In `parts/date-panel.liquid` and `parts/answer-form.liquid`, wrap each `{% render 'people' %}` in `<div data-names>` with the line "Answer to see who can come." beside it; in `scripts/answer.js`, keep the poll's id in `localStorage` once its answer is sent (`htmx:after:request` on the form, status 200), and in `start` hide `[data-names]` (and show the line) unless it is kept. The private link's page shows them always.

#### How many marks?

- **Yes, if need be and no** (as built).
- **Yes and no:** in `parts/answer-form.liquid` leave `maybe` out of `marks` (`"yes,no" | split: ","`) and make the control two columns (`grid-cols-2`); in `server/lib/poll.ts`, `MARKS` without `"maybe"`, and in `dateOf` count `can` as `yes` alone; in `parts/people.liquid`, `"yes,no"`. Rewrite the lead's "of them if need be" away and the rule ("A date's count is everyone who said yes").

#### One poll at a time, or several?

- **The current poll on the home page, the past ones listed under it** (as built).
- **Polls side by side:** for a group with several meetings to place at once. In `pages/index.liquid`, list the open polls as cards (each its question, its lead in words from `{% load poll id: record.id %}` and a link to `/polls/<id>`), in place of `{% render 'poll' %}`; each poll's page keeps the month and the answer.

### A poll (`/polls`)

Any poll as the home page shows it: its month, its lead, its panel and its answer, or, once its date is chosen, the date announced over the month with Add to my calendar and the answers closed.

When removed: the home page shows only the current poll; delete `pages/polls/`, and in `parts/poll.liquid` remove the past polls' list. The calendar file and the e-mails link to `/polls/<id>`: point them to `/` in `server/calendar.ts` and `server/announce.ts`.

### Your answer (`/answer`)

The private link's page: the same poll with the visitor's answer filled in, their marks checked, Save changes. After the deadline or once the date is chosen, the marks are shown without the form, with a line saying why. A link it does not know opens nothing and says so.

When removed: answers can't be changed. Delete `pages/answer.liquid`, `server/mine.ts`, `server/change.ts`, and the private link from `fragments/answered.liquid` (`parts/private-link.liquid`) and `server/lib/mail.ts` (`yourLink`).
