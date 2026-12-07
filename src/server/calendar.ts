import "server-only";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { EVENT_TYPE, type EventTypeKey } from "@/lib/hours";
import { ForbiddenError, type CurrentUser } from "@/server/auth/current-user";
import { UserFacingError } from "@/server/auth/guard";
import { scopeFor } from "@/server/clients";
import { FieldError, resolveLinks } from "@/server/hours";
import { emailNotifications, notify, type NewNotification } from "@/server/notifications";

/** Collega-ids binnen het bereik van een planningsrecht (team = afdeling, vakgebied = gedeeld vakgebied). */
export async function planningPeople(u: CurrentUser, perm: "planning.bekijken" | "planning.bewerken"): Promise<string[] | "all"> {
  const scope = scopeFor(u, perm);
  if (!scope) return [u.id];
  if (scope === "alles") return "all";
  if (scope === "eigen" || scope === "toegewezen") return [u.id];
  const me = await db.user.findUnique({ where: { id: u.id }, select: { departmentId: true, disciplines: { select: { disciplineId: true } } } });
  const where: Prisma.UserWhereInput = scope === "team" && me?.departmentId ? { departmentId: me.departmentId }
    : scope === "vakgebied" && me?.disciplines.length ? { disciplines: { some: { disciplineId: { in: me.disciplines.map((d) => d.disciplineId) } } } } : { id: u.id };
  const ids = (await db.user.findMany({ where: { ...where, status: { not: "DEACTIVATED" } }, select: { id: true } })).map((x) => x.id);
  return [...new Set([u.id, ...ids])];
}

/**
 * Welke agenda-items mag iemand zien?
 * Iedereen: bedrijfsagenda en verlof/afwezigheid van collega's (zonder reden), eigen items en uitnodigingen.
 * Met planningsrecht op team/vakgebied/alles: ook afspraken van die collega's.
 */
export async function eventVisibleWhere(u: CurrentUser): Promise<Prisma.CalendarEventWhereInput> {
  const people = await planningPeople(u, "planning.bekijken");
  if (people === "all") return {};
  return { OR: [{ companyWide: true }, { type: { in: ["LEAVE", "ABSENCE"] } }, { ownerId: { in: people } }, { attendees: { some: { userId: u.id } } }] };
}

/** Mag de gebruiker items van deze eigenaar bewerken? Eigen items met planning.bewerken; anderen binnen het bereik. */
async function canEditFor(u: CurrentUser, ownerId: string) {
  if (ownerId === u.id) return !!scopeFor(u, "planning.bewerken");
  const people = await planningPeople(u, "planning.bewerken");
  return people === "all" || people.includes(ownerId);
}
const canCompanyWide = (u: CurrentUser) => scopeFor(u, "planning.aanmaken") === "alles";

const amsterdamToUtc = (date: string, time: string) => {
  // Lokale tijd in Europe/Amsterdam → UTC (zomer-/wintertijd via Intl).
  const guess = new Date(`${date}T${time}:00Z`);
  const off = (d: Date) => {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Amsterdam", hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(d);
    const g = (t: string) => Number(parts.find((p) => p.type === t)!.value);
    return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour") % 24, g("minute")) - d.getTime();
  };
  return new Date(guess.getTime() - off(guess));
};

const id = z.string().trim().transform((v) => v || null);
export const eventSchema = z.object({
  title: z.string().trim().min(1, "Geef het item een titel").max(160),
  type: z.enum(Object.keys(EVENT_TYPE) as [EventTypeKey, ...EventTypeKey[]]).default("APPOINTMENT"),
  allDay: z.string().optional().transform((v) => v === "on"),
  startDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Kies een datum"),
  // Niet elk veld staat in elk formulier (bijv. geen tijden bij verlof): alles behalve titel en datum is optioneel.
  endDate: z.string().trim().optional().transform((v) => v || null),
  startTime: z.string().trim().optional().transform((v) => v || null),
  endTime: z.string().trim().optional().transform((v) => v || null),
  location: z.string().trim().max(200).optional().transform((v) => v || null),
  description: z.string().trim().max(2000).optional().transform((v) => v || null),
  companyWide: z.string().optional().transform((v) => v === "on"),
  clientId: id.optional().transform((v) => v ?? null), projectId: id.optional().transform((v) => v ?? null),
}).transform((v, ctx) => {
  const endDate = v.endDate ?? v.startDate;
  if (endDate < v.startDate) { ctx.addIssue({ code: "custom", path: ["endDate"], message: "De einddatum ligt voor de begindatum" }); return z.NEVER; }
  const allDay = v.allDay || v.type === "LEAVE" || (v.type === "ABSENCE" && !v.startTime);
  if (allDay) return { ...v, allDay: true, startsAt: new Date(`${v.startDate}T00:00:00Z`), endsAt: new Date(`${endDate}T00:00:00Z`) };
  if (!v.startTime || !/^\d{2}:\d{2}$/.test(v.startTime)) { ctx.addIssue({ code: "custom", path: ["startTime"], message: "Vul een begintijd in" }); return z.NEVER; }
  const startsAt = amsterdamToUtc(v.startDate, v.startTime);
  const endsAt = amsterdamToUtc(endDate, v.endTime && /^\d{2}:\d{2}$/.test(v.endTime) ? v.endTime : v.startTime);
  if (endsAt <= startsAt) { ctx.addIssue({ code: "custom", path: ["endTime"], message: "De eindtijd ligt voor de begintijd" }); return z.NEVER; }
  return { ...v, allDay: false, startsAt, endsAt };
});
export type EventInput = z.infer<typeof eventSchema>;

