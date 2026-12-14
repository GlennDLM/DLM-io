"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import type { ActionResult } from "@/lib/action-result";
import { requireActionPermission } from "@/server/auth/current-user";
import { clientIp, guard, UserFacingError } from "@/server/auth/guard";
import { POLICY } from "@/server/auth/policy";
import { logClientEvent } from "@/server/clients";

export type TrashKind = "tool" | "client" | "task" | "project" | "lead" | "quote" | "service" | "contract" | "onboarding" | "transfer" | "report" | "website" | "hosting";

/** Eén plek per soort: ophalen, herstellen en definitief verwijderen. */
const KINDS = {
  tool: {
    label: "Tool", entityType: "external_tool",
    find: (id: string) => db.externalTool.findFirst({ where: { id, deletedAt: { not: null } }, select: { name: true, deletedAt: true } }),
    restore: async (id: string) => { await db.externalTool.update({ where: { id }, data: { deletedAt: null } }); },
    purge: async (id: string) => { await db.externalTool.delete({ where: { id } }); },
  },
  client: {
    label: "Klant", entityType: "client",
    find: (id: string) => db.client.findFirst({ where: { id, deletedAt: { not: null } }, select: { name: true, deletedAt: true } }),
    restore: async (id: string, actor: { id: string; name: string }) => {
      await db.$transaction(async (tx) => {
        await tx.client.update({ where: { id }, data: { deletedAt: null } });
        await logClientEvent(tx, id, actor, "restored", "Klant hersteld uit de prullenbak");
      });
    },
    // Verwijdert ook contactpersonen, notities en het klantlogboek (cascade). Het auditlog blijft.
    purge: async (id: string) => { await db.client.delete({ where: { id } }); },
  },
  task: {
    label: "Taak", entityType: "task",
    find: (id: string) => db.task.findFirst({ where: { id, deletedAt: { not: null } }, select: { title: true, deletedAt: true } }).then((t) => (t ? { name: t.title, deletedAt: t.deletedAt } : null)),
    restore: async (id: string, actor: { id: string; name: string }) => {
      await db.$transaction(async (tx) => {
        await tx.task.update({ where: { id }, data: { deletedAt: null } });
        await tx.taskEvent.create({ data: { taskId: id, type: "restored", summary: "Hersteld uit de prullenbak", actorId: actor.id, actorLabel: actor.name } });
      });
    },
    // Verwijdert ook subtaken, checklist, reacties en het taaklogboek (cascade). Het auditlog blijft.
    purge: async (id: string) => { await db.task.delete({ where: { id } }); },
  },
  project: {
    label: "Project", entityType: "project",
    find: (id: string) => db.project.findFirst({ where: { id, deletedAt: { not: null } }, select: { name: true, deletedAt: true } }),
    restore: async (id: string, actor: { id: string; name: string }) => {
      await db.$transaction(async (tx) => {
        await tx.project.update({ where: { id }, data: { deletedAt: null } });
        await tx.projectEvent.create({ data: { projectId: id, type: "restored", summary: "Hersteld uit de prullenbak", actorId: actor.id, actorLabel: actor.name } });
      });
    },
    // Verwijdert fases, mijlpalen, opleveringen en het logboek; taken blijven bestaan (zonder project). Het auditlog blijft.
    purge: async (id: string) => { await db.project.delete({ where: { id } }); },
  },
  lead: {
    label: "Lead", entityType: "lead",
    find: (id: string) => db.lead.findFirst({ where: { id, deletedAt: { not: null } }, select: { title: true, deletedAt: true } }).then((l) => (l ? { name: l.title, deletedAt: l.deletedAt } : null)),
    restore: async (id: string, actor: { id: string; name: string }) => {
      await db.$transaction(async (tx) => {
        await tx.lead.update({ where: { id }, data: { deletedAt: null } });
        await tx.leadActivity.create({ data: { leadId: id, type: "SYSTEM", body: "Hersteld uit de prullenbak", authorId: actor.id } });
      });
    },
    // Verwijdert ook de leadhistorie (cascade); offertes blijven bestaan, zonder lead. Het auditlog blijft.
    purge: async (id: string) => { await db.lead.delete({ where: { id } }); },
  },
  quote: {
    label: "Offerte", entityType: "quote",
    find: (id: string) => db.quote.findFirst({ where: { id, deletedAt: { not: null } }, select: { title: true, deletedAt: true } }).then((q) => (q ? { name: q.title, deletedAt: q.deletedAt } : null)),
    restore: async (id: string, actor: { id: string; name: string }) => {
      await db.$transaction(async (tx) => {
        await tx.quote.update({ where: { id }, data: { deletedAt: null } });
        await tx.quoteEvent.create({ data: { quoteId: id, type: "restored", summary: "Hersteld uit de prullenbak", actorId: actor.id } });
      });
    },
    // Verwijdert ook regels, bewaarde versies en de historie (cascade). Geaccepteerde offertes kunnen niet in de prullenbak komen.
    purge: async (id: string) => { await db.quote.delete({ where: { id } }); },
  },
  service: {
    label: "Dienst", entityType: "service",
    find: (id: string) => db.service.findFirst({ where: { id, deletedAt: { not: null } }, select: { name: true, deletedAt: true } }),
    restore: async (id: string) => { await db.service.update({ where: { id }, data: { deletedAt: null } }); },
    // Offerteregels die naar deze dienst verwezen blijven bestaan (met hun eigen omschrijving en prijs).
    purge: async (id: string) => { await db.service.delete({ where: { id } }); },
  },
  contract: {
    label: "Contract", entityType: "contract",
    find: (id: string) => db.contract.findFirst({ where: { id, deletedAt: { not: null } }, select: { title: true, deletedAt: true } }).then((c) => (c ? { name: c.title, deletedAt: c.deletedAt } : null)),
    restore: async (id: string, actor: { id: string; name: string }) => {
      await db.$transaction(async (tx) => {
        await tx.contract.update({ where: { id }, data: { deletedAt: null } });
        await tx.contractEvent.create({ data: { contractId: id, type: "restored", summary: "Hersteld uit de prullenbak", actorId: actor.id, actorLabel: actor.name } });
      });
    },
    // Verwijdert regels, deliverables, terugkerend werk, het uitvoeringslog en de historie (cascade).
    // Facturatieverzoeken, taken en onboardings blijven bestaan, zonder koppeling. Alleen concept- of beëindigde contracten kunnen in de prullenbak.
    purge: async (id: string) => {
      await db.$transaction(async (tx) => {
        await tx.storedFile.updateMany({ where: { contractId: id }, data: { deletedAt: new Date() } });
        await tx.contract.delete({ where: { id } });
      });
    },
  },
  onboarding: {
    label: "Onboarding", entityType: "onboarding",
    find: (id: string) => db.onboarding.findFirst({ where: { id, deletedAt: { not: null } }, select: { title: true, deletedAt: true } }).then((o) => (o ? { name: o.title, deletedAt: o.deletedAt } : null)),
    restore: async (id: string, actor: { id: string; name: string }) => {
      await db.$transaction(async (tx) => {
        await tx.onboarding.update({ where: { id }, data: { deletedAt: null } });
        await tx.onboardingEvent.create({ data: { onboardingId: id, summary: "Hersteld uit de prullenbak", actorId: actor.id, actorLabel: actor.name } });
      });
    },
    // Verwijdert onderdelen en historie (cascade). Aangeleverde bestanden worden losgekoppeld en als verwijderd gemarkeerd.
    purge: async (id: string) => {
      await db.$transaction(async (tx) => {
        await tx.storedFile.updateMany({ where: { onboardingItem: { onboardingId: id } }, data: { deletedAt: new Date() } });
        await tx.onboarding.delete({ where: { id } });
      });
    },
  },
  transfer: {
    label: "Transfer", entityType: "transfer",
    find: (id: string) => db.transfer.findFirst({ where: { id, deletedAt: { not: null } }, select: { title: true, deletedAt: true, files: { select: { name: true }, take: 1 } } })
      .then((t) => (t ? { name: t.title || t.files[0]?.name || "Transfer", deletedAt: t.deletedAt } : null)),
    // De bestanden zijn al weg (ingetrokken of verlopen); herstellen zet alleen de regel terug in het overzicht.
    restore: async (id: string) => { await db.transfer.update({ where: { id }, data: { deletedAt: null } }); },
    // Verwijdert ook de bestandsregels en het downloadlog (cascade). Het auditlog blijft.
    purge: async (id: string) => { await db.transfer.delete({ where: { id } }); },
  },
  report: {
    label: "Rapportage", entityType: "report",
    find: (id: string) => db.report.findFirst({ where: { id, deletedAt: { not: null } }, select: { title: true, deletedAt: true } }).then((r) => (r ? { name: r.title, deletedAt: r.deletedAt } : null)),
    // Gedeelde links bleven ingetrokken bij het verwijderen; die moet je zo nodig opnieuw delen.
    restore: async (id: string, actor: { id: string; name: string }) => {
      await db.$transaction(async (tx) => {
        await tx.report.update({ where: { id }, data: { deletedAt: null } });
        await tx.reportEvent.create({ data: { reportId: id, summary: "Hersteld uit de prullenbak", actorId: actor.id, actorLabel: actor.name } });
      });
    },
    // Verwijdert versies, deellinks en historie (cascade). Afbeeldingen worden losgekoppeld en als verwijderd gemarkeerd.
    purge: async (id: string) => {
      await db.$transaction(async (tx) => {
        await tx.storedFile.updateMany({ where: { reportId: id }, data: { deletedAt: new Date() } });
        await tx.report.delete({ where: { id } });
      });
    },
  },
  website: {
    label: "Website", entityType: "website",
    find: (id: string) => db.clientWebsite.findFirst({ where: { id, deletedAt: { not: null } }, select: { url: true, deletedAt: true } }).then((w) => (w ? { name: w.url.replace(/^https?:\/\//, ""), deletedAt: w.deletedAt } : null)),
    restore: async (id: string, actor: { id: string; name: string }) => {
      await db.$transaction(async (tx) => {
        const w = await tx.clientWebsite.update({ where: { id }, data: { deletedAt: null } });
        await tx.websiteEvent.create({ data: { websiteId: id, summary: "Hersteld uit de prullenbak", actorId: actor.id, actorLabel: actor.name } });
        await logClientEvent(tx, w.clientId, actor, "website.added", `Website ${w.url} hersteld uit de prullenbak`);
      });
    },
    // Verwijdert briefing, sitemap, onderhoudshistorie en logboek (cascade). Afbeeldingen worden als verwijderd gemarkeerd.
    purge: async (id: string) => {
      await db.$transaction(async (tx) => {
        await tx.storedFile.updateMany({ where: { websiteId: id }, data: { deletedAt: new Date() } });
        await tx.clientWebsite.delete({ where: { id } });
      });
    },
  },
  hosting: {
    label: "Hosting/domein", entityType: "hosting",
    find: (id: string) => db.hostingAsset.findFirst({ where: { id, deletedAt: { not: null } }, select: { name: true, deletedAt: true } }),
    restore: async (id: string, actor: { id: string; name: string }) => {
      const a = await db.hostingAsset.findUniqueOrThrow({ where: { id } });
      if (a.kind === "DOMAIN" && (await db.hostingAsset.count({ where: { kind: "DOMAIN", name: a.name, deletedAt: null, status: { not: "ENDED" }, id: { not: id } } }))) {
        throw new UserFacingError(`${a.name} staat inmiddels opnieuw in de inventaris; herstellen zou een dubbel domein geven.`);
      }
      await db.$transaction(async (tx) => {
        await tx.hostingAsset.update({ where: { id }, data: { deletedAt: null } });
        await tx.hostingEvent.create({ data: { assetId: id, summary: "Hersteld uit de prullenbak", actorId: actor.id, actorLabel: actor.name } });
      });
    },
    // Verwijdert de historie (cascade). Facturatieverzoeken blijven bestaan, zonder koppeling.
    purge: async (id: string) => { await db.hostingAsset.delete({ where: { id } }); },
  },
} as const;

export async function restoreItem(kind: TrashKind, id: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("prullenbak.herstellen");
    const k = KINDS[kind];
    if (!k) throw new UserFacingError("Onbekend type.");
    const t = await k.find(id);
    if (!t) return { ok: false, message: "Dit item staat niet (meer) in de prullenbak." };
    await k.restore(id, actor);
    await writeAudit({ action: `${kind}.restore`, entityType: k.entityType, entityId: id, actor, summary: `${k.label} “${t.name}” hersteld uit de prullenbak` });
    revalidatePath("/", "layout");
    return { ok: true, message: `“${t.name}” is hersteld.` };
  });
}

/** Definitief verwijderen: alleen met apart recht, na de bewaartermijn en met getypte bevestiging. */
export async function purgeItem(kind: TrashKind, id: string, confirmation: string): Promise<ActionResult> {
  return guard(async () => {
    const actor = await requireActionPermission("definitief_verwijderen.verwijderen");
    if (confirmation !== "VERWIJDEREN") throw new UserFacingError("Typ VERWIJDEREN om te bevestigen.");
    const k = KINDS[kind];
    if (!k) throw new UserFacingError("Onbekend type.");
    const t = await k.find(id);
    if (!t?.deletedAt) return { ok: false, message: "Dit item staat niet (meer) in de prullenbak." };
    if (Date.now() - t.deletedAt.getTime() < POLICY.trashRetentionDays * 86_400_000) throw new UserFacingError(`Definitief verwijderen kan pas na de bewaartermijn van ${POLICY.trashRetentionDays} dagen.`);
    await k.purge(id);
    await writeAudit({ action: "security.purged", entityType: k.entityType, entityId: id, actor, ipAddress: await clientIp(), summary: `${k.label} “${t.name}” definitief verwijderd` });
    revalidatePath("/prullenbak");
    return { ok: true, message: "Definitief verwijderd." };
  });
}
