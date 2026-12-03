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
