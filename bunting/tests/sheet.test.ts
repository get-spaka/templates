// Bunting's tests, played by `pnpm template:test` in Spaka's preview, the Node
// export and the Cloudflare export, one after the other on one database made
// by the migrations and the seeds. The seeds give the sheet 22 of its 37
// spots, four rows of eleven full; the test records (Maya, Jon, Lena, Omar…)
// that name the people in them exist in the preview alone, so the tests that
// read names run there.
import { site } from "@spaka/test";
import { beforeAll, describe, expect, test } from "vitest";

const inPreview = site.place === "preview";
/** A week before the party, as its pictures are taken. */
const A_WEEK_BEFORE = "2027-05-15T10:20:00-04:00";
/** Friday May 21, past 18:00 on Maple Street: the reminders are due. */
const THE_EVENING_BEFORE = "2027-05-21T18:20:00-04:00";
/** Saturday, after 6 pm: the party is over. */
const AFTER = "2027-05-22T18:30:00-04:00";

type Sent = { status: number; text: string; token?: string };

async function take(who: string, need: string, email = `${who.toLowerCase()}@example.com`, note = ""): Promise<Sent> {
  const sent = await site.as(`${who}-${need}`).send("take", { need, name: who, email, ...(note ? { note } : {}) });
  return { status: sent.status, text: sent.text, token: /\/mine\?t=([\w-]+)/.exec(sent.text)?.[1] };
}

const home = async (query = "") => (await site.page(`/${query}`)).text;
/** A row's own markup on the home page, from its id to the next row. */
const rowOf = (page: string, id: string) => {
  const from = page.indexOf(`id="row-${id}"`);
  if (from < 0) return "";
  const next = page.indexOf('id="row-', from + 10);
  return page.slice(from, next < 0 ? undefined : next);
};
const mailsTo = async (address: string) => (await site.mails()).filter((m) => m.to.includes(address));

beforeAll(async () => {
  await site.clock(A_WEEK_BEFORE);
});

describe("the sheet opens full, from the seeds", () => {
  test("the tally, each group's still needed, and the rows' counts", async () => {
    const page = await site.page("/");
    expect(page.status).toBe(200);
    expect(page.text).toContain("Maple Street Block Party");
    expect(page.text).toContain("22 of 37");
    expect(page.text).toContain("4 of 11 rows full.");
    expect(page.text).toContain("4 still needed");
    expect(page.text).toContain("5 still needed");
    expect(page.text).toContain("6 still needed");
    expect(rowOf(page.text, "salad")).toContain("6/6");
    expect(rowOf(page.text, "salad")).toContain("Full");
    expect(rowOf(page.text, "dessert")).toContain("Take it");
  });

  test("the first row no one has taken opens with its fields", async () => {
    const page = await home();
    const row = rowOf(page, "lemonade-4pm");
    expect(row).toContain('hx-post="/_server/take"');
    expect(row).toContain("2 spots left");
    expect(row).toContain("you're taking one");
    expect(row).toContain("only Theo sees it");
    // A thing to bring asks what, when asked for.
    const dessert = rowOf(await home("?take=dessert"), "dessert");
    expect(dessert).toContain('name="note"');
    expect(dessert).toContain("Lemon bars, nut-free");
    expect(rowOf(await home("?take=dessert"), "lemonade-4pm")).not.toContain('hx-post="/_server/take"');
  });

  test.runIf(inPreview)("the people in a row show by first name, never by e-mail", async () => {
    const page = await home();
    expect(page).toMatch(/Lena, Omar (&amp;|&) 2 more/);
    expect(page).toMatch(/Maya (&amp;|&) Jon/);
    expect(page).toMatch(/Theo, Nina (&amp;|&) 1 more/);
    expect(page).not.toContain("lena.fischer@example.com");
    expect(page).not.toContain("Fischer");
  });

  test("Still open leaves the full rows out; Mine without a link says where it is", async () => {
    const open = await home("?show=open");
    expect(open).not.toContain('id="row-salad"');
    expect(open).toContain('id="row-dessert"');
    const mine = await home("?show=mine");
    expect(mine).toContain("Your spots are behind your link.");
    expect(mine).not.toContain('id="row-dessert"');
  });
});

