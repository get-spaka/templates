// Corkboard's tests, played by `pnpm template:test` in Spaka's preview, the
// Node export and the Cloudflare export, one after the other on one database
// made by the migrations and the seeds. The ideas are records of Ideas: the
// eighteen test records (seventeen on the board, "A puzzle swap table"
// waiting) exist in the preview alone, so the tests that vote run there; the
// exports start with an empty board, which their own tests check, and with
// the seeds' votes and links, which point to ideas they don't have.
import { site } from "@spaka/test";
import { describe, expect, test } from "vitest";

const inPreview = site.place === "preview";
const SUNDAY = "2027-01-12-1015-sund";
const SEED_LIBRARY = "2026-12-02-0931-seed";
const PRINTER = "2027-01-26-0902-prin";
const QUIET = "2027-02-08-1121-quie";
const LATE = "2026-11-30-1955-late";

/** What a page says, its apostrophes and ampersands as written: the texts of records are escaped. */
const plain = (html: string) => html.replace(/&#39;/g, "'").replace(/&amp;/g, "&");
/** The ideas' titles in a page or fragment, in their order (the computer's links, one per row). */
const titles = (html: string) =>
  [...html.matchAll(/<a\b[^>]*\bhref="\/\?[^"]*idea=[^"]+"[^>]*>([^<]+)<\/a>/g)].map((m) => plain(m[1] ?? ""));
/** A vote button's count, by idea and place. */
const countOf = (html: string, idea: string, place = "row") => {
  const form = new RegExp(`id="vote-${idea}-${place}"[\\s\\S]*?</form>`).exec(html)?.[0] ?? "";
  return Number(/<span\b[^>]*class="font-semibold"[^>]*>(\d+)<\/span>/.exec(form)?.[1] ?? Number.NaN);
};
const open = async (path: string) => {
  const answer = await site.page(path);
  return { status: answer.status, text: plain(answer.text) };
};
const voter = (name: string) => `voter-${name}-0000`;
const vote = async (who: string, idea: string, place = "row") => {
  const answer = await site.as(who).send("vote", { idea, place, voter: voter(who) });
  return { status: answer.status, text: plain(answer.text) };
};

describe("the board", () => {
  test.runIf(inPreview)("opens full: the approved ideas, the most voted first, the first one chosen", async () => {
    const home = await open("/");
    expect(home.status).toBe(200);
    const shown = titles(home.text);
    expect(shown).toHaveLength(17);
    expect(shown.slice(0, 3)).toEqual(["Sunday afternoon hours", "Museum passes", "A seed library"]);
    expect(shown).not.toContain("A puzzle swap table");
    expect(countOf(home.text, SUNDAY)).toBe(41);
    expect(countOf(home.text, SUNDAY, "detail")).toBe(41);
    expect(home.text).toContain("41 neighbors want this");
    expect(home.text).toContain("Starting in May, Sundays 1 to 5 pm.");
    // The chips and their counts.
    for (const chip of [
      ">All<span",
      ">Proposed<span",
      ">Planned<span",
      ">Under way<span",
      ">Done<span",
      ">Not now<span",
    ])
      expect(home.text).toMatch(new RegExp(chip.replace(/<span$/, "<span\\b")));
    expect(home.text).toContain("One vote per idea from each browser.");
  });

  test.runIf(inPreview)("a chip filters the list, and the address keeps it", async () => {
    const done = await open("/fragments/board?status=done");
    expect(titles(done.text).sort()).toEqual(["A book drop by the parking lot", "Museum passes"]);
    expect(done.text).toContain('aria-current="true">Done');
    const newest = await open("/fragments/board?status=proposed&sort=new");
    expect(titles(newest.text)[0]).toBe("Phone charging lockers");
    expect(newest.text).toContain('href="/?status=proposed&sort=new&idea=');
  });

  test.runIf(inPreview)("an idea opens beside the list, with its reply and its ladder", async () => {
    const page = await open(`/?idea=${LATE}`);
    expect(page.text).toContain("A later Thursday close");
    expect(page.text).toContain("We'll look again in September");
    expect(page.text).toMatch(/data-ladder[\s\S]*?Not now/);
    const own = await open(`/idea?id=${SEED_LIBRARY}`);
    expect(own.status).toBe(200);
    expect(own.text).toContain("A seed library");
    expect(own.text).toContain("All ideas");
  });

  test("an idea it doesn't have, and an empty filter, say so", async () => {
    expect((await open("/idea?id=no-such-idea")).text).toContain("This idea isn't on the board.");
    const page = await open(inPreview ? "/fragments/board?status=nothing" : "/fragments/board?status=done");
    if (inPreview) expect(titles(page.text)).toHaveLength(17);
    else expect(page.text).toContain("Nothing done yet.");
  });

  test.runIf(!inPreview)("a published board starts empty, and says how to propose the first idea", async () => {
    const home = await open("/");
    expect(home.status).toBe(200);
    expect(home.text).toContain("No idea on the board yet.");
    expect(home.text).toContain('href="/propose"');
  });
});

describe("voting", () => {
  test.runIf(inPreview)("a vote counts once, and the button says Counted", async () => {
    const first = await vote("ana", PRINTER);
    expect(first.status).toBe(200);
    expect(countOf(first.text, PRINTER)).toBe(13);
    expect(first.text).toContain('aria-pressed="true"');
    expect(first.text).toContain("Counted: A 3D printer");
    // The same idea's other buttons, swapped by their ids.
    expect(first.text).toContain(`id="vote-${PRINTER}-detail"`);
    const again = await vote("ana", PRINTER);
    expect(countOf(again.text, PRINTER)).toBe(13);
    // The board, asked for with Ana's id, shows it counted; with another's, not.
    const hers = await open(`/fragments/board?idea=${PRINTER}&voter=${voter("ana")}`);
    expect(hers.text).toMatch(new RegExp(`id="vote-${PRINTER}-detail"[\\s\\S]*?aria-pressed="true"`));
    expect(hers.text).toContain("Counted. 13 neighbors want this");
    const theirs = await open(`/fragments/board?idea=${PRINTER}&voter=${voter("ben")}`);
    expect(theirs.text).toMatch(new RegExp(`id="vote-${PRINTER}-detail"[\\s\\S]*?aria-pressed="false"`));
  });

  test.runIf(inPreview)("two browsers voting at once both count", async () => {
    const answers = await Promise.all(["chloe", "dan"].map((who) => vote(who, QUIET)));
    expect(answers.map((a) => a.status)).toEqual([200, 200]);
    const board = await open("/fragments/board?status=proposed");
    expect(countOf(board.text, QUIET)).toBe(8);
  });

  test.runIf(inPreview)("ten browsers at once on the same idea: ten votes", async () => {
    const names = Array.from({ length: 10 }, (_, i) => `crowd${i}`);
    await Promise.all(names.map((who) => vote(who, SUNDAY)));
    expect(countOf((await open("/")).text, SUNDAY)).toBe(51);
  });

  test("a vote with no voter id is refused, and says why", async () => {
    const sent = await site.as("eve").send("vote", { idea: SUNDAY, place: "row" });
    expect(sent.status).toBe(422);
    expect(plain(sent.text)).toContain("Turn on JavaScript to vote");
  });

  test("a vote for an idea not on the board is refused", async () => {
    const sent = await vote("fay", "2027-02-11-1830-puzz");
    expect(sent.status).toBe(422);
    expect(sent.text).toContain("isn't on the board");
  });

  test("the 31st vote in ten minutes is refused by the limit, and the next visitor still votes", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 31; i++) statuses.push((await vote("gus", inPreview ? SUNDAY : "nothing")).status);
    expect(statuses.slice(0, 30).every((s) => s === (inPreview ? 200 : 422))).toBe(true);
    expect(statuses[30]).toBe(429);
    expect((await vote("hal", inPreview ? SEED_LIBRARY : "nothing")).status).toBe(inPreview ? 200 : 422);
  });
});

