/**
 * Basisgegevens (geen testdata). Veilig om bij iedere deploy uit te voeren:
 * - bedrijfsinstellingen-rij
 * - QR-generator als tool
 * - systeemrollen met standaardrechten. Bestaande rollen worden NIET overschreven
 *   (rechten zijn instelbaar in de applicatie); ontbrekende rollen worden aangemaakt.
 */
import { PrismaClient } from "@prisma/client";
import { DEFAULT_ROLES } from "../src/lib/permissions";
import { DEFAULT_MAINTENANCE_ITEMS } from "../src/lib/websites";
import { DEFAULT_DEPARTMENTS, DEFAULT_DISCIPLINES } from "../src/lib/organization";
import { DEFAULT_TEMPLATES } from "../src/lib/projects";
import { INTERNAL_TOOLS, internalHref } from "../src/lib/tools";
import { DEFAULT_STAGES } from "../src/lib/sales";
import { DEFAULT_TEMPLATES as ONBOARDING_TEMPLATES } from "../src/lib/onboarding";
import { DEFAULT_REPORT_TEMPLATES, blocksFromTemplate } from "../src/lib/reports";
import { randomBytes } from "node:crypto";
const db = new PrismaClient();

async function main() {
  await db.companySettings.upsert({ where: { id: "default" }, update: {}, create: { id: "default", companyName: "De Leo Media" } });

  const qr = await db.externalTool.findFirst({ where: { url: "https://qr.deleomedia.nl" } });
  if (!qr) {
    await db.externalTool.create({
      data: { name: "QR-generator", url: "https://qr.deleomedia.nl", description: "QR-codes maken en beheren", icon: "qr", sortOrder: 10, category: "Marketing" },
    });
  } else if (!qr.category) {
    await db.externalTool.update({ where: { id: qr.id }, data: { category: "Marketing" } });
  }
  // Interne tools (code-registry): alleen ontbrekende aanmaken; beheerders bepalen daarna zichtbaarheid en volgorde
  for (const [i, t] of INTERNAL_TOOLS.entries()) {
    const exists = await db.externalTool.findUnique({ where: { internalKey: t.key } });
    if (!exists) {
      await db.externalTool.create({ data: { name: t.name, url: internalHref(t.key), description: t.description, icon: t.icon, category: t.category, kind: "INTERNAL", internalKey: t.key, openMode: "EMBED", sortOrder: 20 + i * 10 } });
    }
  }

  for (const r of DEFAULT_ROLES) {
    const existing = await db.role.findUnique({ where: { key: r.key } });
    if (existing) continue;
    await db.role.create({
      data: {
        key: r.key, name: r.name, description: r.description, isSystem: true, isAdditional: !!r.isAdditional,
        requiresTwoFactor: !!r.requiresTwoFactor, sortOrder: r.sortOrder,
        permissions: { create: r.permissions },
      },
    });
  }
  // Vakgebieden en afdelingen: alleen ontbrekende aanmaken (instelbaar in de app)
  for (const [i, d] of DEFAULT_DISCIPLINES.entries()) {
    await db.discipline.upsert({ where: { key: d.key }, update: {}, create: { key: d.key, name: d.name, domain: d.domain, sortOrder: (i + 1) * 10 } });
  }
  if ((await db.department.count()) === 0) {
    for (const [i, name] of DEFAULT_DEPARTMENTS.entries()) await db.department.create({ data: { name, sortOrder: (i + 1) * 10 } });
  }
  // Projecttemplates (masterplan §12.2): alleen als er nog geen enkele template is, daarna zelf beheerd
  if ((await db.projectTemplate.count()) === 0) {
    for (const [i, t] of DEFAULT_TEMPLATES.entries()) {
      await db.projectTemplate.create({
        data: {
          name: t.name, projectType: t.projectType, description: t.description, sortOrder: (i + 1) * 10,
          phases: { create: t.phases.map((ph, j) => ({ name: ph.name, sortOrder: j, taskTitles: ph.tasks ?? [] })) },
        },
      });
    }
  }
  // Salespipeline (masterplan §8.1): standaardfases alleen als er nog geen enkele fase is, daarna zelf beheerd
  if ((await db.salesStage.count()) === 0) {
    for (const [i, st] of DEFAULT_STAGES.entries()) await db.salesStage.create({ data: { ...st, sortOrder: (i + 1) * 10 } });
  }
  // Fase 10: onboardingtemplates (masterplan §20), alleen als er nog geen zijn
  if ((await db.onboardingTemplate.count()) === 0) {
    for (const [i, t] of ONBOARDING_TEMPLATES.entries()) {
      await db.onboardingTemplate.create({ data: { name: t.name, description: t.description, sortOrder: (i + 1) * 10,
        items: { create: t.items.map((it, n) => ({ title: it.title, category: it.category, kind: it.kind, instructions: it.instructions, link: it.link ?? null, required: it.required ?? true, blocksProject: it.blocksProject ?? false, sortOrder: n })) } } });
    }
  }
  // Fase 11: rapportagesjablonen (masterplan §18.3), alleen als er nog geen zijn
  if ((await db.reportTemplate.count()) === 0) {
    for (const [i, t] of DEFAULT_REPORT_TEMPLATES.entries()) {
      const blocks = blocksFromTemplate(t.blocks, () => randomBytes(6).toString("base64url"));
      await db.reportTemplate.create({ data: { name: t.name, type: t.type, description: t.description, sortOrder: (i + 1) * 10, blocks } });
    }
  }
  // Fase 12A: standaard onderhoudschecklist voor websites
  if ((await db.maintenanceTemplate.count()) === 0) {
    await db.maintenanceTemplate.create({ data: { name: "Standaard onderhoud", items: DEFAULT_MAINTENANCE_ITEMS, isDefault: true } });
  }
  console.log("Seed voltooid.");
}

main().finally(() => db.$disconnect());
