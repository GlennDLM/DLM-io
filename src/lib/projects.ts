/**
 * Projecten – gedeelde, pure logica: labels, standaardtemplates (masterplan §12.2),
 * voortgang en afhankelijkheden.
 */
import type { Tone } from "@/components/ui/badge";

export const PROJECT_STATUS = {
  PLANNED: { label: "Gepland", tone: "neutral" },
  ACTIVE: { label: "Lopend", tone: "web" },
  ON_HOLD: { label: "Gepauzeerd", tone: "warning" },
  DELIVERED: { label: "Opgeleverd", tone: "content" },
  CLOSED: { label: "Afgesloten", tone: "success" },
  CANCELLED: { label: "Geannuleerd", tone: "neutral" },
} as const satisfies Record<string, { label: string; tone: Tone }>;
export type ProjectStatusKey = keyof typeof PROJECT_STATUS;
export const PROJECT_STATUS_KEYS = Object.keys(PROJECT_STATUS) as ProjectStatusKey[];
export const PROJECT_CLOSED: ProjectStatusKey[] = ["CLOSED", "CANCELLED"];

export const DELIVERABLE_STATUS = {
  TODO: { label: "Nog te doen", tone: "neutral" },
  READY: { label: "Klaar voor oplevering", tone: "accent" },
  DELIVERED: { label: "Opgeleverd", tone: "web" },
  REVISION: { label: "Revisie gevraagd", tone: "warning" },
  APPROVED: { label: "Akkoord klant", tone: "success" },
} as const satisfies Record<string, { label: string; tone: Tone }>;
export type DeliverableStatusKey = keyof typeof DELIVERABLE_STATUS;
export const DELIVERABLE_STATUS_KEYS = Object.keys(DELIVERABLE_STATUS) as DeliverableStatusKey[];

export const formatProjectNumber = (n: number) => `P-${String(n).padStart(4, "0")}`;
export function parseProjectNumber(v: string): number | null {
  const m = /^\s*p-?\s*0*(\d{1,7})\s*$/i.exec(v);
  return m ? Number(m[1]) : null;
}

/** Standaardtemplates uit masterplan §12.2 (worden eenmalig klaargezet; daarna zelf aan te passen). */
export const DEFAULT_TEMPLATES: { name: string; projectType: string; description: string; phases: { name: string; tasks?: string[] }[] }[] = [
  { name: "Website", projectType: "Website", description: "Van intake tot livegang.", phases: [
    { name: "Intake", tasks: ["Intakegesprek", "Sitemap en wensen vastleggen"] },
    { name: "Ontwerp", tasks: ["Wireframes", "Visueel ontwerp homepage"] },
    { name: "Development", tasks: ["Thema en pagina's bouwen", "Content invoeren"] },
    { name: "Feedback", tasks: ["Feedbackronde klant verwerken"] },
    { name: "Livegang", tasks: ["Livegangschecklist", "Website live zetten"] },
  ] },
  { name: "Huisstijl", projectType: "Huisstijl", description: "Logo en huisstijl.", phases: [
    { name: "Briefing", tasks: ["Briefing en moodboard"] }, { name: "Concepten", tasks: ["Drie conceptrichtingen"] },
    { name: "Revisies" }, { name: "Akkoord" }, { name: "Oplevering", tasks: ["Huisstijlhandboek en bestanden"] },
  ] },
  { name: "Fotografie", projectType: "Fotografie", description: "Shoot van briefing tot oplevering.", phases: [
    { name: "Briefing", tasks: ["Shotlist opstellen"] }, { name: "Planning", tasks: ["Locatie en datum vastleggen"] },
    { name: "Shoot" }, { name: "Nabewerking", tasks: ["Selectie en bewerking"] }, { name: "Oplevering" },
  ] },
  { name: "Content", projectType: "Content", description: "Video- of socialcontent.", phases: [
    { name: "Idee" }, { name: "Script", tasks: ["Script schrijven"] }, { name: "Opname" }, { name: "Montage" }, { name: "Akkoord" }, { name: "Publicatie", tasks: ["Inplannen en publiceren"] },
  ] },
  { name: "Advertising", projectType: "Advertising", description: "Campagne opzetten en optimaliseren.", phases: [
    { name: "Strategie", tasks: ["Doelgroep en budget bepalen"] }, { name: "Creatives", tasks: ["Advertentieteksten en visuals"] },
    { name: "Setup", tasks: ["Campagne en tracking inrichten"] }, { name: "Live" }, { name: "Optimalisatie" },
  ] },
  { name: "Drone", projectType: "Drone", description: "Droneopname met vergunningen.", phases: [
    { name: "Briefing" }, { name: "Voorbereiding", tasks: ["Vluchtplan en toestemmingen"] }, { name: "Opname" }, { name: "Montage" }, { name: "Oplevering" },
  ] },
  { name: "SEO", projectType: "SEO", description: "Zoekmachine- en AI-zichtbaarheid.", phases: [
    { name: "Audit", tasks: ["Technische audit", "Zoekwoordonderzoek"] }, { name: "Strategie" }, { name: "Uitvoering" }, { name: "Meting" }, { name: "Rapportage" },
  ] },
  { name: "Drukwerk", projectType: "Drukwerk", description: "Ontwerp tot levering.", phases: [
    { name: "Briefing" }, { name: "Ontwerp" }, { name: "Proefdruk", tasks: ["Proefdruk aanvragen"] }, { name: "Akkoord" }, { name: "Bestelling" }, { name: "Levering" },
  ] },
];

