import { test } from "node:test";
import assert from "node:assert/strict";
import { between, describeDue, dueBucket, findMentions, formatTaskNumber, nextDueDate, parseTaskNumber, splitMentions, todayAmsterdam } from "../src/lib/tasks";

const d = (s: string) => new Date(`${s}T00:00:00Z`);

test("taaknummers", () => {
  assert.equal(formatTaskNumber(42), "T-0042");
  assert.equal(parseTaskNumber("t-42"), 42);
  assert.equal(parseTaskNumber("Taak"), null);
});

test("herhaling: week, maand (einde maand), kwartaal, jaar (schrikkeljaar)", () => {
  assert.equal(nextDueDate(d("2026-12-02"), "WEEKLY")!.toISOString().slice(0, 10), "2026-12-09");
  assert.equal(nextDueDate(d("2027-01-31"), "MONTHLY")!.toISOString().slice(0, 10), "2027-02-28");
  assert.equal(nextDueDate(d("2026-11-30"), "QUARTERLY")!.toISOString().slice(0, 10), "2027-02-28");
  assert.equal(nextDueDate(d("2028-02-29"), "YEARLY")!.toISOString().slice(0, 10), "2029-02-28");
  assert.equal(nextDueDate(d("2026-12-31"), "MONTHLY")!.toISOString().slice(0, 10), "2027-01-31");
  assert.equal(nextDueDate(d("2026-12-02"), "NONE"), null);
});

test("deadlinegroepen en omschrijving", () => {
  const today = d("2026-12-02");
  assert.equal(dueBucket(d("2026-12-01"), today), "overdue");
  assert.equal(dueBucket(d("2026-12-02"), today), "today");
  assert.equal(dueBucket(d("2026-12-09"), today), "week");
  assert.equal(dueBucket(d("2026-12-10"), today), "later");
  assert.equal(dueBucket(null, today), "none");
  assert.equal(describeDue(d("2026-11-29"), today), "3 dagen te laat");
  assert.equal(describeDue(d("2026-12-03"), today), "morgen");
});

test("vandaag in Amsterdam (rond middernacht)", () => {
  assert.equal(todayAmsterdam(new Date("2026-12-02T23:30:00Z")).toISOString().slice(0, 10), "2026-12-03");
  assert.equal(todayAmsterdam(new Date("2026-07-01T21:59:00Z")).toISOString().slice(0, 10), "2026-07-01");
});

test("@vermeldingen: langste naam eerst, niet midden in een woord", () => {
  const people = [{ id: "isa", name: "Isa" }, { id: "isavdl", name: "Isa van der Laan" }, { id: "dean", name: "Dean Vermaas" }];
  assert.deepEqual(findMentions("Kun jij dit oppakken @Isa van der Laan?", people), ["isavdl"]);
  assert.deepEqual(findMentions("@dean vermaas en @Isa, kijken jullie mee?", people).sort(), ["dean", "isa"]);
  assert.deepEqual(findMentions("mail@Isa.nl", people), []);
  const parts = splitMentions("Hoi @Dean Vermaas!", ["Dean Vermaas"]);
  assert.deepEqual(parts, [{ text: "Hoi ", mention: false }, { text: "@Dean Vermaas", mention: true }, { text: "!", mention: false }]);
});

test("sorteerwaarde tussen kaarten", () => {
  assert.equal(between(null, null), 1000);
  assert.equal(between(1000, 2000), 1500);
  assert.equal(between(null, 1000), 0);
  assert.equal(between(3000, null), 4000);
});

test("voorkeuren: thema wijzigen bewaart meldingsvoorkeuren", async () => {
  const { readPreferences, preferencesPatchSchema } = await import("../src/lib/preferences");
  const stored = { theme: "dark", notifications: { email: { "task.assigned": false } } };
  const patch = preferencesPatchSchema.parse({ scheme: "dusk" });
  const next = readPreferences({ ...stored, ...patch });
  assert.equal(next.scheme, "dusk");
  assert.deepEqual(next.notifications, { email: { "task.assigned": false } });
});
