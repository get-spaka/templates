---
name: corkboard-design
description: The Corkboard template's design notes — read before changing its pages, parts, styles or server modules.
---

# Corkboard

An ideas board with votes, written with Basecoat: a tracker list beside the chosen idea, as a product draws it (Linear, GitHub's issues, Canny), not a website. Dense and calm, plain-spoken: the counting rule sits under the list, and the maker's replies are given in full. It is still: Basecoat's own transitions only. Its signature is the ladder of statuses under the chosen idea.

## The shell

- The app bar on every page (`parts/header.liquid`): the mark, the board's name, the address muted, **Propose an idea** from `md` (`propose: false` on the form's own page), and the light/dark menu. No navigation, no "How it works", no hero: the board is the first screen.
- From `lg`, the home page is the list on the panel (`bg-background`), its head sticky, and the detail beside it, 25 rem (27 from `xl`), on the quiet ground (`bg-muted`), kept in view as the list scrolls (`sticky top-0`). On a phone, one column: the chips scroll sideways, a row opens `/idea`, and **Propose an idea** is a bar kept at the foot (`parts/propose-bar.liquid`, `sticky bottom-0`, safe-area inset), on the board and on an idea.
- The footer is one muted line at the foot of the list (`parts/footer.liquid`); `/idea` and `/mine` are a card on the quiet ground, `max-w-2xl`.

## Type

- **Inter Tight**, both roles, self-hosted in `fonts/` and declared in `styles/site.css` (weights 100 to 900; use 400 to 600).
- The detail's title: `text-[1.375rem] font-semibold tracking-tight`; a page's one title (`/propose`): `text-2xl`. Rows' titles and names: `text-sm font-medium tracking-[-0.005em]`. Text, details, the reply, the form: `text-sm`, `leading-relaxed` for the details and the reply (`.idea-text`). Meta, chips, badges, the ladder's words, the rule: `text-xs` or `text-[0.6875rem]`, muted.
- Counts are `tabular-nums`, `font-semibold`.
- **Words.** Short and plain, a librarian's notice: "One vote per idea from each browser. Ideas show once Wen has read them." Contractions. No "Trending", no "🔥", no hurry. Labels and buttons are `whitespace-nowrap` and hold a third more text.

## Colors and shapes

- **Light & dark**, both in `theme.css`; the visitor's device chooses until they pick in the app bar's menu.
- **Violet** (`primary`) is the vote counted, **Propose an idea**, the chosen chip, the chosen row's rule, the Planned badge, the ladder's steps reached and the focus ring. Nothing else: no violet panel, no violet heading.
- **Cool greys** tinted toward it: the list and the app bar (`bg-background`), the detail and the chosen row (`bg-muted`), hairlines (`border-border`), muted text (`text-muted-foreground`).
- **Statuses** are badges (`parts/status-badge.liquid`): Proposed `secondary`; Planned violet on its tint (`bg-primary/10 text-primary`); Under way `bg-warning/15`, Done `bg-success/15`, their words the status color mixed toward the text color (`.status-underway`, `.status-done` in `styles/site.css`) so they read on their tint; Not now an outline, muted. Only Planned is violet, so the violet stays the vote's and the plan's.
- **Shapes:** `--theme-radius` 0.375 rem; borders of 1 px; no shadow but Basecoat's popovers'.
- Every color is a Basecoat name (`bg-primary`, `text-muted-foreground`, `bg-success`…), never a value.

## The signature: the ladder

- `{% render 'ladder', status: idea.status %}` draws four short rules under the chosen idea, the statuses' labels from `data/statuses/` (all but not now, in their order): the steps reached `border-primary` with their word in the text color, the others `border-border` with a muted word. Not now is one muted rule alone.
- It is `aria-hidden`: the status badge above it says the same in words. Keep the badge wherever the ladder goes.
- It sits at the foot of the detail, after the reply; once per idea, never in a row.

## Components

- **The vote button** (`parts/vote.liquid`): Basecoat's small outline button, a chevron up and the count (`place: "row"` or `"similar"`), larger in the detail with "41 neighbors want this" (`place: "detail"`). Counted: violet on its tint, a check, `aria-pressed="true"`. Each has the id `vote-<idea>-<place>`: the answer (`fragments/voted.liquid`) swaps the one clicked and, by these ids, the idea's other buttons (`hx-swap-oob`). A problem shows in `#notice`, which each page has once.
- **The chips** (`parts/chip.liquid`) are links with their counts, the chosen one violet; **the sort menu** (`parts/sort-menu.liquid`) a Basecoat dropdown of two links. Both keep the other's choice in the address.
- **A row** (`parts/idea-row.liquid`) is a link over its whole width (`after:absolute after:inset-0`), its vote button above it (`relative z-10`): from `lg` to `/?idea=` swapped by htmx, on a phone to `/idea?id=`.
- **The reply** is a `.card` with a round avatar of the reader's initials, their name, role and the reply's day.
- **The form** (`parts/propose-form.liquid`) is Basecoat's `.field`s; similar ideas show under its title in a `.card` (`fragments/similar.liquid`). Sent, `fragments/proposed.liquid`: a success badge, thanks and the private link (`parts/private-link.liquid`).
- Empty states (an empty filter, a link that matches nothing, an idea not on the board) are Basecoat's `.empty`, in the list's or the card's place.

## Lists and data

- `{% load ideas status: params.status, sort: params.sort, idea: params.idea, voter: params.voter %}` (server/ideas.ts): `ideas.ideas` (filtered and sorted), `ideas.chips` (All then each status: `id`, `label`, `count`, `on`, `empty`), `ideas.chip` (the one on), `ideas.status`, `ideas.sort` (`votes` or `new`), `ideas.total`, `ideas.chosen`; with `q`, `ideas.similar`.
- An idea from a load has `id`, `title`, `details`, `name`, `status`, `status_label`, `reply`, `replied` (a day), `submitted`, `url`, `count`, `counted` and `step`. The parts take a record of Ideas in its place (no `count`: the button shows no figure).
- `{% load idea id: … %}` or `{% load idea token: … %}` (server/idea.ts): `found`, `waiting` and `idea`.
- Every page reads well with no load: `parts/board.liquid` lists `data.ideas` as they are, the first chosen, the chips counted in Liquid.
- The voter id is added by `scripts/voter.js` to `/_server/vote` and to `/fragments/board`, `/fragments/idea` and `/fragments/similar`: a new fragment that shows vote buttons goes in its list, and an element to ask for again once the page is loaded takes `data-board-src` and an id.

## Server modules

- A vote is `INSERT OR IGNORE INTO votes` on the key (idea, voter): never count in JavaScript, never read then write.
- An idea is added with `data.add("ideas", …)` and waits for review; the author's e-mail goes to `links`, never to the record.
- E-mails go through `@get-spaka/email` (`server/lib/mail.ts`) and never stop an action: kept in the preview, sent once the plugin is set up.
- Tests are in `tests/`: `pnpm template:test apps/desktop/templates/corkboard` plays them in the preview, the Node export and the Cloudflare export.
