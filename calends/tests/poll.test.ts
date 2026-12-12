// Calends' tests, played by `pnpm template:test` in Spaka's preview, the Node
// export and the Cloudflare export, one after the other on one database made
// by the migrations and the seeds. The seeds give the January poll nine
// answers: Thursday the 14th leads with 8 of 9 (6 yes, 2 if need be),
// Thursday the 21st follows with 7 (5 yes, 2 if need be). The December poll's
// date is chosen and not yet announced; two of its seven answers left an
// e-mail.
import { site } from "@spaka/test";
import { beforeAll, describe, expect, test } from "vitest";

/** December 28 in Tucson: the January poll is open until the end of January 7. */
const OPEN = "2026-12-28T10:20:00-07:00";
/** January 8, just after midnight in Tucson: answers have closed. */
const CLOSED = "2027-01-08T00:05:00-07:00";

const DATES = ["2027-01-14 19:00", "2027-01-19 19:00", "2027-01-21 19:00", "2027-01-23 16:00", "2027-01-28 19:00"];
type Mark = "yes" | "maybe" | "no";
const field = (option: string) => `mark-${option.replace(" ", "T").replace(":", "-")}`;

/** An answer to the January poll, sent by its own visitor: a mark for each date, in order. */
async function answer(name: string, marks: Mark[], extra: Record<string, string> = {}) {
  const fields: Record<string, string> = { poll: "january-meeting", name, ...extra };
  DATES.forEach((d, i) => {
    if (marks[i]) fields[field(d)] = marks[i]!;
  });
  const sent = await site.as(name.toLowerCase()).send("answer", fields);
  return { status: sent.status, text: read(sent.text), token: /\/answer\?t=([\w-]+)/.exec(sent.text)?.[1] };
}

/** A day's cell in the month: its shade, its count, whether it leads. */
function cell(html: string, date: string) {
  const tag = new RegExp(`<a\\b[^>]*\\bdata-date="${date}"[^>]*>`).exec(html)?.[0] ?? "";
  return {
    step: /data-step="([^"]+)"/.exec(tag)?.[1],
    can: Number(/data-can="(\d+)"/.exec(tag)?.[1]),
    total: Number(/data-total="(\d+)"/.exec(tag)?.[1]),
    lead: /\bdata-lead\b/.test(tag),
    chosen: /\bdata-chosen\b/.test(tag),
  };
}

/** A page's text with its entities read, as a visitor reads it. */
const read = (html: string) =>
  html
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
const page = async (address: string) => {
  const got = await site.page(address);
  return { status: got.status, text: read(got.text) };
};
const home = async () => (await page("/")).text;
const mailsTo = async (address: string) => (await site.mails()).filter((m) => m.to.includes(address));

beforeAll(async () => {
  await site.clock(OPEN);
});

describe("the poll opens full, from the seeds", () => {
  test("the month shades the five dates by how many can come and rings the 14th", async () => {
    const got = await page("/");
    expect(got.status).toBe(200);
    const html = got.text;
    expect(html).toContain("Which evening for Middlemarch?");
    expect(html).toContain("Thursday the 14th suits the most: 8 of 9 can come, 2 of them if need be. 1 can't.");
    expect(cell(html, "2027-01-14")).toMatchObject({ step: "3", can: 8, total: 9, lead: true });
    expect(cell(html, "2027-01-21")).toMatchObject({ step: "3", can: 7, lead: false });
    expect(cell(html, "2027-01-19")).toMatchObject({ step: "2", can: 4 });
    expect(cell(html, "2027-01-23")).toMatchObject({ step: "1", can: 2 });
    expect(cell(html, "2027-01-28")).toMatchObject({ step: "2", can: 6 });
    // Each day's name says it in words.
    expect(html).toContain('aria-label="Thursday, January 14: 8 of 9 can come, leading"');
    // The 7 pm and the Saturday's 4.
    expect(html).toContain("7 pm at Café Ocotillo, Saturday at 4");
    // The panel shows the leading date, who said what, and the notes.
    expect(html).toContain("Leading");
    expect(html).toContain("Can do the 14th if I leave work early.");
    expect(html).toContain('hx-post="/_server/answer"');
    // The December poll, chosen, is listed under the month.
    expect(html).toContain('href="/polls/december-meeting"');
  });

  test("a date asked for in the address opens its panel", async () => {
    const html = (await page("/?date=2027-01-21")).text;
    expect(html).toMatch(/id="date-top"[\s\S]*Thursday, January 21/);
    expect(html).toMatch(/data-row="2027-01-21" data-selected/);
  });

  test("the December poll's page announces its date with Add to my calendar", async () => {
    const december = await page("/polls/december-meeting");
    expect(december.status).toBe(200);
    expect(december.text).toContain("We're meeting Thursday, December 10 at 7 pm, at Café Ocotillo.");
    expect(december.text).toContain('href="/_server/calendar/december-meeting.ics"');
    expect(cell(december.text, "2026-12-10")).toMatchObject({ chosen: true });
    // Answers are closed: no form posts.
    expect(december.text).not.toContain('hx-post="/_server/answer"');
  });
});

