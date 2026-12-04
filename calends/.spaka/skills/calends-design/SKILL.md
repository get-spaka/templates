---
name: calends-design
description: The Calends template's design notes — read before changing its pages, parts, styles or server modules.
---

# Calends

A date poll written with Basecoat: a month with a panel beside it, as a calendar app lays them out, holding a poll. Calm and friendly, a club's tool rather than its newsletter: no hero, the question is the page's one title. It is gentle: Basecoat's own transitions, htmx's swaps, the lead's ring fading in and the shades cross-fading when an answer moves them. Its signature is the month shaded by how many can come, each day's count written in its cell, the leading day ringed in raspberry.

## The shell

- On every page, on the quiet ground (`bg-muted`): the app bar (`parts/header.liquid`: the mark, the club, the poll's title and book, the poll's state as a badge, Share, the light/dark menu) and one muted line under the page (`parts/footer.liquid`). No navigation, no "How it works", no biography.
- The first screen is the tool (`parts/poll.liquid`): from `lg`, two columns, the question, the lead and the month on the left, the panel (25 rem) on the right. On a phone, one column: the question, the month, the lead, then the answer's rows, Save kept in a bar at the bottom (`sticky bottom-0`, safe-area inset).

## Type

- **Plus Jakarta Sans**, both roles, self-hosted in `fonts/` and declared in `styles/site.css` (weights 200 to 800, used 400 to 600).
- The question: `text-2xl font-semibold tracking-tight`, the screen's one title. The month's name, the panel's date and the cards' heads: `text-[15px] font-semibold`. The lead in words: `text-[15px] font-medium`. Text, names and the form: `text-sm` or `text-[0.8125rem]`. Meta (weekdays, the rule, counts in cells): `text-xs`, muted.
- Day numbers, counts and times are `tabular-nums`.
- **Words.** Plain and friendly, as a club's host writes: "Thursday the 14th suits the most: 8 of 9 can come, 2 of them if need be. 1 can't." Contractions. A tie is said as one ("Level: …"), never a silent pick. Buttons and labels are `whitespace-nowrap` and hold a third more text.

## Colors and shapes

- **Light & dark**, both in `theme.css`; the visitor's device chooses until they pick in the app bar's menu.
- **Raspberry** (`primary`) is the shades, the lead's ring, a chosen mark, the main button, the chosen date's announcement and the focus ring. The shades carry it; no surface is raspberry but the chosen date.
- **Neutrals** tinted toward it (h 345): the cards (`bg-card`), the ground (`bg-muted`), hairlines (`border-border`), muted text.
- **The marks** take the computed status colors, each with its word: yes a check in `text-success`, if need be a half circle in `text-warning`, no a dash in `text-error`. A chosen mark is filled in the primary, its icon and word in `primary-foreground`.
- **Shapes:** `--theme-radius` 0.375 rem; borders of 1 px; one soft shadow on the cards (`shadow-sm`).
- Every color is a Basecoat name or made from one (`color-mix(in oklch, var(--primary) 20%, var(--card))`), never a value.

## The signature: the shaded month

- `{% render 'month', poll: poll, here: here %}` draws a poll's months from `poll.months`: Monday first, the days not proposed quiet (`bg-muted/40`), the proposed ones links with `data-step` (styles/site.css): `1` under a third of the answers can come, `2` up to two thirds, `3` more, `0` proposed with no one able to come yet (a dashed outline). `data-lead` rings the leading day, or the level ones (2 px, offset 2 px); `data-chosen` fills the chosen one; `aria-current="date"` marks the date the panel shows.
- Each cell writes its count ("8/9"); each day's `aria-label` says it in words ("Thursday, January 14: 8 of 9 can come, leading"). Keep both with every shade: the shade never speaks alone.
- The legend ("Fewer … More can come") and the rule that counts the lead sit with the month. The rule: a date's count is everyone who said yes or if need be; between equal counts, more yes wins; still equal, the dates are level.
- Under reduced motion the ring and the shades appear at once.

## Components

- **The lead** is an `.alert` with no icon (`parts/lead.liquid`); a chosen date replaces it with the filled announcement and Add to my calendar (`parts/chosen.liquid`).
- **The panel's top** (`parts/date-panel.liquid`, `#date-top`) shows the date with a calendar tile, its badge (Leading, Level, Chosen) and who said what (`parts/people.liquid`): initials in a round avatar and the first name, by mark. A day of the month swaps it with htmx (`hx-select="#date-top"`); with no script, the link opens the page at `?date=`.
- **The answer** (`parts/answer-form.liquid`): a `fieldset` per date (`data-row`, `data-selected` for the date shown), its three marks as a segmented control of radios (labels styled with `has-checked:`), 44 px tall on a phone. On a phone each row's counts open who said what in a `.dialog` shown as a sheet from the bottom (`.who`). Then `.field`s for the first name, the note and the e-mail.
- **The answer's answer** (`fragments/answered.liquid`): a badge, thanks, the private link with a Copy button (`parts/private-link.liquid`), and the month, the lead and the panel's top swapped with it (`<hx-partial>`).
- An unknown private link is an `.empty` state in the card's place.

## Lists and data

- `{% load poll %}` (server/poll.ts), with `id`, `date`, `url` or `which: "chosen"`: a poll has `id`, `url`, `title`, `question`, `book`, `note`, `place`, `when`, `state` (open, closed, chosen), `open`, `closes_short` ("Jan 7"), `closes_label` ("Thursday, January 7"), `answers`, `dates`, `selected`, `lead` (`kind`: one, level, none or chosen; `text`), `chosen`, `calendar`, `months` (`label`, `key`, `cells`: `pad`, `n`, `date`, `past`, `today`, `proposed`, `d`), `notes` (`name`, `note`) and `past` (`title`, `book`, `url`, `chosen_short`), and `rule`.
- A date has `option` ("2027-01-14 19:00"), `field` (the form's name for its mark), `date`, `time_label` ("7 pm"), `label` ("Thursday, January 14"), `short` ("Thu, Jan 14"), `nth` ("Thursday the 14th"), `wkd`, `mon`, `day`, `yes`, `maybe`, `no`, `can`, `total`, `step`, `counts` ("6 yes · 2 if need be · 1 no"), `people` (`yes`, `maybe`, `no`: `name`, `initials`), `lead`, `level`, `chosen`, `selected` and `aria`.
- `{% load mine token: params.t %}` (server/mine.ts): `found`, `token`, `poll`, `name`, `note`, `email`, `marks` (by field).
- The answer of `answer` and `change` (`fragments/answered.liquid`): `name`, `link`, `emailed`, `changed` and `poll`, the poll as it is now.
- Only first names reach a page, as people typed them; never an e-mail.

## Server modules

- An answer and its marks are written in two statements, the marks in one (`INSERT OR REPLACE … VALUES …`), so a date never has half an answer. Two answers at once are both kept.
- A poll closes at the end of its `deadline` day on the club's clock (`timezone` of `data/club/`), whatever the server's zone, and once its `chosen` is set.
- E-mails go through `@get-spaka/email` (`server/lib/mail.ts`) and never stop an answer: kept in the preview, sent once the plugin is set up. An e-mail left with an answer is used once, by the announcer, then set to null.
- Tests are in `tests/`: `pnpm template:test apps/desktop/templates/calends` plays them in the preview, the Node export and the Cloudflare export.
