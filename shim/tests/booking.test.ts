import { site } from "@spaka/test";
import { describe, expect, test } from "vitest";

// One after the other, on one database made by the migrations and the seeds
// (server/seeds/0001-week.sql): seven appointments over the coming week, and
// one about three hours away whose private link is `example-soon-link`. The
// tests find their times on the pages, as a visitor does, so they hold
// whatever the day they run: the booking panel's calendar (data-date,
// data-day, data-free) and the chosen day's free times (data-start).

/** The studio's zone (data/booking-rules), and its phone (data/studio). */
const ZONE = "America/Denver";
const PHONE = "(970) 555-0148";
const STUDIO_MAIL = "ines@truelinebikefit.com";

type Cell = { date: string; kind: string; free: number; today: boolean };

/** The days of a month's calendar on a page: each one's date, kind and free times (the preview adds attributes of its own to tags). */
function cells(html: string): Cell[] {
  return [...html.matchAll(/<a\b[^>]*\bdata-date="[^"]+"[^>]*>/g)].map(([tag]) => ({
    date: /data-date="([^"]+)"/.exec(tag)![1]!,
    kind: /data-day="([^"]+)"/.exec(tag)![1]!,
    free: Number(/data-free="(\d+)"/.exec(tag)![1]),
    today: /\bdata-today\b/.test(tag),
  }));
}

/** The starts a page offers: the booking panel's free times, or the radios of a time taken meanwhile. */
const startsIn = (html: string) => [...html.matchAll(/\bdata-start="([^"]+)"/g)].map((m) => m[1]!);

/** A service's month in the booking panel (the first open when none), and the month after it. */
async function month(service: string, which?: string) {
  const page = await site.page(`/?service=${service}${which ? `&month=${which}` : ""}`);
  expect(page.status).toBe(200);
  const next = /<a\b[^>]*\bdata-month="([\d-]+)"/.exec(page.text)?.[1];
  return { html: page.text, cells: cells(page.text), next };
}

/** Every day of the months a service is open for, from today. */
async function calendar(service: string) {
  const all: Cell[] = [];
  let which: string | undefined;
  for (let i = 0; i < 4; i++) {
    const one = await month(service, which);
    all.push(...one.cells);
    which = one.next;
    if (!which) break;
  }
  return all;
}

/** One day of a service in the booking panel: its kind, the starts it offers, its ruler. */
async function day(service: string, date: string) {
  const page = await site.page(`/?service=${service}&day=${date}`);
  expect(page.status).toBe(200);
  return { html: page.text, starts: startsIn(page.text).filter((s) => s.startsWith(`${date}T`)) };
}

/** The days with a free time for a service, in order. */
const openDays = async (service: string) => (await calendar(service)).filter((c) => c.free > 0).map((c) => c.date);

/** The first starts a service offers, from its first open days. */
async function firstStarts(service: string, days = 2) {
  const starts: string[] = [];
  for (const date of (await openDays(service)).slice(0, days)) starts.push(...(await day(service, date)).starts);
  return starts;
}

const offered = async (service: string, start: string) =>
  (await day(service, start.slice(0, 10))).starts.includes(start);