let hanna: string | undefined;

describe("answering", () => {
  test("an answer moves the counts, shows the private link and is e-mailed it", async () => {
    const sent = await answer("Hanna", ["no", "yes", "yes", "no", "maybe"], {
      email: "hanna@example.com",
      note: "Any Thursday but the 14th.",
    });
    expect(sent.status).toBe(200);
    expect(sent.text).toContain("Thanks, Hanna.");
    expect(sent.token).toBeTruthy();
    hanna = sent.token;
    // The month swapped with the answer: the 21st now level with the 14th, 8 each, both ringed.
    expect(sent.text).toContain("Level: Thursday the 14th and Thursday the 21st, 8 each.");
    const html = await home();
    expect(cell(html, "2027-01-14")).toMatchObject({ can: 8, total: 10, lead: true });
    expect(cell(html, "2027-01-21")).toMatchObject({ can: 8, total: 10, lead: true });
    expect(html).toContain("Any Thursday but the 14th.");
  });

  test.runIf(site.keepsMail)("the private link is e-mailed to the address left, and to no one else", async () => {
    const mails = await mailsTo("hanna@example.com");
    expect(mails).toHaveLength(1);
    expect(mails[0]!.text).toContain(`/answer?t=${hanna}`);
  });

  test("a mark missing for a date says which, and keeps nothing", async () => {
    const sent = await answer("Ivo", ["yes", "yes", "", "yes", "yes"] as Mark[]);
    expect(sent.status).toBe(422);
    expect(sent.text).toContain("Choose yes, if need be or no for Thursday the 21st.");
    expect(cell(await home(), "2027-01-19").total).toBe(10);
  });

  test("a first name is needed, and an e-mail that isn't one is refused", async () => {
    const sent = await answer("", ["yes", "yes", "yes", "yes", "yes"]);
    expect(sent.status).toBe(422);
    expect(sent.text).toContain("Write your first name");
    const bad = await answer("Jo", ["yes", "yes", "yes", "yes", "yes"], { email: "jo-at-home" });
    expect(bad.status).toBe(422);
    expect(bad.text).toContain("doesn't look right");
  });

  test("two answers at once are both kept and both counted", async () => {
    const [a, b] = await Promise.all([
      answer("Kim", ["no", "no", "yes", "no", "no"]),
      answer("Lou", ["no", "no", "maybe", "no", "no"]),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    const html = await home();
    // The 21st: 8 + 2 = 10 of 12, ahead of the 14th's 8 of 12.
    expect(cell(html, "2027-01-21")).toMatchObject({ can: 10, total: 12, lead: true });
    expect(cell(html, "2027-01-14")).toMatchObject({ can: 8, total: 12, lead: false });
    expect(html).toContain("Thursday the 21st suits the most: 10 of 12 can come, 3 of them if need be. 2 can't.");
  });
});

describe("the private link", () => {
  test("opens the answer, its marks checked, and changes it", async () => {
    const got = await page(`/answer?t=${hanna}`);
    expect(got.status).toBe(200);
    expect(got.text).toContain("Your answer, Hanna");
    expect(got.text).toMatch(new RegExp(`name="${field(DATES[2]!)}" value="yes" checked`));
    expect(got.text).toContain('hx-post="/_server/change"');
    const changed = await site.as("hanna").send("change", {
      t: hanna!,
      name: "Hanna",
      ...Object.fromEntries(DATES.map((d) => [field(d), "no"])),
    });
    expect(changed.status).toBe(200);
    expect(read(changed.text)).toContain("Answer changed");
    const html = await home();
    expect(cell(html, "2027-01-21")).toMatchObject({ can: 9, total: 12 });
    expect(cell(html, "2027-01-19")).toMatchObject({ can: 4, total: 12 });
  });

  test("an unknown link opens nothing, and says so", async () => {
    const got = await page("/answer?t=not-a-real-link-123");
    expect(got.status).toBe(200);
    expect(got.text).toContain("This link doesn't match an answer");
    expect(got.text).not.toContain("Your answer,");
    const sent = await site.as("nobody").send("change", { t: "not-a-real-link-123", name: "X" });
    expect(sent.status).toBe(422);
  });
});

describe("the deadline", () => {
  test("after it, an answer is refused with the date answers closed, and the page shows no form", async () => {
    await site.clock(CLOSED);
    const sent = await answer("Max", ["yes", "yes", "yes", "yes", "yes"]);
    expect(sent.status).toBe(422);
    expect(sent.text).toContain("Answers closed on Thursday, January 7.");
    const changed = await site.as("hanna").send("change", {
      t: hanna!,
      name: "Hanna",
      ...Object.fromEntries(DATES.map((d) => [field(d), "yes"])),
    });
    expect(changed.status).toBe(422);
    const html = (await page("/polls/january-meeting")).text;
    expect(html).toContain("Answers closed on Thursday, January 7.");
    expect(html).not.toContain('hx-post="/_server/answer"');
    // The home page now shows the last poll whose date was chosen.
    expect(await home()).toContain("Which evening for The Remains of the Day?");
    await site.clock(OPEN);
  });
});

describe("the chosen date", () => {
  test("the announcer e-mails each address left once, then forgets them; a second run does nothing", async () => {
    await site.task("announce");
    await site.task("announce");
    // The announced poll still shows its date; what was sent is read from the kept e-mails below.
    expect((await page("/polls/december-meeting")).text).toContain("We're meeting Thursday, December 10");
  });

  test.runIf(site.keepsMail)("the date's e-mail says when and where, with the calendar file", async () => {
    const mails = await mailsTo("june@example.com");
    expect(mails).toHaveLength(1);
    expect(mails[0]!.subject).toContain("Thursday, December 10 at 7 pm");
    expect(mails[0]!.text).toContain("We're meeting Thursday, December 10 at 7 pm at Café Ocotillo");
    expect(mails[0]!.text).toContain("/_server/calendar/december-meeting.ics");
    expect(await mailsTo("carlos@example.com")).toHaveLength(1);
  });

  test("the calendar file is one event at 7 pm in Tucson, at the café", async () => {
    const ics = await page("/_server/calendar/december-meeting.ics");
    expect(ics.status).toBe(200);
    // 7 pm in Tucson (UTC-7, no daylight saving) is 2 am UTC the next day.
    expect(ics.text).toContain("DTSTART:20261211T020000Z");
    expect(ics.text).toContain("DTEND:20261211T040000Z");
    expect(ics.text).toContain("LOCATION:Café Ocotillo\\, 416 N 4th Avenue");
    expect(ics.text.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    const none = await page("/_server/calendar/january-meeting.ics");
    expect(none.status).toBe(404);
  });
});

describe("the limit", () => {
  test("one visitor answering too often is stopped; the next visitor is not", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      const sent = await site.as("flood").send("answer", {
        poll: "january-meeting",
        name: `Guest ${i}`,
        ...Object.fromEntries(DATES.map((d) => [field(d), "maybe"])),
      });
      statuses.push(sent.status);
    }
    expect(statuses).toEqual([...Array(10).fill(200), 429]);
    expect((await answer("Nell", ["yes", "no", "no", "no", "no"])).status).toBe(200);
  });
});

describe("what a visitor types", () => {
  test("shows as text, on the answer and to every later visitor", async () => {
    await site.clock(OPEN);
    const marked = "<img src=x onerror=alert(1)>";
    const sent = await site.as("marked").send("answer", {
      poll: "january-meeting",
      name: marked,
      note: "<b>Thursdays</b>",
      email: 'a"b@example.com',
      url: "/\t/elsewhere.example",
      ...Object.fromEntries(DATES.map((d) => [field(d), "yes"])),
    });
    expect(sent.status).toBe(200);
    const token = /\/answer\?t=([\w-]+)/.exec(sent.text)?.[1];
    expect(token).toBeTruthy();
    const scripted = await site.as("scripted").send("answer", {
      poll: "january-meeting",
      name: "Script",
      url: "javascript:alert(1)//",
      ...Object.fromEntries(DATES.map((d) => [field(d), "yes"])),
    });
    expect(scripted.status).toBe(200);
    const panel = await site.page("/?date=2027-01-14");
    const mine = await site.page(`/answer?t=${token}`);
    expect([panel.status, mine.status]).toEqual([200, 200]);
    for (const html of [sent.text, scripted.text, panel.text, mine.text]) {
      expect(html).not.toContain("<img src=x");
      expect(html).not.toContain("<b>Thursdays</b>");
      expect(html).not.toContain('a"b@');
      expect(html).not.toContain("elsewhere.example");
      expect(html).not.toContain("javascript:");
    }
    expect((await site.page("/?date=2027-01-14")).text).toContain("&lt;b&gt;Thursdays&lt;/b&gt;");
  });
});
