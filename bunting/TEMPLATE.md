# Bunting

Bunting is an app: a sign-up sheet, laid out as an event page. A visitor sees the event on the left (its date, its place, a tally of what is taken) and the sheet on the right: what it needs, in groups of rows (shifts, things to bring, setting up), each with a meter, its count and the first names of who is in. **Take it** opens the row in place with two fields, and the row fills without leaving the page. Each person gets one private link, for all their rows, to step out of any of them; the row then says "1 spot open again" until someone takes it. It was written for the Maple Street Block Party in Bloomington, Indiana, organized by a neighbor with eleven rows and 37 spots. It suits any event that needs hands and things brought: a festival's volunteers, a school fair, a potluck, a club's cleanup day, carpools to a game, a meal train, an association's office hours. Keep the event's column and its tally of pennants, the grouped rows with their meters and first names, Take it in place and the private link. Rewrite the event, the groups, the rows and how many each needs.

**It needs a server.** Taking a spot, the private link, stepping out and the reminder run as server modules, so the site is published on Spaka's hosting, a Node server or Cloudflare. A static export shows the sheet but cannot take a spot. Tell the maker before building.

**It works with no secret.** The e-mails (you're in, with the private link; the reminder the day before; the notice to the organizer for each take and step-out) go once the maker sets up the e-mail plugin with Resend or Postmark. Until then the answer in the row shows the private link, and says it is the only copy; in the preview every e-mail is kept and shown in the Content tab, never sent.

## How it is made

- **The app bar and the footer, on every page.**
  - The app bar (`parts/header.liquid`) holds the mark (three pennants on the accent), the party's name (its short name and the date on a phone), the organizer and where they live, **My spots** (a popover saying the link is in the e-mail) and the light/dark menu, kept in the visitor's browser.
  - The footer (`parts/footer.liquid`) is one muted line: what the e-mail is for, and a link to write to the organizer.
- **Authored datasources.**
  - `party`, one record: `name`, `short_name` (on a phone), `date`, `starts` and `ends` (`14:00`), `place`, `town`, `organizer`, `organizer_address` (or their role), the `email` where notices go, `timezone` (`America/Indiana/Indianapolis`), and the organizer's note as its body.
  - `groups`: the groups of the sheet, by their `label`, in their `order`.
  - `needs`: the rows, each with its `label`, its `group` (one of the groups' ids), its `time` as people read it ("2 – 3 pm", or none for a thing to bring), `starts` (`14:00`, optional), `how_many`, and, for a thing to bring, `asks_note` and an `example` note ("Lemon bars, nut-free"). Their `order` is the sheet's.
  - `navigation`: one link to the sheet, which no page shows; the app bar has no navigation.
- **Collected datasource `signups`.** First name, e-mail, `need` (the row's id, given by the action; a choice of the rows' ids) and what they'll bring, as its body. A maker's field, `status` (in, stepped-out). The organizer reads them in the Content tab and exports them as a CSV.
- **The site's own tables** (`server/migrations/`): `takes` (each row's spots taken, its cap and the spots given back), `links` (one private link per e-mail), `reminded` and `stepped`.
- **The server modules (`server/`).**
  - `sheet.ts`, a `load`: `{% load sheet show: params.show, t: params.t, take: params.take %}` gives the party, the groups and their rows with their counts and first names, the tally, and the row opened.
  - `take.ts`, an `action` (a row's fields): takes a spot in one SQL statement that never passes the row's cap, adds the record, makes the e-mail's private link the first time, sends the e-mails. Its answer is `fragments/taken.liquid`: the row, the tally and the group's head.
  - `mine.ts`, a `load` for `/mine?t=<token>`.
  - `step-out.ts`, an `action` (the private link's page): gives the spot back, sets the record to stepped-out, tells the organizer. Its answer is `fragments/stepped-out.liquid`.
  - `remind.ts`, a `task` each hour: from 18:00 the day before at the party's place, one e-mail per person with all their rows, once.
  - `server/lib/` holds what they share: the sheet's state, the links, the e-mails, the party's clock.
- **The sheet** (`parts/sheet.liquid`): the segments All, Still open and Mine (links, swapped in place by htmx), the privacy line, then each group's head (`parts/group-head.liquid`) and rows (`parts/row.liquid`, `parts/people.liquid`, `parts/take-form.liquid`).
- **The tally** (`parts/tally.liquid`): the spots taken and one pennant per row, filled once its row is full.
- **Every page reads well when a load answers nothing** (a static export, a check): the sheet then shows the rows from their records, every spot free.

## When adapting

- **The examples are the maker's.** The seeds (`server/seeds/0001-sheet.sql`: the spots taken in each row, two private links) and the test records (`.spaka/test-records/signups/`) are Maple Street's, and their counts agree: a row's `taken` in the seeds is the number of its test records. Replace them together with rows and first names from the maker's event, keeping a few rows full and the rest part-taken, one row no one has taken (it opens first), and one person in two rows; then call reset_database.
- **The event** is `data/party/`, renamed after it: its name and short name, date and hours, place and town, organizer, e-mail, and the note. Ask for the date and the e-mail where notices go; never invent a real address. Set `timezone` to where it happens.
- **The rows** are `data/needs/` and their groups `data/groups/`, each with `order` in its `_datasource.yaml`. A new row's id goes in the `choices` of `need` in `data/signups/_datasource.yaml`, and a new group's in the `choices` of `group` in `data/needs/_datasource.yaml`. A row's `how_many` can change later: its cap follows the record.
- **The words of a block party** ("Lemonade stand", "Bring a chair; we've got the music.", "Thank you, neighbors.", "pitching in") are in `data/`, `parts/sheet-empty.liquid`, `parts/row.liquid` and `server/lib/mail.ts`. Rewrite them for the maker's event.
- **The e-mails** are written in `server/lib/mail.ts`, in the organizer's voice. They go once the maker sets up the e-mail plugin with Resend or Postmark (its page in the app); suggest it when the maker asks how people get their link or the reminder.
- **The reminder's hour** is `REMIND_AT` in `server/remind.ts`, 18:00 the day before.
- **Stepping out by hand.** A sign-up the organizer sets to stepped-out in the Content tab does not give its spot back: the person's private link (in the organizer's notice) does. Tell the maker so.

## Pages

### Home (`/`)

The event on the left (the date tile, the title, when and where, the tally of pennants, the organizer's note) beside the sheet: All, Still open and Mine, then the groups of rows with their meters, counts and first names, Take it, or Full. Take it opens the row in place with its fields; the answer says "You're in" and, the first time, gives the private link. On a phone, one column: the title, the date and place, the tally, the sheet, then the note.

#### What does the sheet show of people?

- **First names** (as built): the initials and "Lena, Omar & 2 more" in each row; e-mails never show.
- **Counts only:** in `parts/row.liquid`, leave out the render of `people` and keep the count; remove the line "First names only · emails stay with …" from `parts/sheet.liquid` (keep "emails stay with …"). The e-mails stay private as ever.

#### Is it one day or several?

- **One day** (as built): the party's date and hours in `data/party/`.
- **Several dates:**
  - Add a `date` field (kind date) to `data/needs/_datasource.yaml` and to each row; group the rows by date in `server/lib/sheet.ts` (`snapshot` builds `groups`: make one group per date, its label "Saturday, May 22", or a group per date and kind).
  - In `server/remind.ts`, remind each person the day before each of their dates, keyed by e-mail and date in `reminded` (a new migration adding a `date` column and a primary key on both).
  - The event's column shows the first and last dates ("May 22 – 23") in `parts/event.liquid`, and the reminder's e-mail lists each date's rows.

#### Can people step out themselves?

- **Yes, by their link** (as built): one private link per e-mail, the row opens again.
- **They write to the organizer:** delete `pages/mine.liquid`, `server/mine.ts`, `server/step-out.ts`, `fragments/stepped-out.liquid`, `parts/spot.liquid` and `parts/private-link.liquid`'s render in `parts/row.liquid`; remove **My spots** from `parts/header.liquid` and the Mine segment from `parts/sheet.liquid` (and `show == "mine"` from `server/sheet.ts`); in `server/lib/mail.ts`, replace the link's lines with "Plans change? Reply to this e-mail."; the footer's line says "Can't make it? Write to …". The organizer frees a spot by lowering `taken` with the agent's help, or by raising the row's `how_many`.

### Your spots (`/mine`)

The private link's page: the event's column, then "Hi Sam. You're down for:" and each row taken with that e-mail, what they said they'd bring, and Step out, asked again in the row. A spot stepped out of says "You stepped out." and its row opens again on the sheet. Once the party has started, stepping out is closed. A link it does not know opens nothing and says so; with no link, it says where to find it.

When removed: follow "They write to the organizer" above.