describe("taking a spot", () => {
  let rosa: Sent;

  test("a row taken: the count goes up, the first name shows, and the private link comes with the answer", async () => {
    rosa = await take("Rosa", "lemonade-4pm");
    expect(rosa.status).toBe(200);
    expect(rosa.text).toContain("You're in, Rosa.");
    expect(rosa.text).toContain("1/2");
    expect(rosa.token).toBeTruthy();
    // The tally and the group's head come with it.
    expect(rosa.text).toContain('hx-target="#tally"');
    expect(rosa.text).toContain("23 of 37");
    expect(rosa.text).toContain("3 still needed");
    const page = await home("?take=none");
    expect(page).toContain("23 of 37");
    expect(rowOf(page, "lemonade-4pm")).toContain("Rosa");
  });

  test("the same e-mail takes a second row: no new link, and its page lists both", async () => {
    const again = await take("Rosa", "dessert", "rosa@example.com", "Peach hand pies");
    expect(again.status).toBe(200);
    expect(again.text).toContain("You're in, Rosa.");
    expect(again.token).toBeUndefined();
    const mine = (await site.page(`/mine?t=${rosa.token}`)).text;
    expect(mine).toContain("Hi Rosa.");
    expect(mine).toContain("You're down for:");
    expect(mine).toContain("Lemonade stand");
    expect(mine).toContain("A dessert");
    expect(mine).toContain("You're bringing: Peach hand pies");
    // Mine on the sheet, with the link: her two rows alone.
    const hers = await home(`?show=mine&t=${rosa.token}`);
    expect(hers).toContain('id="row-dessert"');
    expect(hers).not.toContain('id="row-salad"');
    expect(rowOf(hers, "dessert")).toContain("You're in");
  });

  test("twice in the same row is refused", async () => {
    const twice = await take("Rosa", "dessert", "rosa@example.com");
    expect(twice.status).toBe(422);
    expect(twice.text).toMatch(/You(&#39;|')re already down for this one, Rosa\./);
  });

  test("a row's fields missing are said, and nothing is taken", async () => {
    const sent = await site.as("Nobody").send("take", { need: "ice", name: "", email: "not an e-mail" });
    expect(sent.status).toBe(422);
    expect(sent.text).toContain("Write your first name.");
    expect(sent.text).toContain("Write your e-mail");
    expect(rowOf(await home(), "ice")).toContain("1/4");
  });

  test("three neighbors at once for the kids' corner's last spot: one gets it, the others are told", async () => {
    const answers = await Promise.all(["Ada", "Bo", "Cy"].map((who) => take(who, "kids-corner")));
    expect(answers.map((a) => a.status)).toEqual([200, 200, 200]);
    expect(answers.filter((a) => a.text.includes("You're in")).length).toBe(1);
    expect(answers.filter((a) => a.text.includes("Someone took the last spot a moment ago.")).length).toBe(2);
    const page = await home();
    expect(rowOf(page, "kids-corner")).toContain("2/2");
    expect(rowOf(page, "kids-corner")).toContain("Full");
    // Its pennant turned: five rows of eleven full now.
    expect(page).toContain("5 of 11 rows full.");
  });

  test("a full row taken anyway answers it is full", async () => {
    const late = await take("Dee", "salad");
    expect(late.status).toBe(200);
    expect(late.text).toContain("Someone took the last spot a moment ago.");
    expect(late.text).toContain("6/6");
  });

  test.runIf(site.keepsMail)("the e-mails: you're in with the link, and the organizer's notice", async () => {
    const toRosa = await mailsTo("rosa@example.com");
    expect(toRosa.map((m) => m.subject)).toEqual([
      "You're in: Lemonade stand, Sat, May 22",
      "You're in: A dessert, Sat, May 22",
    ]);
    expect(toRosa[0]!.text).toContain("You're on lemonade stand, 4 – 5 pm, Saturday May 22");
    expect(toRosa[0]!.text).toContain(`/mine?t=${rosa.token}`);
    const notices = await mailsTo("theo.banks@example.com");
    expect(notices.some((m) => m.subject === "New sign-up: Rosa, Lemonade stand · 4 – 5 pm")).toBe(true);
  });

  describe("stepping out", () => {
    let signup = "";

    test("from the private link: asked again in the row, then the row opens again", async () => {
      const mine = (await site.page(`/mine?t=${rosa.token}`)).text;
      signup = /out=([\w-]+)/.exec(mine)?.[1] ?? "";
      expect(signup).toBeTruthy();
      const asking = (await site.page(`/mine?t=${rosa.token}&out=${signup}`)).text;
      expect(asking).toContain("Yes, step out");
      const sent = await site.as("Rosa-out").send("step-out", { t: rosa.token ?? "", signup });
      expect(sent.status).toBe(200);
      expect(sent.text).toContain("You stepped out.");
      const row = rowOf(await home("?take=none"), "lemonade-4pm");
      expect(row).toContain("0/2");
      expect(row).toContain("1 spot open again");
    });

    test("pressed twice, it steps out once", async () => {
      const sent = await site.as("Rosa-out").send("step-out", { t: rosa.token ?? "", signup });
      expect(sent.status).toBe(200);
      expect(rowOf(await home("?take=none"), "lemonade-4pm")).toContain("0/2");
    });

    test("taken again, the row no longer says it is open again", async () => {
      const sent = await take("Gil", "lemonade-4pm");
      expect(sent.status).toBe(200);
      const row = rowOf(await home("?take=none"), "lemonade-4pm");
      expect(row).toContain("1/2");
      expect(row).not.toContain("open again");
    });

    test.runIf(site.keepsMail)("the organizer is told", async () => {
      const notices = await mailsTo("theo.banks@example.com");
      expect(notices.some((m) => m.subject === "Stepped out: Rosa, Lemonade stand · 4 – 5 pm")).toBe(true);
    });
  });

  test("a link it does not know opens nothing, and steps out of nothing", async () => {
    expect((await site.page("/mine?t=not-a-real-link")).text).toContain("This link doesn't match anyone's spots.");
    expect((await site.page("/mine")).text).toContain("Your spots, your link.");
    const sent = await site.as("Mallory").send("step-out", { t: "not-a-real-link", signup: "x" });
    expect(sent.status).toBe(422);
  });

  test("a visitor who sends too often is stopped, and the next one is not", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 21; i++) statuses.push((await site.as("Ivy").send("take", { need: "ice" })).status);
    expect(statuses.slice(0, 20).every((s) => s === 422)).toBe(true);
    expect(statuses[20]).toBe(429);
    expect((await site.as("Jay").send("take", { need: "ice" })).status).toBe(422);
  });
});

