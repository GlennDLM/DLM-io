import { db } from "@/lib/db";
import { formatClientNumber, parseClientNumber } from "@/lib/clients";
import { getCurrentUser } from "@/server/auth/current-user";
import { clientScopeWhere, contactSearchWhere } from "@/server/clients";
import { taskScopeWhere } from "@/server/tasks";
import { formatTaskNumber, parseTaskNumber } from "@/lib/tasks";
import { projectScopeWhere } from "@/server/projects";
import { formatProjectNumber, parseProjectNumber } from "@/lib/projects";
import { leadCode, quoteCode } from "@/lib/sales";
import { leadScopeWhere } from "@/server/sales";
import { quoteScopeWhere } from "@/server/quotes";
import { contractScopeWhere } from "@/server/contracts";
import { contractCode } from "@/lib/contracts";

/** Server-side zoeken voor Ctrl+K: alleen gegevens binnen de eigen rechten. */
export async function GET(req: Request) {
  const me = await getCurrentUser();
  if (!me) return Response.json({ results: [] }, { status: 401 });
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return Response.json({ results: [] });
  const scope = await clientScopeWhere(me, "klanten.bekijken");
  const taskScope = await taskScopeWhere(me, "taken.bekijken");
  const tnum = parseTaskNumber(q);
  const tasks = taskScope ? await db.task.findMany({
    where: { AND: [{ deletedAt: null }, taskScope, { OR: [{ title: { contains: q, mode: "insensitive" } }, ...(tnum !== null ? [{ number: tnum }] : [])] }] },
    orderBy: [{ completedAt: { sort: "asc", nulls: "first" } }, { updatedAt: "desc" }], take: 5, select: { id: true, number: true, title: true, client: { select: { name: true } } },
  }) : [];
  const taskResults = tasks.map((t) => ({ id: `task-${t.id}`, kind: "task", label: t.title, sub: `Taak · ${formatTaskNumber(t.number)}${t.client ? ` · ${t.client.name}` : ""}`, href: `/taken/${t.id}` }));
  const projectScope = await projectScopeWhere(me, "projecten.bekijken");
  const pnum = parseProjectNumber(q);
  const projects = projectScope ? await db.project.findMany({
    where: { AND: [{ deletedAt: null }, projectScope, { OR: [{ name: { contains: q, mode: "insensitive" } }, ...(pnum !== null ? [{ number: pnum }] : [])] }] },
    orderBy: { updatedAt: "desc" }, take: 5, select: { id: true, number: true, name: true, client: { select: { name: true } } },
  }) : [];
  const projectResults = projects.map((p) => ({ id: `project-${p.id}`, kind: "project", label: p.name, sub: `Project · ${formatProjectNumber(p.number)}${p.client ? ` · ${p.client.name}` : ""}`, href: `/projecten/${p.id}` }));
  // Leads/kansen en offertes (L-0001 / O-0001 of op titel en bedrijfsnaam)
  const [leadScope, quoteScope, contractScope] = await Promise.all([leadScopeWhere(me, "sales.bekijken"), quoteScopeWhere(me, "offertes.bekijken"), contractScopeWhere(me, "contracten.bekijken")]);
  const cnum = /^c-?\d+$/i.test(q) ? Number(q.replace(/\D/g, "")) : null;
  const lnum = /^l-?\d+$/i.test(q) ? Number(q.replace(/\D/g, "")) : null;
  const onum = /^o-?\d+$/i.test(q) ? Number(q.replace(/\D/g, "")) : null;
  const ci = { contains: q, mode: "insensitive" as const };
  const [leads, quotes, contracts] = await Promise.all([
    leadScope ? db.lead.findMany({ where: { AND: [{ deletedAt: null }, leadScope, { OR: [{ title: ci }, { companyName: ci }, { contactName: ci }, ...(lnum !== null ? [{ number: lnum }] : [])] }] },
      orderBy: { updatedAt: "desc" }, take: 5, select: { id: true, number: true, title: true, kind: true, companyName: true, client: { select: { name: true } } } }) : [],
    quoteScope ? db.quote.findMany({ where: { AND: [{ deletedAt: null }, quoteScope, { OR: [{ title: ci }, { client: { name: ci } }, ...(onum !== null ? [{ number: onum }] : [])] }] },
      orderBy: { updatedAt: "desc" }, take: 5, select: { id: true, number: true, title: true, client: { select: { name: true } }, lead: { select: { companyName: true } } } }) : [],
    contractScope ? db.contract.findMany({ where: { AND: [{ deletedAt: null }, contractScope, { OR: [{ title: ci }, { client: { name: ci } }, ...(cnum !== null ? [{ number: cnum }] : [])] }] },
      orderBy: { updatedAt: "desc" }, take: 5, select: { id: true, number: true, title: true, client: { select: { name: true } } } }) : [],
  ]);
  const salesResults = [
    ...leads.map((l) => ({ id: `lead-${l.id}`, kind: "lead", label: l.title, sub: `${l.kind === "OPPORTUNITY" ? "Kans" : "Lead"} · ${leadCode(l.number)}${l.client?.name ?? l.companyName ? ` · ${l.client?.name ?? l.companyName}` : ""}`, href: `/sales/leads/${l.id}` })),
    ...quotes.map((o) => ({ id: `quote-${o.id}`, kind: "quote", label: o.title, sub: `Offerte · ${quoteCode(o.number)}${o.client?.name ?? o.lead?.companyName ? ` · ${o.client?.name ?? o.lead?.companyName}` : ""}`, href: `/sales/offertes/${o.id}` })),
    ...contracts.map((c) => ({ id: `contract-${c.id}`, kind: "contract", label: c.title, sub: `Contract · ${contractCode(c.number)} · ${c.client.name}`, href: `/sales/contracten/${c.id}` })),
  ];
  if (!scope) return Response.json({ results: [...projectResults, ...taskResults, ...salesResults] }, { headers: { "Cache-Control": "no-store" } });

  const contains = { contains: q, mode: "insensitive" as const };
  const num = parseClientNumber(q);
  const [clients, contacts] = await Promise.all([
    db.client.findMany({
      where: { AND: [{ deletedAt: null }, scope, { OR: [{ name: contains }, { legalName: contains }, { city: contains }, ...(num !== null ? [{ number: num }] : [])] }] },
      orderBy: { name: "asc" }, take: 6, select: { id: true, name: true, number: true, city: true },
    }),
    db.clientContact.findMany({
      where: { deletedAt: null, client: { AND: [{ deletedAt: null }, scope] }, ...contactSearchWhere(q) },
      orderBy: { firstName: "asc" }, take: 5, select: { id: true, firstName: true, lastName: true, jobTitle: true, client: { select: { id: true, name: true } } },
    }),
  ]);
  return Response.json({
    results: [
      ...clients.map((c) => ({ id: `client-${c.id}`, kind: "client", label: c.name, sub: `Klant · ${formatClientNumber(c.number)}${c.city ? ` · ${c.city}` : ""}`, href: `/klanten/${c.id}` })),
      ...projectResults,
      ...taskResults,
      ...salesResults,
      ...contacts.map((c) => ({ id: `contact-${c.id}`, kind: "contact", label: `${c.firstName} ${c.lastName}`.trim(), sub: `Contactpersoon · ${c.client.name}${c.jobTitle ? ` · ${c.jobTitle}` : ""}`, href: `/klanten/${c.client.id}` })),
    ],
  }, { headers: { "Cache-Control": "no-store" } });
}
