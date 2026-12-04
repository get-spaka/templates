# Corkboard

Corkboard is an ideas board with votes, built as a product: under a short app bar, the ideas as a list with chips by status (All, Proposed, Planned, Under way, Done, Not now) and a sort menu (Most votes, Newest), and beside it the chosen idea, with its details, its vote button, the maker's reply and a small ladder of where it stands, as in Linear's or GitHub's issues and the boards of Canny or Featurebase. Anyone proposes an idea; it shows once the maker has read and approved it in the Content tab. A vote is one click, once per browser. The maker sets each idea's status and answers it, and the person who proposed it follows it through a private link. It was written for Linden Ideas, the board of the Linden Branch Library in Akron, Ohio, whose branch manager, Wen Li, reads every idea. It suits any group that asks its people what to do next: a library or a museum, a product's public roadmap, a neighborhood committee, a school council or a parents' association, a café's or a gym's suggestions, a club, a coworking space.

**It is an app: it needs to be published on a server** (Spaka's hosting, Node or Cloudflare). The votes, the proposals and the private links run there; a static export refuses it. Say so to the maker before building.

- **E-mails** go once the maker sets up the e-mail plugin (Resend or Postmark): one to the maker for each idea proposed, and one to its author if they left an e-mail. Until then the board works the same: ideas wait in the Content tab, the author's answer shows their private link, and in the preview each e-mail is kept and shown there, never sent.
- **A vote counts once per browser**, not per person: enough to see what a library's or a café's people want, not for anything binding (an election, a budget vote). The line under the list says so. Tell the maker.

## How it is made

- **The app bar** (`parts/header.liquid`): the mark (`parts/mark.liquid`, a pushpin), the board's name, the address muted, **Propose an idea** (from `md`; on a phone it is a bar kept at the foot, `parts/propose-bar.liquid`) and the light or dark menu (`parts/mode-menu.liquid`). There is no other navigation.
- **The board** (`parts/board.liquid`) is the home page from its first screen: the chips (`parts/chip.liquid`) and the sort menu (`parts/sort-menu.liquid`) at the head of the list, the rows (`parts/idea-row.liquid`), the counting rule and the footer's one muted line (`parts/footer.liquid`) under it; beside it the chosen idea (`parts/idea-detail.liquid`) with its badge (`parts/status-badge.liquid`), its vote button (`parts/vote.liquid`), the reply and the ladder (`parts/ladder.liquid`). It is written with Basecoat (`"spaka": { "kit": "basecoat" }` in `package.json`).
- **The data.**
  - `ideas` is collected (`review: true`): title, details and a first name, sent from `/propose`. The maker's fields, `status` (proposed, planned, under way, done, not now), `reply` and `replied` (the reply's day), are set in the Content tab. The author's e-mail is never in a record: it is kept beside the private link.
  - `statuses` holds the five statuses' words, what each means and what an empty filter says. Their ids are fixed (the code reads them); their labels are free.
  - `library` is one record: the name, the board's name, the address, hours and phone, who reads the ideas and their role, the e-mail where ideas are told, what the voters are called ("neighbors") and the counting rule's sentence.
  - `navigation` holds the board's two addresses.
- **The server modules (`server/`)** need no secret.
  - `ideas.ts` is a `load`: the approved ideas with their votes, filtered by `status`, sorted by `sort`, the chips with their counts and the `chosen` idea; with `voter`, the ideas this browser voted for are `counted`; with `q`, up to three `similar` ideas by the words of their titles. `/`, `/propose`, `fragments/board.liquid` and `fragments/similar.liquid` load it.
  - `idea.ts` is a `load`: one idea by `id` (`/idea`) or by `token` (`/mine`), where an idea not yet approved is `waiting`, shown as it was sent.
  - `vote.ts` is an `action` (`limit = "30/10m"`): one `INSERT OR IGNORE` per idea and voter, answered with `fragments/voted.liquid`, the button counted wherever the idea shows.
  - `propose.ts` is an `action`: it adds the idea (waiting for review), draws its private link and sends the e-mails (`server/lib/mail.ts`), answered with `fragments/proposed.liquid`.
  - `server/lib/board.ts` reads the records and counts the votes; `server/lib/links.ts` keeps the private links. The tables are `votes` and `links` (`server/migrations/`).
- **`scripts/voter.js`** draws the browser's voter id once and adds it to each vote and each fragment it asks for; once the page is loaded it asks for the board again, so this browser's votes show counted. It moves nothing.
- **Opening full.** Eighteen test records in `.spaka/test-records/ideas/` (seventeen on the board in every status, one waiting) and the seeds' votes (`server/seeds/0001-votes.sql`, 41 for Sunday hours down to 2) fill it from the start.
- **Every page reads well when a load answers nothing**, as when `template:check` renders it: the board lists the records without their counts, the first one chosen.
- **Its tests** are in `tests/board.test.ts`, played by `pnpm template:test` in the preview, on Node and on Cloudflare. The exports start with no idea on the board: the tests that vote run in the preview.

## When adapting