describe("the evening before", () => {
  beforeAll(async () => {
    await site.clock(THE_EVENING_BEFORE);
  });

  test("the reminder goes once to each neighbor, with all their rows", async () => {
    await site.task("remind");
    await site.task("remind");
    if (!site.keepsMail) return;
    const reminders = (await site.mails()).filter((m) => m.subject === "Tomorrow: Maple Street Block Party");
    const to = reminders.flatMap((m) => m.to);
    expect(new Set(to).size).toBe(to.length);
    expect(to).toContain("gil@example.com");
    // Rosa stepped out of the lemonade but still brings a dessert.
    const [toRosa] = reminders.filter((m) => m.to.includes("rosa@example.com"));
    expect(toRosa?.text).toContain("- A dessert (Peach hand pies)");
    expect(toRosa?.text).not.toContain("Lemonade");
    // Jon is down for two rows: one e-mail lists both.
    const toJon = reminders.filter((m) => m.to.includes("jon.alvarez@example.com"));
    expect(toJon.length).toBe(1);
    expect(toJon[0]!.text).toContain("- Lemonade stand · 2 – 3 pm");
    expect(toJon[0]!.text).toContain("- Set up tables & the canopy · 1 pm");
    expect(toJon[0]!.text).toContain("/mine?t=seed-jon-a7c4");
  });
});

describe("after the party", () => {
  beforeAll(async () => {
    await site.clock(AFTER);
  });

  test("the sheet is closed, and a take is refused", async () => {
    const page = await home();
    expect(page).toContain("The party's over");
    expect(page).not.toContain("Take it");
    const sent = await take("Late", "ice");
    expect(sent.status).toBe(422);
    expect(sent.text).toMatch(/The party(&#39;|')s over: the sheet is closed\./);
  });
});

describe("what a neighbor types", () => {
  beforeAll(async () => {
    await site.clock(A_WEEK_BEFORE);
  });

  test("shows as text on the row they took", async () => {
    const sent = await site.as("marked").send("take", {
      need: "clean-up",
      name: "<img/src=x/onerror=alert(1)> Doe",
      email: "marked@example.com",
    });
    expect(sent.status).toBe(200);
    expect(sent.text).not.toContain("<img/src=x");
    expect(sent.text).toContain("&lt;img/src=x/onerror=alert(1)&gt;");
  });
});
