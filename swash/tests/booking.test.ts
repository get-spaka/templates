// Swash's tests, played by `pnpm template:test` in Spaka's preview, the Node
// export and the Cloudflare export, one after the other on one database made
// by the migrations.
import { site } from "@spaka/test";
import { expect, test } from "vitest";

/** A Thursday in March at 6 am at the beach: the next two weeks of lessons are open. */
const MARCH = "2027-03-04T06:00:00-08:00";

test("a booking's name shows as text in its answer", async () => {
  await site.clock(MARCH);
  const book = await site.page("/book");
  const slot = /<option\b[^>]*\bvalue="(\d{4}-\d{2}-\d{2}_[\w-]+)"/.exec(book.text)?.[1];
  expect(slot).toBeTruthy();
  const sent = await site.as("marked").send("book", {
    slot: slot ?? "",
    people: "1",
    name: "<img/src=x/onerror=alert(1)> Doe",
    email: "marked@example.com",
  });
  expect(sent.status).toBe(200);
  expect(sent.text).not.toContain("<img/src=x");
  expect(sent.text).toContain("&lt;img/src=x/onerror=alert(1)&gt;");
});
