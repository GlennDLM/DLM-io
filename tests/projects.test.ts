import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_TEMPLATES, createsCycle, deadlineState, formatProjectNumber, parseProjectNumber, projectProgress } from "../src/lib/projects";

test("projectnummers", () => {
  assert.equal(formatProjectNumber(3), "P-0003");
  assert.equal(parseProjectNumber("p-3"), 3);
  assert.equal(parseProjectNumber("Website"), null);
});

test("acht standaardtemplates uit het masterplan", () => {
  assert.deepEqual(DEFAULT_TEMPLATES.map((t) => t.name), ["Website", "Huisstijl", "Fotografie", "Content", "Advertising", "Drone", "SEO", "Drukwerk"]);
  assert.deepEqual(DEFAULT_TEMPLATES[0].phases.map((p) => p.name), ["Intake", "Ontwerp", "Development", "Feedback", "Livegang"]);
});

test("voortgang: taken (geannuleerd telt niet mee), anders fases", () => {
  assert.equal(projectProgress([{ status: "DONE" }, { status: "TODO" }, { status: "CANCELLED" }, { status: "APPROVED" }], []), 67);
  assert.equal(projectProgress([], [{ status: "DONE" }, { status: "ACTIVE" }, { status: "TODO" }, { status: "TODO" }]), 25);
  assert.equal(projectProgress([], []), 0);
});

test("afhankelijkheden: kringen worden herkend", () => {
  const edges = [{ taskId: "b", dependsOnId: "a" }, { taskId: "c", dependsOnId: "b" }];
  assert.equal(createsCycle("a", "c", edges), true);   // a wacht op c, c wacht (via b) op a
  assert.equal(createsCycle("c", "a", edges), false);
  assert.equal(createsCycle("a", "a", edges), true);
});

test("deadlinestatus", () => {
  const today = new Date("2026-12-03T00:00:00Z");
  assert.equal(deadlineState(new Date("2026-12-01T00:00:00Z"), today, 50, false), "late");
  assert.equal(deadlineState(new Date("2026-12-08T00:00:00Z"), today, 50, false), "soon");
  assert.equal(deadlineState(new Date("2026-12-08T00:00:00Z"), today, 95, false), "ok");
  assert.equal(deadlineState(new Date("2026-12-01T00:00:00Z"), today, 50, true), "none");
});

test("wie wacht op wie: afhankelijkheden, subtaken, personen en knelpunten", async () => {
  const { waitOverview } = await import("../src/lib/projects");
  const glenn = { id: "g", name: "Glenn" }, dean = { id: "d", name: "Dean" }, rianne = { id: "r", name: "Rianne" };
  const t = (id: string, n: number, assignee: typeof glenn | null, status = "TODO", parentId: string | null = null) => ({ id, number: n, title: id, status, parentId, assignee });
  const tasks = [
    t("design", 1, rianne), t("build", 2, glenn), t("live", 3, glenn), t("ads", 4, dean),
    t("foto", 5, rianne, "TODO", "design"), t("logo", 6, rianne, "DONE", "design"),
  ];
  const edges = [{ taskId: "build", dependsOnId: "design" }, { taskId: "live", dependsOnId: "build" }, { taskId: "ads", dependsOnId: "live" }];
  const o = waitOverview(tasks, edges);
  // design wacht op open subtaak foto; logo (af) telt niet als open
  assert.ok(o.rows.some((r) => r.kind === "subtaak" && r.waiter.id === "design" && r.blocker.id === "foto" && r.open));
  assert.ok(o.rows.some((r) => r.kind === "subtaak" && r.blocker.id === "logo" && !r.open));
  // Dean wacht op Glenn; Glenn wacht op Rianne en op zichzelf (live wacht op build)
  assert.deepEqual(o.people.find((p) => p.name === "Dean")!.waitsOn.map((w) => w.name), ["Glenn"]);
  assert.deepEqual(o.people.find((p) => p.name === "Glenn")!.waitsOn.map((w) => w.name).sort(), ["Glenn", "Rianne"]);
  // Knelpunt: foto (wacht nergens op) houdt design, build, live en ads tegen
  assert.equal(o.bottlenecks[0].task.id, "foto");
  assert.equal(o.bottlenecks[0].total, 4);
  assert.equal(o.blockedCount, 4);
});