export async function saveEvent(actor: CurrentUser, eventId: string | null, v: EventInput, attendeeIds: string[], ownerId?: string) {
  const owner = ownerId && ownerId !== actor.id ? ownerId : actor.id;
  if (v.companyWide && !canCompanyWide(actor)) throw new FieldError("companyWide", "Alleen wie de bedrijfsagenda beheert, kan items voor iedereen plaatsen");
  const before = eventId ? await db.calendarEvent.findUnique({ where: { id: eventId }, include: { attendees: true } }) : null;
  if (eventId && !before) throw new UserFacingError("Dit agenda-item bestaat niet meer.");
  if (before ? !(await canEditFor(actor, before.ownerId)) : owner !== actor.id ? !(await canEditFor(actor, owner)) : !scopeFor(actor, "planning.aanmaken")) throw new ForbiddenError();
  const { clientId, projectId } = await resolveLinks(actor, { clientId: v.clientId, projectId: v.projectId, taskId: null });
  const links = { clientId, projectId };
  const people = [...new Set(attendeeIds)].filter((x) => x !== (before?.ownerId ?? owner));
  if (people.length && (await db.user.count({ where: { id: { in: people }, status: { not: "DEACTIVATED" } } })) !== people.length) throw new UserFacingError("Een gekozen collega bestaat niet (meer).");
  const data = { title: v.title, type: v.type, startsAt: v.startsAt, endsAt: v.endsAt, allDay: v.allDay, location: v.location, description: v.description, companyWide: v.companyWide, ...links };
  const sent: NewNotification[] = [];
  const e = await db.$transaction(async (tx) => {
    const e = before ? await tx.calendarEvent.update({ where: { id: before.id }, data }) : await tx.calendarEvent.create({ data: { ...data, ownerId: owner } });
    const prev = before?.attendees.map((a) => a.userId) ?? [];
    await tx.calendarAttendee.deleteMany({ where: { eventId: e.id } });
    if (people.length) await tx.calendarAttendee.createMany({ data: people.map((userId) => ({ eventId: e.id, userId })) });
    const added = people.filter((p) => !prev.includes(p));
    const when = new Intl.DateTimeFormat("nl-NL", { weekday: "short", day: "numeric", month: "short", ...(v.allDay ? { timeZone: "UTC" } : { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Amsterdam" }) }).format(v.startsAt);
    sent.push(...await notify(added.map((userId) => ({ userId, type: "calendar.invite" as const, title: `${actor.name} heeft je uitgenodigd: ${v.title}`, body: when, href: `/agenda?datum=${v.startsAt.toISOString().slice(0, 10)}`, actorId: actor.id })), tx));
    await writeAudit({ action: before ? "calendar.update" : "calendar.create", entityType: "calendar_event", entityId: e.id, actor, summary: `${EVENT_TYPE[v.type].label} “${v.title}” ${before ? "bijgewerkt" : "toegevoegd"}` }, tx);
    return e;
  });
  await emailNotifications(sent);
  return e;
}

export async function deleteEvent(actor: CurrentUser, eventId: string) {
  const e = await db.calendarEvent.findUnique({ where: { id: eventId } });
  if (!e) throw new UserFacingError("Dit agenda-item bestaat niet meer.");
  if (e.ownerId === actor.id ? !scopeFor(actor, "planning.verwijderen") : !(await canEditFor(actor, e.ownerId))) throw new ForbiddenError();
  await db.calendarEvent.delete({ where: { id: eventId } });
  await writeAudit({ action: "calendar.delete", entityType: "calendar_event", entityId: eventId, actor, summary: `${EVENT_TYPE[e.type].label} “${e.title}” verwijderd` });
}