/** A day so many days after another. */
const addDays = (date: string, n: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** The private link's token in an answer. */
const tokenIn = (html: string) => /href="\/appointment\?t=([\w-]+)"/.exec(html)?.[1];

/** A wall time in the studio's zone as an instant, written as a calendar file writes it (20261208T170000Z). */
function utcStamp(key: string): string {
  const [date, time] = key.split("T") as [string, string];
  const wall = Date.UTC(
    +date.slice(0, 4),
    +date.slice(5, 7) - 1,
    +date.slice(8, 10),
    +time.slice(0, 2),
    +time.slice(3, 5),
  );
  const shown = (at: number) => {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat("en-US", {
        timeZone: ZONE,
        hourCycle: "h23",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
        .formatToParts(at)
        .map((x) => [x.type, x.value]),
    );
    return Date.UTC(+p.year!, +p.month! - 1, +p.day!, +p.hour!, +p.minute!);
  };
  const at = wall + (wall - shown(wall));
  return new Date(at)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

const mailsTo = async (to: string, subject: string) =>
  (await site.mails()).filter((m) => m.to.includes(to) && m.subject.startsWith(subject));

/** What the tests booked and still hold, for the reminder and the calendar file. */
const booked: { start: string; token: string; service: string; email: string }[] = [];
let priya = { token: "", start: "" };

describe("booking with one person", () => {
  test("the site opens full: four services, a day's free times, and days with taken spans", async () => {
    const home = await site.page("/");
    expect(home.status).toBe(200);
    for (const name of ["Full fit", "Fit check", "Cleat setup", "Bike-buying consult"])
      expect(home.text).toContain(name);
    expect(startsIn(home.text).length).toBeGreaterThan(0);
    const days = (await openDays("full-fit")).slice(0, 8);
    expect(days.length).toBeGreaterThan(0);
    let taken = false;
    for (const date of days) if ((await day("full-fit", date)).html.includes('data-kind="taken"')) taken = true;
    expect(taken).toBe(true);
  });

  test("a full fit is booked: its time leaves the week, and its private link opens it", async () => {
    const start = startsIn((await site.page("/?service=full-fit")).text)[0]!;
    const sent = await site.as("priya").send("book", {
      service: "full-fit",
      start,
      name: "Priya Raman",
      email: "priya@example.com",
      phone: "(970) 555-0190",
      note: "Left knee hurts on long climbs.",
    });
    expect(sent.status).toBe(200);
    expect(sent.text).toContain("Booked");
    expect(sent.text).toContain("See you");
    expect(sent.text).toContain("Keep this link");
    const token = tokenIn(sent.text);
    expect(token).toBeTruthy();
    priya = { token: token!, start };

    // Its two hours and the quarter after are held: neither it nor a shorter service starts in them.
    expect(await offered("full-fit", start)).toBe(false);
    expect(await offered("cleat-setup", start)).toBe(false);

    const page = await site.page(`/appointment?t=${token}`);
    expect(page.status).toBe(200);
    expect(page.text).toContain("Your full fit,");
    expect(page.text).toContain("Move it");
    expect(page.text).toContain("Cancel it");
    expect((await site.page("/appointment?t=no-such-link")).text).toContain("doesn't match a booking");
  });

  test.runIf(site.keepsMail)("the booking sends Priya her confirmation with the link, and Ines a notice", async () => {
    const [confirmation] = await mailsTo("priya@example.com", "Your full fit,");
    expect(confirmation?.text).toContain(`/appointment?t=${priya.token}`);
    expect(confirmation?.text).toContain(".ics");
    expect(confirmation?.replyTo).toBe(STUDIO_MAIL);
    const [notice] = await mailsTo(STUDIO_MAIL, "New booking: Priya Raman");
    expect(notice?.text).toContain("Left knee hurts on long climbs.");
    expect(notice?.replyTo).toBe("priya@example.com");
  });

  test("two people send the same time at once: one gets it, the other is shown the day again", async () => {
    const start = (await firstStarts("fit-check", 1))[0]!;
    const answers = await Promise.all(
      ["Tom Okafor", "Alba Romero"].map((name) =>
        site.as(name).send("book", {
          service: "fit-check",
          start,
          name,
          email: `${name.split(" ")[0]!.toLowerCase()}@example.com`,
        }),
      ),
    );
    expect(answers.map((a) => a.status)).toEqual([200, 200]);
    const won = answers.filter((a) => a.text.includes("Keep this link"));
    const lost = answers.filter((a) => a.text.includes("a moment ago"));
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect(lost[0]!.text).toContain("data-ruler");
    expect(startsIn(lost[0]!.text).length).toBeGreaterThan(0);
    expect(startsIn(lost[0]!.text)).not.toContain(start);
    expect(await offered("fit-check", start)).toBe(false);
    const email = won[0] === answers[0] ? "tom@example.com" : "alba@example.com";
    booked.push({ start, token: tokenIn(won[0]!.text)!, service: "fit-check", email });
  });

  test("a full fit that would run into the next appointment is refused", async () => {
    // A time a short service can take but a full fit cannot: the full fit runs into a held span, or past the close.
    const candidates: string[] = [];
    for (const date of (await openDays("cleat-setup")).slice(0, 6)) {
      const long = new Set((await day("full-fit", date)).starts);
      candidates.push(...(await day("cleat-setup", date)).starts.filter((s) => !long.has(s)));
    }
    let refused: string | undefined;
    for (const [i, start] of candidates.slice(0, 24).entries()) {
      const sent = await site.as(`overlap-${i}`).send("book", {
        service: "full-fit",
        start,
        name: "Dana Whitlock",
        email: "dana@example.com",
      });
      expect(sent.text).not.toContain("Keep this link");
      if (sent.text.includes("would run into the next appointment")) {
        expect(sent.status).toBe(200);
        refused = start;
        break;
      }
      expect(sent.status).toBe(422);
    }
    expect(refused).toBeTruthy();
    expect(await offered("full-fit", refused!)).toBe(false);
  });

  test("Priya moves her fit: the old time is free again, the new one taken", async () => {
    const moveTo = (await firstStarts("full-fit")).find((s) => s !== priya.start)!;
    const sent = await site.as("priya").send("move", { t: priya.token, start: moveTo });
    expect(sent.status).toBe(200);
    expect(sent.text).toContain("Moved");
    expect(await offered("full-fit", moveTo)).toBe(false);
    expect(await offered("full-fit", priya.start)).toBe(true);
    const was = priya.start;
    priya.start = moveTo;
    if (site.keepsMail) {
      expect(await mailsTo("priya@example.com", "Moved: your full fit is now")).toHaveLength(1);
      expect(await mailsTo(STUDIO_MAIL, "Moved: Priya Raman")).toHaveLength(1);
    }
    expect(was).not.toBe(moveTo);
  });

  test("Priya cancels: the time is free, and the link says it was canceled", async () => {
    const sent = await site.as("priya").send("cancel", { t: priya.token });
    expect(sent.status).toBe(200);
    expect(sent.text).toContain("Canceled");
    expect(await offered("full-fit", priya.start)).toBe(true);
    expect((await site.page(`/appointment?t=${priya.token}`)).text).toContain("was canceled");
    expect((await site.as("priya").send("cancel", { t: priya.token })).status).toBe(422);
    if (site.keepsMail) {
      expect(await mailsTo("priya@example.com", "Canceled: your full fit")).toHaveLength(1);
      expect(await mailsTo(STUDIO_MAIL, "Canceled: Priya Raman")).toHaveLength(1);
    }
    const ics = await site.page(`/_server/calendar/${priya.token}.ics`);
    expect(ics.status).toBe(410);
  });

  test("past the cutoff, a move or a cancel is refused with the phone number", async () => {
    const start = (await firstStarts("fit-check", 1))[0]!;
    const moved = await site.as("late").send("move", { t: "example-soon-link", start });
    expect(moved.status).toBe(422);
    expect(moved.text).toContain(PHONE);
    const canceled = await site.as("late").send("cancel", { t: "example-soon-link" });
    expect(canceled.status).toBe(422);
    expect(canceled.text).toContain(PHONE);
  });

  test("the calendar file is one event at the right time in the studio's zone, with the address", async () => {
    const one = booked[0]!;
    const ics = await site.page(`/_server/calendar/${one.token}.ics`);
    expect(ics.status).toBe(200);
    expect(ics.headers.get("content-type")).toContain("text/calendar");
    expect(ics.text.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(ics.text).toContain(`DTSTART:${utcStamp(one.start)}`);
    expect(ics.text.replace(/\r?\n /g, "")).toContain("214 Pine Street");
    expect((await site.page("/_server/calendar/no-such-link.ics")).status).toBe(404);
  });

  test("a day off shows its note and no time, and names the next free time", async (ctx) => {
    const all = await calendar("fit-check");
    const off = all.filter((c) => c.kind === "off");
    if (!off.length) ctx.skip(); // No time off in the weeks open now: data/time-off's dates have passed.
    const open = all.filter((c) => c.free > 0).map((c) => c.date);
    let named = false;
    for (const cell of off.slice(0, 4)) {
      const shown = await day("fit-check", cell.date);
      expect(shown.starts).toHaveLength(0);
      expect(shown.html).toContain("data-nothing");
      expect(shown.html).toMatch(/Closed for the holidays\.|At a fitting course/);
      if (open.some((d) => d > cell.date)) {
        expect(shown.html).toContain("The next free time is");
        named = true;
      }
    }
    if (open.some((d) => d > off[0]!.date)) expect(named).toBe(true);
  });

  test("the reminder goes once to each of tomorrow's appointments, none to a canceled one", async () => {
    const today = (await month("fit-check")).cells.find((c) => c.today)!.date;
    const tomorrow = addDays(today, 1);
    const free = (await day("fit-check", tomorrow)).starts[0];
    if (free) {
      const sent = await site.as("jules").send("book", {
        service: "fit-check",
        start: free,
        name: "Jules Hartman",
        email: "jules@example.com",
      });
      expect(sent.text).toContain("Keep this link");
      booked.push({ start: free, token: tokenIn(sent.text)!, service: "fit-check", email: "jules@example.com" });
    }
    const expected = booked.filter((b) => b.start.startsWith(`${tomorrow}T`));
    await site.task("remind");
    await site.task("remind");
    if (site.keepsMail) {
      const reminders = (await site.mails()).filter((m) => m.subject.startsWith("Tomorrow:"));
      expect(reminders).toHaveLength(expected.length);
      for (const b of expected)
        expect(reminders.some((m) => m.to.includes(b.email) && m.text?.includes(b.token))).toBe(true);
      expect(reminders.some((m) => m.to.includes("priya@example.com"))).toBe(false);
    }
  });

  test("a visitor who sends a sixth time in ten minutes is stopped, and the next visitor is not", async () => {
    const eager = site.as("eager");
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) statuses.push((await eager.send("book", { service: "fit-check" })).status);
    expect(statuses).toEqual([422, 422, 422, 422, 422, 429]);
    expect((await site.as("calm").send("book", { service: "fit-check" })).status).toBe(422);
  });
});