describe("proposing an idea", () => {
  let link = "";

  test("an idea sent waits to be read, off the board, and its private link says so", async () => {
    const sent = await site.as("ines").send("propose", {
      title: "Board games to borrow",
      details: "Family games in boxes, lent for two weeks.",
      name: "Ines",
      email: "ines@example.com",
    });
    expect(sent.status).toBe(200);
    expect(sent.text).toContain("Thanks, Ines.");
    link = /\/mine\?t=([\w-]+)/.exec(sent.text)?.[1] ?? "";
    expect(link).not.toBe("");
    expect(titles((await open("/")).text)).not.toContain("Board games to borrow");
    const mine = await open(`/mine?t=${link}`);
    expect(mine.text).toContain("Waiting to be read");
    expect(mine.text).toContain("Board games to borrow");
    expect(mine.text).toContain("Family games in boxes");
    // The e-mail is never shown on a page.
    expect(mine.text).not.toContain("ines@example.com");
  });

  test.runIf(site.keepsMail)("the library is told, and the author gets the private link", async () => {
    const mails = await site.mails();
    const toLibrary = mails.find((m) => m.to.includes("linden@example.org"));
    expect(toLibrary?.subject).toBe("New idea: Board games to borrow");
    expect(toLibrary?.text).toContain("approve it to put it on the board");
    const toInes = mails.find((m) => m.to.includes("ines@example.com"));
    expect(toInes?.subject).toBe("Thanks for your idea: Board games to borrow");
    expect(toInes?.text).toContain(`/mine?t=${link}`);
  });

  test("a title is required, and a wrong e-mail is refused", async () => {
    const none = await site.as("jo").send("propose", { title: "  ", details: "Nothing" });
    expect(none.status).toBe(422);
    expect(none.text).toContain("Write your idea in a line.");
    const wrong = await site.as("jo").send("propose", { title: "A reading garden", email: "jo@" });
    expect(wrong.status).toBe(422);
    expect(plain(wrong.text)).toContain("doesn't look right");
  });

  test("what a visitor writes is shown as text, never as HTML", async () => {
    const sent = await site
      .as("kim")
      .send("propose", { title: "<b>Bold</b> idea", details: "<script>alert(1)</script>" });
    expect(sent.status).toBe(200);
    const token = /\/mine\?t=([\w-]+)/.exec(sent.text)?.[1];
    const mine = (await open(`/mine?t=${token}`)).text;
    expect(mine).toContain("&lt;b&gt;Bold&lt;/b&gt; idea");
    expect(mine).not.toContain("<script>alert(1)</script>");
  });

  test("a private link that matches nothing opens nothing", async () => {
    const page = await open("/mine?t=no-such-token-000");
    expect(page.status).toBe(200);
    expect(page.text).toContain("This link doesn't match an idea.");
    expect(page.text).not.toContain("Board games");
  });

  test.runIf(inPreview)(
    "an approved idea's private link shows it on the board, with its status and reply",
    async () => {
      const mine = await open("/mine?t=seed-ruth-2b94");
      expect(mine.text).toContain("Your idea is on the board");
      expect(mine.text).toContain("Sunday afternoon hours");
      expect(mine.text).toContain("Starting in May");
      expect((await open("/mine?t=seed-joan-6f1e")).text).toContain("Waiting to be read");
    },
  );

  test.runIf(inPreview)("a title close to an idea on the board lists it under Similar ideas", async () => {
    const similar = await open(`/fragments/similar?title=${encodeURIComponent("Open on Sundays")}`);
    expect(similar.text).toContain("Is it one of these?");
    expect(similar.text).toContain("Sunday afternoon hours");
    expect(similar.text).toContain(`id="vote-${SUNDAY}-similar"`);
    expect((await open("/fragments/similar?title=zzz")).text).not.toContain("Is it one of these?");
  });
});