/** Voortgang in procent: afgeronde taken van alle (niet-geannuleerde) taken; zonder taken: fases. */
export function projectProgress(tasks: { status: string }[], phases: { status: string }[]): number {
  const relevant = tasks.filter((t) => t.status !== "CANCELLED");
  if (relevant.length) return Math.round((relevant.filter((t) => t.status === "DONE" || t.status === "APPROVED").length / relevant.length) * 100);
  if (phases.length) return Math.round((phases.filter((p) => p.status === "DONE").length / phases.length) * 100);
  return 0;
}

/**
 * Zou de afhankelijkheid "taak wacht op dependsOn" een kring maken?
 * `edges` = bestaande afhankelijkheden (taskId wacht op dependsOnId).
 */
export function createsCycle(taskId: string, dependsOnId: string, edges: { taskId: string; dependsOnId: string }[]): boolean {
  if (taskId === dependsOnId) return true;
  // Kring als dependsOn (direct of indirect) al op taskId wacht.
  const waitsOn = new Map<string, string[]>();
  for (const e of edges) waitsOn.set(e.taskId, [...(waitsOn.get(e.taskId) ?? []), e.dependsOnId]);
  const seen = new Set<string>();
  const stack = [dependsOnId];
  while (stack.length) {
    const cur = stack.pop()!;
    if (cur === taskId) return true;
    if (seen.has(cur)) continue;
    seen.add(cur);
    stack.push(...(waitsOn.get(cur) ?? []));
  }
  return false;
}

/** Hoe staat het project ervoor ten opzichte van de deadline? */
export function deadlineState(deadline: Date | null, today: Date, progress: number, closed: boolean): "none" | "ok" | "soon" | "late" {
  if (!deadline || closed) return "none";
  const days = Math.round((deadline.getTime() - today.getTime()) / 86_400_000);
  if (days < 0) return "late";
  if (days <= 7 && progress < 90) return "soon";
  return "ok";
}

// ───────────────────────── Wie wacht op wie ─────────────────────────

export type WaitTask = { id: string; number: number; title: string; status: string; parentId: string | null; assignee: { id: string; name: string } | null };
export type WaitEdge = { taskId: string; dependsOnId: string };
export type WaitRow<TT extends WaitTask = WaitTask> = { waiter: TT; blocker: TT; kind: "afhankelijkheid" | "subtaak"; open: boolean };

const DONE = ["DONE", "APPROVED", "CANCELLED"];
export const isTaskDone = (status: string) => DONE.includes(status);

/**
 * Wie wacht op wie binnen een project. Een taak wacht op:
 *  - taken waarvan hij afhankelijk is ("afhankelijkheid"), en
 *  - zijn eigen open subtaken ("subtaak"): een hoofdtaak is pas af als de subtaken af zijn.
 * Geeft alle relaties, per persoon wie op wie wacht, en de knelpunten: open taken die anderen
 * tegenhouden en zelf nergens op wachten (daar kan het team mee verder), met het aantal taken
 * dat er direct of indirect op wacht.
 */
export function waitOverview<TT extends WaitTask>(tasks: TT[], edges: WaitEdge[]) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const rows: WaitRow<TT>[] = [];
  for (const e of edges) {
    const waiter = byId.get(e.taskId), blocker = byId.get(e.dependsOnId);
    if (waiter && blocker) rows.push({ waiter, blocker, kind: "afhankelijkheid", open: !isTaskDone(waiter.status) && !isTaskDone(blocker.status) });
  }
  for (const t of tasks) {
    if (!t.parentId) continue;
    const parent = byId.get(t.parentId);
    if (parent) rows.push({ waiter: parent, blocker: t, kind: "subtaak", open: !isTaskDone(parent.status) && !isTaskDone(t.status) });
  }
  const open = rows.filter((r) => r.open);

  // Per wachtende persoon: op wie (en voor welke taken)
  const people = new Map<string, { name: string; waitsOn: Map<string, { name: string; rows: WaitRow<TT>[] }> }>();
  for (const r of open) {
    const w = r.waiter.assignee ?? { id: "-", name: "Niemand" };
    const b = r.blocker.assignee ?? { id: "-", name: "Niemand" };
    if (!people.has(w.id)) people.set(w.id, { name: w.name, waitsOn: new Map() });
    const p = people.get(w.id)!;
    if (!p.waitsOn.has(b.id)) p.waitsOn.set(b.id, { name: b.name, rows: [] });
    p.waitsOn.get(b.id)!.rows.push(r);
  }

  // Knelpunten: open blokkers zonder eigen open blokkades; tel wie er (indirect) op wacht.
  const waitersOf = new Map<string, string[]>();
  const blockedSet = new Set<string>();
  for (const r of open) {
    waitersOf.set(r.blocker.id, [...(waitersOf.get(r.blocker.id) ?? []), r.waiter.id]);
    blockedSet.add(r.waiter.id);
  }
  const bottlenecks = [...waitersOf.keys()].filter((id) => !blockedSet.has(id)).map((id) => {
    const seen = new Set<string>();
    const stack = [...(waitersOf.get(id) ?? [])];
    while (stack.length) { const cur = stack.pop()!; if (seen.has(cur)) continue; seen.add(cur); stack.push(...(waitersOf.get(cur) ?? [])); }
    return { task: byId.get(id)!, direct: waitersOf.get(id)!.length, total: seen.size };
  }).sort((a, b) => b.total - a.total || a.task.number - b.task.number);

  return {
    rows: rows.sort((a, b) => Number(b.open) - Number(a.open) || a.waiter.number - b.waiter.number),
    people: [...people.values()].map((p) => ({ name: p.name, waitsOn: [...p.waitsOn.values()] })).sort((a, b) => a.name.localeCompare(b.name, "nl")),
    bottlenecks,
    blockedCount: blockedSet.size,
  };
}
