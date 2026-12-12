// Dowel's tests, played by `pnpm template:test` in Spaka's preview, the Node
// export and the Cloudflare export, one after the other on one database made
// by the migrations and the seeds. The seeds give December 12 its places
// (23 of 24 bringing, 8 of 8 fixing with two people waiting) and January 9
// its own (9 of 24, 3 of 8). The test records (Dana, Marcus, Sam, Priya,
// Grace…) exist in the preview alone, so the tests that open them run there;
// the others make their own registrations on January 9.
import { site } from "@spaka/test";
import { beforeAll, describe, expect, test } from "vitest";

const inPreview = site.place === "preview";
/** Tuesday before December 12, mid-morning: every session ahead is open. */
const TUESDAY = "2026-12-08T10:20:00-05:00";
/** Friday January 8, past 18:00: January 9's waiting list has stopped, the reminders are due. */
const FRIDAY_EVENING = "2027-01-08T18:20:00-05:00";

/** A registration's answer, with who sent it: the answer alone never says who (the waiting list's shows the stack of first names). */
type Sent = { name: string; email: string; status: number; text: string; token?: string; calendar?: string };

/** A registration for January 9, sent by its own visitor. */
async function register(name: string, kind: "bringing" | "fixing", said = "Lamps and zippers."): Promise<Sent> {
  const email = `${name.split(" ")[0]!.toLowerCase()}@example.com`;
  const sent = await site.as(name).send("register", {
    session: "january-9",
    kind,
    name,
    email,
    [`answer-${kind}`]: said,
  });
  return {
    name,
    email,
    status: sent.status,
    text: sent.text,
    token: /\/registration\?t=([\w-]+)/.exec(sent.text)?.[1],
    calendar: /href="([^"]*\/_server\/calendar\/[^"]+\.ics)"/.exec(sent.text)?.[1],
  };
}

const cancel = (who: string, token: string | undefined) => site.as(who).send("cancel", { t: token ?? "" });
const linkPage = async (token: string | undefined) => (await site.page(`/registration?t=${token}`)).text;
const mailsTo = async (address: string) => (await site.mails()).filter((m) => m.to.includes(address));

beforeAll(async () => {
  await site.clock(TUESDAY);
});

describe("the pages open full, from the seeds", () => {
  test("the home opens on December 12, its last place marked and its fixers' waiting list", async () => {
    const home = await site.page("/");
    expect(home.status).toBe(200);
    expect(home.text).toContain("December 12");
    expect(home.text).toContain("23 of 24 taken");
    expect(home.text).toContain("1 place left");
    expect(home.text).toContain("2 waiting");
    expect(home.text).toContain("Winter coats, zippers and boots");
    // Each kind's count said in words, the chosen one's and the other's in the segmented control.
    expect(home.text).toContain("23 of 24 places taken.");
    expect(home.text).toContain("8 of 8 places taken, 2 waiting.");
    // Who runs it, from the event's record.
    expect(home.text).toContain("Rosa Delgado");
  });

  test.runIf(inPreview)("the people registered show by first name and initials, never a surname", async () => {
    const home = (await site.page("/")).text;
    // Dana Whitfield and Lena Okafor are the test records of December 12's 23 bringers.
    expect(home).toContain("Dana, Lena and 21 others");
    expect(home).toContain(">DW<");
    expect(home).not.toContain("Whitfield");
    expect(home).not.toContain("dana.whitfield@example.com");
  });

  test("a session's page has its places and its form", async () => {
    const page = await site.page("/sessions/january-9");
    expect(page.status).toBe(200);
    expect(page.text).toContain("9 of 24 taken");
    expect(page.text).toContain("3 of 8 places taken");
    expect(page.text).toContain('hx-post="/_server/register"');
    expect(page.text).toContain('name="answer-bringing"');
    // The other kind, asked for in the address: its own question.
    const fixing = await site.page("/sessions/january-9?kind=fixing");
    expect(fixing.text).toContain('name="answer-fixing"');
    expect(fixing.text).toContain("What can you fix?");
    // The session's program, its body.
    expect(page.text).toContain("Two sewing machines are set up by the window.");
  });

  test("a link it does not know opens nothing", async () => {
    expect(await linkPage("not-a-real-link")).toContain("This link opens nothing.");
    const sent = await cancel("nobody", "not-a-real-link");
    expect(sent.status).toBe(422);
    expect(sent.text).toContain("This link opens nothing.");
  });
});