- **The ideas are the maker's people's.** Never keep the library's invented ideas.
  - Replace `.spaka/test-records/ideas/` with ideas of the maker's trade, in the same spread: fifteen or so on the board across the five statuses, with replies on the planned, under way, done and not now ones, and one with `review: pending`. Then replace the ideas' ids and counts in `server/seeds/0001-votes.sql` with the new ones, and call reset_database.
  - Say in the line on what was invented that the ideas are examples, kept in the preview only: the published board starts empty.
- **The library.** In `data/library/linden.md`, renamed after the maker: the name, the board's name ("Linden Ideas" becomes what they'd call theirs: "Sprout Roadmap", "Ideas for Hillcrest PTA"), the address, hours and phone, who reads the ideas and their role, and the e-mail. The reader is a real person: ask their name, never invent it; until then write the group's name and no role. The counting rule's sentence says the reader's first name too.
  - "What the voters are called" is the word under the vote button ("41 neighbors want this"): neighbors, members, customers, parents, users. Plural, ending in "s".
  - The pages' titles say "What should the … do next?" (`pages/index.liquid`), and the form's line "What should the library do next?" (`parts/propose-form.liquid`): write the maker's group.
- **The statuses.** Change their labels in `data/statuses/` to the maker's words ("Shipped" for Done, "Declined" for Not now on a product's roadmap), never their ids or their number: the chips, the ladder and the badges follow.
- **The mark** (`parts/mark.liquid`) is a pushpin on violet: keep it, or give the maker's own mark the same square.
- **Words of the trade** in the parts: "library" in `parts/propose-form.liquid`; "neighbor" in `parts/idea-row.liquid` and `parts/idea-detail.liquid` ("A neighbor", for an idea sent with no name); the form's placeholders ("Board games to borrow"); the e-mails in `server/lib/mail.ts`.

## Pages

### Home (`/`)

The board: the ideas as a list, with chips by status and their counts, a sort menu (Most votes, Newest), each row's vote button, title, author, date and status; beside it, the chosen idea with its details, its large vote button, the reply and the ladder of where it stands; the counting rule under the list. On a phone, the chips scroll sideways, a row opens its idea's page, and Propose an idea is a bar kept at the foot.

#### Who proposes ideas?

- **Anyone, read before it shows** (as built). Visitors send ideas from `/propose`; the maker approves each in the Content tab, under Ideas, sets its status and writes a reply. Nothing to change.
- **Only the maker posts them; visitors vote.** For a roadmap or a shortlist the maker writes:
  - Delete `pages/propose.liquid`, `pages/mine.liquid`, `parts/propose-form.liquid`, `parts/propose-bar.liquid`, `parts/private-link.liquid`, `fragments/proposed.liquid`, `fragments/similar.liquid`, `server/propose.ts`, `server/lib/links.ts`, `server/lib/mail.ts`, `data/navigation/propose.md`; remove `@get-spaka/email` from `package.json`, the Propose an idea button from `parts/header.liquid`, the `{% render 'propose-bar' %}` lines from the pages, and the line on reading in the counting rule.
  - Add a migration that drops `links` (`DROP TABLE links;`), and remove its rows from the seeds.
  - The maker adds ideas in the Content tab, under Ideas. In the empty board of `parts/board.liquid`, "Propose the first one" becomes "The first ideas show here soon."
  - Remove the tests that propose from `tests/board.test.ts`.

#### How are the ideas sorted at first?

- **Most votes** (as built).
- **Newest.** In `server/lib/board.ts`, `sortOf` gives `"votes"` only for `"votes"` and `"new"` otherwise; in `parts/board.liquid`, `parts/sort-menu.liquid` and `parts/chip.liquid`'s links, `sort=votes` is the one kept in the address and `sort=new` the one left out.

#### Do visitors see the counts before voting?

- **Yes** (as built).
- **After they vote**, so the first votes don't steer the rest. In `parts/vote.liquid`, show the count only when `idea.counted`: the button shows its chevron alone until this browser has voted; the line "41 neighbors want this" too. The chips' counts stay.

### An idea (`/idea`)

The chosen idea alone, as in the board's detail, for a shared link or a phone: "‹ All ideas", the status and who proposed it, the title and details, the vote button, the reply and the ladder. An id the board doesn't have says the idea isn't on the board.

When removed: delete `pages/idea.liquid` and `fragments/idea.liquid`; in `parts/idea-row.liquid`, the phone's link opens `/?idea=<id>` like the computer's, and `parts/board.liquid` shows the detail under the list on a phone (remove `max-lg:hidden` from its section).

### Propose an idea (`/propose`)

The form in the detail's place, the list still on the left from `lg`: the idea in a line, the ideas on the board that share its words as it is typed ("Is it one of these? Vote for it instead."), details, a first name and an e-mail, both optional, the e-mail never shown. Sent, a success badge, thanks and the private link to keep.

When removed: as "Only the maker posts them" under Home.

### Your idea (`/mine`)

The private link's page: the idea as it was sent, "Waiting to be read", until the maker approves it; then its status, reply and ladder as on the board. A link that matches nothing says so, and where to write.

When removed: with the e-mail to the author. Delete `pages/mine.liquid`, `parts/private-link.liquid`, `server/idea.ts`'s `token` (and `server/lib/links.ts` with the `links` table, by a migration that drops it), the e-mail field of `parts/propose-form.liquid` and `thanks` in `server/lib/mail.ts`; `fragments/proposed.liquid` thanks without a link.
