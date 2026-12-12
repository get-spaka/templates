import { site } from "@spaka/test";
import { describe, expect, test } from "vitest";

// One after the other, on the same site. The eight stands of data/stands are
// everywhere; Spaka's preview adds the test records of
// .spaka/test-records/proposals: Hartwell Corner Stand, approved, a correction
// of Ridge Road Maple and Hayfield Creamery, waiting. The exports start with
// no proposal. Each search is seen at a fixed instant (`at`), in Hollis's zone.

const TUESDAY_10 = "2026-07-14T10:00:00-04:00";
const TUESDAY_20 = "2026-07-14T20:00:00-04:00";
const JANUARY = "2026-01-13T12:00:00-05:00";
const HARTWELL = "2026-06-28-1912-h4rt";

/** The stands listed: what the preview's approved test record adds. */
const LISTED = site.place === "preview" ? 9 : 8;

const at = (instant: string) => `at=${encodeURIComponent(instant)}`;
/** The stands' names in a page or fragment, in their order. */
const names = (html: string) =>
  [...html.matchAll(/<h3\b[^>]*class="stand-name[^"]*"[^>]*>([^<]+)<\/h3>/g)].map((m) => m[1]);
const pressed = (html: string) =>
  [...html.matchAll(/value="([a-z]+:[a-z0-9-]+)"[^>]*class="chip[^"]*"[^>]*aria-pressed="true"/g)]
    .map((m) => m[1])
    .sort();

describe("the directory", () => {
  test("opens full: every stand, with its status and its place on the map", async () => {
    const page = await site.page(`/?${at(TUESDAY_10)}`);
    expect(page.status).toBe(200);
    expect(names(page.text)).toHaveLength(LISTED);
    expect(page.text).toContain(`${LISTED} stands`);
    expect(page.text).toContain("Honor box: open every day");
    expect(page.text).toContain('data-lat="42.7418" data-lng="-71.6702"');
    expect(page.text).toContain("OpenStreetMap");
    if (site.place === "preview") expect(names(page.text)).toContain("Hartwell Corner Stand");
  });

  test("typing eggs narrows the stands to those that sell eggs, and the address holds it", async () => {
    const found = await site.page(`/fragments/directory?q=eggs&${at(TUESDAY_10)}`);
    expect(found.status).toBe(200);
    const eggs = site.place === "preview" ? 3 : 2;
    expect(names(found.text)[0]).toBe("Witch Brook Eggs");
    expect(names(found.text)).toHaveLength(eggs);
    expect(names(found.text)).toContain("Two Ponds Farm");
    expect(found.text).toContain(`${eggs} of ${LISTED} stands`);
    expect(found.text).toContain('data-address="?q=eggs"');
  });

  test("Honor box, then Open now, on a Tuesday at ten: the honor boxes open then", async () => {
    const boxes = await site.page(
      `/fragments/directory?q=&what=&how=&when=&snap=&toggle=how:honor-box&${at(TUESDAY_10)}`,
    );
    expect(names(boxes.text).sort()).toEqual(["Birch Lane Honey", "Sargent Hill Flowers", "Witch Brook Eggs"]);
    expect(pressed(boxes.text)).toEqual(["how:honor-box"]);
    const open = await site.page(
      `/fragments/directory?q=&what=&how=honor-box&when=&snap=&toggle=when:now&${at(TUESDAY_10)}`,
    );
    expect(names(open.text).sort()).toEqual(["Birch Lane Honey", "Witch Brook Eggs"]);
    expect(pressed(open.text)).toEqual(["how:honor-box", "when:now"]);
    expect(open.text).toMatch(/data-address="\?how=honor-box&(amp;)?when=now"/);
    // A chip tapped again turns off.
    const off = await site.page(
      `/fragments/directory?q=&what=&how=honor-box&when=now&snap=&toggle=when:now&${at(TUESDAY_10)}`,
    );
    expect(names(off.text)).toHaveLength(3);
  });

  test("on a Tuesday at eight in the evening, the honey stand opens Wednesday at seven", async () => {
    const page = await site.page(`/stands/birch-lane-honey?${at(TUESDAY_20)}`);
    expect(page.status).toBe(200);
    expect(page.text).toContain("Opens Wednesday at 7 am");
    expect((await site.page(`/?${at(TUESDAY_20)}`)).text).toContain("Opens Wednesday at 7 am");
  });

  test("a shared address with three filters opens the same stands, the same chips on", async () => {
    const page = await site.page(`/?what=eggs&how=honor-box&when=now&${at(TUESDAY_10)}`);
    expect(page.status).toBe(200);
    expect(names(page.text)).toEqual(["Witch Brook Eggs"]);
    expect(pressed(page.text)).toEqual(["how:honor-box", "what:eggs", "when:now"]);
    expect(page.text).toContain('name="what" value="eggs"');
    expect(page.text).toContain(`1 of ${LISTED} stands`);
  });

  test("an empty result offers what is near", async () => {
    const page = await site.page(`/fragments/directory?q=honey&when=now&${at(TUESDAY_20)}`);
    expect(names(page.text)).toEqual([]);
    expect(page.text).toContain("No stand matches all of that.");
    expect(page.text).toContain("2 stands do without “Open now”.");
    expect(page.text).toMatch(/hx-get="\/fragments\/directory\?q=honey"/);
    expect(page.text).toContain("Show those 2");
  });

  test("in January, a summer stand is closed for the season, back in June", async () => {
    const page = await site.page(`/stands/two-ponds-farm?${at(JANUARY)}`);
    expect(page.text).toContain("Closed for the season, back in June");
    expect(page.text).toContain("From June to October.");
    expect(page.text).toContain("Last checked in June.");
  });

  test("a stand's page shows its week, how to pay, and a way to correct it", async () => {
    const page = await site.page(`/stands/witch-brook-eggs?${at(TUESDAY_10)}`);
    expect(page.status).toBe(200);
    expect(page.text).toContain("Honor box: open every day");
    expect(page.text).toMatch(/<tr\b[^>]*aria-current="date"/);
    expect(page.text).toContain("Venmo");
    expect(page.text).toContain('href="/add?corrects=witch-brook-eggs"');
    const correcting = await site.page("/add?corrects=witch-brook-eggs");
    expect(correcting.text).toContain("Suggest a correction to Witch Brook Eggs");
    expect(correcting.text).toContain('name="corrects" value="witch-brook-eggs"');
  });

  test("a proposal waiting, an unknown one and a correction open nothing", async () => {
    for (const id of ["2026-12-01-1647-hayf", "2026-11-24-0806-r1dg", "nothing-here"]) {
      const page = await site.page(`/stand?id=${id}`);
      expect(page.text).toContain("That stand isn't listed.");
    }
  });

  test("the stands added by neighbors have a page of their own", async () => {
    const page = await site.page(`/stand?${at(TUESDAY_10)}`);
    expect(page.status).toBe(200);
    expect(page.text).toContain("Added by neighbors");
    if (site.place === "preview") expect(names(page.text)).toEqual(["Hartwell Corner Stand"]);
    else expect(page.text).toContain("None yet.");
  });

  test.runIf(site.place === "preview")("an approved proposal is listed and opens at /stand?id=", async () => {
    const page = await site.page(`/stand?id=${HARTWELL}&${at(TUESDAY_10)}`);
    expect(page.text).toContain("Hartwell Corner Stand");
    expect(page.text).toContain("Last checked in July.");
    expect((await site.page("/")).text).toContain(`href="/stand?id=${HARTWELL}"`);
  });

  test("a stand proposed waits for review: thanked, and not listed", async () => {
    const sent = await site.as("nora").send("propose", {
      name: "Mill Pond Berries",
      town: "Hollis",
      what: ["fruit"],
      how: ["pick your own"],
      days: ["Saturday", "Sunday"],
      opens: "8:00",
      closes: "12:00",
      season_from: "July",
      season_to: "August",
      pay: ["cash"],
      address: "18 Mill Pond Road, Hollis",
      proposer: "Nora",
      email: "nora@example.com",
    });
    expect(sent.status).toBe(200);
    expect(sent.text).toContain("Thanks. Mill Pond Berries is on its way.");
    expect(sent.text).toContain("Meg checks every listing before it shows");
    const home = await site.page("/");
    expect(home.text).not.toContain("Mill Pond Berries");
    expect(home.text).toContain(`${LISTED} stands`);
  });

  test("a correction is thanked and never listed", async () => {
    const sent = await site.as("otis").send("propose", {
      corrects: "witch-brook-eggs",
      changed: "They sell duck eggs now, on Saturdays.",
      name: "Witch Brook Eggs",
      town: "Brookline",
      what: ["eggs"],
      how: ["honor box"],
      email: "otis@example.com",
    });
    expect(sent.status).toBe(200);
    expect(sent.text).toContain("Thanks for the correction.");
    expect(sent.text).toContain("changes Witch Brook Eggs's listing");
    const found = await site.page("/fragments/directory?q=witch");
    expect(names(found.text)).toEqual(["Witch Brook Eggs"]);
  });

  test("a proposal without a name is refused", async () => {
    const sent = await site.as("pia").send("propose", { town: "Hollis" });
    expect(sent.status).toBe(422);
    expect(sent.text).toContain("Write the stand&#39;s name.");
  });

  test("a visitor who sends too often is stopped, and the next one is not", async () => {
    const quinn = site.as("quinn");
    const statuses = [];
    for (let i = 0; i < 6; i++) statuses.push((await quinn.send("propose", { town: "Hollis" })).status);
    expect(statuses).toEqual([422, 422, 422, 422, 422, 429]);
    expect((await site.as("rae").send("propose", { town: "Hollis" })).status).toBe(422);
  });

  test.runIf(site.keepsMail)("the keeper hears of each, and each proposer is thanked", async () => {
    const mails = await site.mails();
    expect(mails.map((m) => [m.to, m.subject])).toEqual([
      [["meg@hollisfarmstands.org"], "A stand proposed: Mill Pond Berries"],
      [["nora@example.com"], "Thanks for adding Mill Pond Berries"],
      [["meg@hollisfarmstands.org"], "A correction for Witch Brook Eggs"],
      [["otis@example.com"], "Thanks for the correction to Witch Brook Eggs"],
    ]);
    expect(mails[0]).toMatchObject({
      text: expect.stringContaining("It's waiting in the Content tab, under Proposals."),
    });
    expect(mails[2]).toMatchObject({ text: expect.stringContaining("They sell duck eggs now, on Saturdays.") });
  });
});

describe("what a visitor types", () => {
  test("a stand's name proposed shows as text in the thanks", async () => {
    const sent = await site.as("marked").send("propose", {
      name: "<img src=x onerror=alert(1)>",
      town: "Hollis",
      what: ["fruit"],
      how: ["farm stand"],
      days: ["Saturday"],
      opens: "8:00",
      closes: "12:00",
      season_from: "July",
      season_to: "August",
      pay: ["cash"],
      address: "1 Road, Hollis",
      proposer: "Marked",
      email: "marked@example.com",
    });
    expect(sent.status).toBe(200);
    expect(sent.text).not.toContain("<img src=x");
    expect(sent.text).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });

  test("the words searched show as text in the finder and the results", async () => {
    const q = encodeURIComponent('zzz"><img src=x onerror=alert(1)>');
    for (const address of [`/?q=${q}`, `/fragments/directory?q=${q}`]) {
      const got = await site.page(address);
      expect(got.status).toBe(200);
      expect(got.text).not.toContain("<img src=x");
      expect(got.text).toContain("&lt;img src=x onerror=alert(1)&gt;");
    }
  });
});