describe("the seeds' people, in the preview", () => {
  test.runIf(inPreview)("Dana's private link opens her place and her code", async () => {
    const page = await linkPage("seed-dana-7b21");
    expect(page).toContain("See you Saturday, Dana.");
    expect(page).toContain("FIX-4F7Q");
    expect(page).toContain("A 1970s desk lamp");
  });

  test.runIf(inPreview)("Marcus cancels: Sam, first waiting, has his place, and Priya is now first", async () => {
    const sent = await cancel("Marcus Bell", "seed-marcus-58e0");
    expect(sent.status).toBe(200);
    expect(sent.text).toContain("You canceled this place. Thanks for freeing it.");
    expect(sent.text).toContain("has it now");
    expect(await linkPage("seed-sam-4e67")).toContain("See you Saturday, Sam.");
    expect(await linkPage("seed-priya-a2d8")).toContain("You're 1st on the waiting list.");
    // The count never dropped: still full, one waiting.
    expect((await site.page("/sessions/december-12")).text).toContain("1 waiting");
    const told = await site.mails();
    expect(told.find((m) => m.subject.startsWith("A place opened up"))?.to).toEqual(["sam.novak@example.com"]);
  });

  test.runIf(inPreview)("Grace came to November 14, which its page counts", async () => {
    expect(await linkPage("seed-grace-0d4c")).toContain("Thanks for coming, Grace.");
    const page = await site.page("/sessions/november-14");
    expect(page.text).toContain("This one is over.");
    expect(page.text).toContain("1 came");
  });
});

describe("registering for January 9", () => {
  let ana: Sent;
  const fixers: Sent[] = [];
  const waiting: Sent[] = [];
  let raceWinner: Sent;

  test("a registration takes a place and answers with a code and a private link", async () => {
    ana = await register("Ana Ruiz", "bringing", "A toaster that won't pop.");
    expect(ana.status).toBe(200);
    expect(ana.text).toContain("You're in, Ana.");
    expect(ana.text).toMatch(/FIX-[2-9A-HJ-NP-Z]{4}/);
    expect(ana.token).toBeTruthy();
    expect((await site.page("/sessions/january-9")).text).toContain("10 of 24 taken");
    const page = await linkPage(ana.token);
    expect(page).toContain("See you Saturday, Ana.");
    expect(page).toContain("A toaster that won");
  });

  test.runIf(inPreview)("Ana gets her code and her link by e-mail, and the organizer a notice", async () => {
    const [mail] = await mailsTo("ana@example.com");
    expect(mail?.subject).toBe("You're registered: Fix-it Saturday, January 9");
    expect(mail?.text).toContain(`/registration?t=${ana.token}`);
    const notices = await mailsTo("fixit@elmstreetlibrary.org");
    expect(notices.at(-1)?.text).toContain("Ana Ruiz <ana@example.com>");
  });

  test("a form missing what it needs is answered with what is missing", async () => {
    const sent = await site.as("Hal").send("register", { session: "january-9", kind: "bringing", email: "nope" });
    expect(sent.status).toBe(422);
    expect(sent.text).toContain("Write your name.");
    expect(sent.text).toContain("Write your e-mail address");
    expect(sent.text).toContain("What are you bringing, and what");
    const gone = await site.as("Hal").send("register", { session: "may-1", kind: "bringing", name: "Hal" });
    expect(gone.status).toBe(422);
    expect(gone.text).toContain("That session isn");
  });

  test("a visitor who sends too often is stopped, and the next one is not", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) statuses.push((await site.as("Ivy").send("register", { session: "january-9" })).status);
    expect(statuses).toEqual([422, 422, 422, 422, 422, 429]);
    expect((await site.as("Jay").send("register", { session: "january-9" })).status).toBe(422);
  });

  test("four fixers take four of the five places left", async () => {
    for (const name of ["Bea Fixer", "Cal Fixer", "Dot Fixer", "Eli Fixer"]) {
      const sent = await register(name, "fixing");
      expect(sent.text).toContain("You're in");
      fixers.push(sent);
    }
    expect((await site.page("/sessions/january-9")).text).toContain("7 of 8 places taken");
  });

  test("two at once for the last place: one gets it, the other is first on the waiting list", async () => {
    const [one, two] = await Promise.all([register("Fay Racer", "fixing"), register("Gus Racer", "fixing")]);
    expect([one!.status, two!.status]).toEqual([200, 200]);
    const won = [one!, two!].filter((s) => s.text.includes("You're in"));
    const lost = [one!, two!].filter((s) => s.text.includes("on the waiting list"));
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect(lost[0]!.text).toContain("You're 1st on the waiting list");
    raceWinner = won[0]!;
    waiting.push(lost[0]!);
    const page = (await site.page("/sessions/january-9?kind=fixing")).text;
    expect(page).toContain("8 of 8 places taken, 1 waiting.");
    expect(page).toContain("This kind is full. Join the waiting list");
    expect(page).toContain("Join the waiting list</button>");
  });

  test("the next ones join the waiting list, each with their rank", async () => {
    const second = await register("Hana Waits", "fixing");
    expect(second.text).toContain("You're 2nd on the waiting list for I can fix things");
    const third = await register("Ivo Waits", "fixing");
    expect(third.text).toContain("You're 3rd on the waiting list");
    waiting.push(second, third);
    expect(await linkPage(third.token)).toContain("You're 3rd on the waiting list.");
  });

  test("a fixer cancels: the first person waiting moves up, the count stays full", async () => {
    const sent = await cancel("Bea Fixer", fixers[0]!.token);
    expect(sent.status).toBe(200);
    expect(sent.text).toContain("You canceled this place. Thanks for freeing it.");
    expect(sent.text).toContain("The next person on the waiting list for I can fix things has it now");
    expect(await linkPage(fixers[0]!.token)).toContain("You canceled this place.");
    expect(await linkPage(waiting[0]!.token)).toContain(`See you Saturday, ${waiting[0]!.name.split(" ")[0]}.`);
    expect(await linkPage(waiting[1]!.token)).toContain("You're 1st on the waiting list.");
    expect(await linkPage(waiting[2]!.token)).toContain("You're 2nd on the waiting list.");
    expect((await site.page("/sessions/january-9")).text).toContain("8 of 8 places taken, 2 waiting.");
  });

  test.runIf(inPreview)("the one who moved up is told it's theirs", async () => {
    const mails = await mailsTo(waiting[0]!.email);
    expect(mails.map((m) => m.subject)).toEqual([
      "You're on the waiting list: Fix-it Saturday, January 9",
      "A place opened up: it's yours, January 9",
    ]);
    expect(mails[1]!.text).toContain("It's yours: I can fix things, 10 am to 1 pm.");
  });

  test("canceling twice cancels once", async () => {
    const again = await cancel("Bea Fixer", fixers[0]!.token);
    expect(again.status).toBe(200);
    expect(again.text).toContain("You canceled this place.");
    expect((await site.page("/sessions/january-9")).text).toContain("8 of 8 places taken, 2 waiting.");
  });

  test("someone leaves the waiting list: the one behind moves up a rank", async () => {
    const sent = await cancel("Hana Waits", waiting[1]!.token);
    expect(sent.status).toBe(200);
    expect(sent.text).toContain("You've left the waiting list.");
    expect(await linkPage(waiting[2]!.token)).toContain("You're 1st on the waiting list.");
    expect((await site.page("/sessions/january-9")).text).toContain("8 of 8 places taken, 1 waiting.");
  });

  test("the calendar file is one event at the session's time, in its room", async () => {
    expect(ana.calendar).toBeTruthy();
    const file = await site.page(new URL(ana.calendar!, site.url()).pathname);
    expect(file.status).toBe(200);
    expect(file.headers.get("content-type")).toContain("text/calendar");
    const text = file.text.replace(/\r\n /g, "");
    expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(text).toContain("DTSTART:20270109T150000Z");
    expect(text).toContain("DTEND:20270109T180000Z");
    expect(text).toContain("LOCATION:Community room\\, lower level\\, Elm Street Library\\, 318 Elm Street");
    expect(text).toContain(`/registration?t=${ana.token}`);
    expect((await site.page("/_server/calendar/not-a-real-link.ics")).status).toBe(404);
  });

  describe("on Friday evening, after the waiting list has stopped", () => {
    beforeAll(async () => {
      await site.clock(FRIDAY_EVENING);
    });

    test("a cancellation frees a place for whoever walks in, and nobody moves up", async () => {
      const sent = await cancel("Cal Fixer", fixers[1]!.token);
      expect(sent.status).toBe(200);
      expect(sent.text).toContain("the place is free for whoever walks in");
      expect(await linkPage(waiting[2]!.token)).toContain("You're 1st on the waiting list.");
      const page = (await site.page("/sessions/january-9")).text;
      expect(page).toContain("Registrations closed at 6 pm on Friday.");
      expect(page).toContain("1 place free: come by.");
      expect(page).not.toContain('hx-post="/_server/register"');
    });

    test("registering is closed, and says a place is free", async () => {
      const sent = await register("Kai Late", "fixing");
      expect(sent.status).toBe(422);
      // The places free of every kind: the 14 bringing and the 1 fixing.
      expect(sent.text).toContain("Registrations closed at 6 pm on Friday. 15 places are free: come by.");
    });

    test("the reminder goes once to each one registered for tomorrow, and to nobody else", async () => {
      await site.task("remind");
      await site.task("remind");
      if (!inPreview) return;
      const reminded = (await site.mails())
        .filter((m) => m.subject === "Tomorrow at 10 am: Fix-it Saturday")
        .flatMap((m) => m.to)
        .sort();
      const both = [waiting[0]!.email, raceWinner.email];
      expect(reminded).toEqual(["ana@example.com", "dot@example.com", "eli@example.com", ...both].sort());
      const [toAna] = await mailsTo("ana@example.com").then((m) => m.filter((x) => x.subject.startsWith("Tomorrow")));
      expect(toAna?.text).toContain("Can't come after all? Free your place");
      expect(toAna?.text).toContain(`/registration?t=${ana.token}`);
    });
  });
});

describe("what a visitor types", () => {
  beforeAll(async () => {
    await site.clock(TUESDAY);
  });

  test("shows as text in the registration's answer", async () => {
    const sent = await site.as("marked").send("register", {
      session: "january-9",
      kind: "bringing",
      name: "<img/src=x/onerror=alert(1)> Doe",
      email: "marked@example.com",
      "answer-bringing": "A lamp.",
    });
    expect(sent.status).toBe(200);
    expect(sent.text).not.toContain("<img/src=x");
    expect(sent.text).toContain("&lt;img/src=x/onerror=alert(1)&gt;");
  });
});
