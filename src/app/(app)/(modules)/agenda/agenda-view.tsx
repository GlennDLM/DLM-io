"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ChevronLeft, ChevronRight, Flag, MapPin, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, FilterBar, FilterChip, Segmented } from "@/components/ui/controls";
import { TextAreaField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useFormAction } from "@/components/ui/use-form-action";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { EVENT_TYPE, addDays, dayDate, isoDay, isoWeek, type EventTypeKey } from "@/lib/hours";
import { deleteEventAction, saveEventAction } from "./actions";

export type AgendaItem = {
  id: string; kind: "event" | "deadline"; title: string; type: EventTypeKey | "DEADLINE"; allDay: boolean; startsAt: string; endsAt: string; days: string[];
  location: string | null; description: string | null; companyWide: boolean; owner: { id: string; name: string } | null; attendees: { id: string; name: string }[];
  client: { id: string; name: string } | null; project: { id: string; name: string } | null; mine: boolean; href: string | null;
};
type Opt = { value: string; label: string };

const TONE: Record<string, string> = {
  APPOINTMENT: "border-l-accent bg-accent-soft/60", SHOOT: "border-l-domain-content bg-domain-content-soft/60", MEETING: "border-l-domain-web bg-domain-web-soft/60",
  COMPANY: "border-l-domain-social bg-domain-social-soft/60", LEAVE: "border-l-warning bg-warning-soft/60", ABSENCE: "border-l-border-strong bg-surface-2", OTHER: "border-l-border-strong bg-surface-2",
  DEADLINE: "border-l-danger bg-danger-soft/50",
};
const time = (iso: string) => new Intl.DateTimeFormat("nl-NL", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Amsterdam" }).format(new Date(iso));
const localDate = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(new Date(iso));
const weekday = (d: Date, long = false) => new Intl.DateTimeFormat("nl-NL", { weekday: long ? "long" : "short", day: "numeric", ...(long ? { month: "long" } : {}), timeZone: "UTC" }).format(d);

function EventFormModal({ open, onClose, item, date, canCompanyWide, staff, meId }: { open: boolean; onClose: () => void; item?: AgendaItem; date?: string; canCompanyWide: boolean; staff: Opt[]; meId: string }) {
  const router = useRouter();
  const [type, setType] = useState<EventTypeKey>((item?.type as EventTypeKey) ?? "APPOINTMENT");
  const [allDay, setAllDay] = useState(item?.allDay ?? false);
  const [attendees, setAttendees] = useState<string[]>(item?.attendees.map((a) => a.id) ?? []);
  const save = useFormAction(saveEventAction, { onSuccess: () => { onClose(); router.refresh(); } });
  const err = save.fieldError;
  const isLeave = type === "LEAVE" || type === "ABSENCE";
  const full = allDay || type === "LEAVE";
  const startD = item ? (item.allDay ? item.startsAt.slice(0, 10) : localDate(item.startsAt)) : date ?? "";
  const endD = item ? (item.allDay ? item.endsAt.slice(0, 10) : localDate(item.endsAt)) : "";
  return (
    <Modal open={open} onClose={onClose} size="lg" title={item ? "Agenda-item bewerken" : "Nieuw agenda-item"}>
      <form onSubmit={save.onSubmit} noValidate className="space-y-4">
        {item && <input type="hidden" name="id" value={item.id} />}
        <input type="hidden" name="type" value={type} />
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Soort">
          {(Object.keys(EVENT_TYPE) as EventTypeKey[]).filter((k) => k !== "COMPANY" || canCompanyWide).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={type === k} onClick={() => setType(k)}
              className={cn("rounded-md border px-2.5 py-1 text-[12.5px]", type === k ? "border-accent bg-accent-soft font-medium text-accent" : "border-border text-muted hover:text-text")}>{EVENT_TYPE[k].label}</button>
          ))}
        </div>
        <TextField name="title" label="Titel" required defaultValue={item?.title ?? (type === "LEAVE" ? "Verlof" : type === "ABSENCE" ? "Afwezig" : "")} key={item ? "t" : type} error={err("title")} maxLength={160}
          hint={type === "ABSENCE" ? "Collega's zien alleen dat je afwezig bent, geen reden" : undefined} />
        {!isLeave && <Checkbox name="allDay" label="Hele dag" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />}
        {(isLeave || allDay) && type !== "ABSENCE" && <input type="hidden" name="allDay" value="on" />}
        <div className="grid gap-4 sm:grid-cols-4">
          <TextField name="startDate" type="date" label={full ? "Van" : "Datum"} required defaultValue={startD} error={err("startDate")} containerClassName={full ? "sm:col-span-2" : ""} />
          {!full && <TextField name="startTime" type="time" label="Begin" defaultValue={item && !item.allDay ? time(item.startsAt) : "09:00"} error={err("startTime")} />}
          {!full && <TextField name="endTime" type="time" label="Eind" defaultValue={item && !item.allDay ? time(item.endsAt) : "10:00"} error={err("endTime")} />}
          {full ? <TextField name="endDate" type="date" label="Tot en met" defaultValue={endD} error={err("endDate")} containerClassName="sm:col-span-2" /> : <input type="hidden" name="endDate" value="" />}
        </div>
        {!isLeave && (
          <>
            <TextField name="location" label="Locatie" defaultValue={item?.location ?? ""} maxLength={200} />
            <div>
              <p className="mb-1.5 text-[13px] font-medium">Collega&apos;s uitnodigen</p>
              <div className="grid max-h-32 gap-1.5 overflow-y-auto rounded-md border border-border p-2.5 sm:grid-cols-2">
                {staff.filter((s) => s.value !== (item?.owner?.id ?? meId)).map((s) => (
                  <Checkbox key={s.value} name="attendeeIds" value={s.value} label={s.label} checked={attendees.includes(s.value)}
                    onChange={(e) => setAttendees((a) => (e.target.checked ? [...a, s.value] : a.filter((x) => x !== s.value)))} />
                ))}
              </div>
            </div>
          </>
        )}
        <TextAreaField name="description" label={type === "ABSENCE" ? "Notitie (alleen voor jou)" : "Omschrijving"} rows={2} defaultValue={item?.description ?? ""} />
        {canCompanyWide && <Checkbox name="companyWide" label="Zichtbaar in de bedrijfsagenda (voor iedereen)" defaultChecked={item?.companyWide ?? type === "COMPANY"} key={`cw-${type}`} />}
        {err("companyWide") && <p className="text-xs text-danger">{err("companyWide")}</p>}
        <div className="flex justify-end gap-2 border-t border-border pt-4"><Button variant="secondary" onClick={onClose}>Annuleren</Button><Button type="submit" loading={save.pending}>Opslaan</Button></div>
      </form>
    </Modal>
  );
}

export function AgendaView({ view, which, from, days, anchor, today, items, canCreate, canCompanyWide, showTeam, meId, staff }: {
  view: "week" | "maand"; which: string; from: string; days: number; anchor: string; today: string; items: AgendaItem[];
  canCreate: boolean; canCompanyWide: boolean; showTeam: boolean; meId: string; staff: Opt[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [form, setForm] = useState<{ item?: AgendaItem; date?: string } | null>(null);
  const [k, setK] = useState(0);
  const [detail, setDetail] = useState<AgendaItem | null>(null);
  const go = (patch: Record<string, string>) => {
    const p = new URLSearchParams(window.location.search);
    for (const [key, v] of Object.entries(patch)) { if (v) p.set(key, v); else p.delete(key); }
    router.replace(`${pathname}?${p}`, { scroll: false });
  };
  const a = dayDate(anchor);
  const step = view === "week" ? 7 : 0;
  const prev = view === "week" ? addDays(a, -step) : new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() - 1, 1));
  const next = view === "week" ? addDays(a, step) : new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + 1, 1));
  const list = Array.from({ length: days }, (_, i) => addDays(dayDate(from), i));
  const on = (d: string) => items.filter((x) => x.days.includes(d)).sort((x, y) => Number(y.allDay) - Number(x.allDay) || x.startsAt.localeCompare(y.startsAt));
  const title = view === "week"
    ? `Week ${isoWeek(dayDate(from))} · ${new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", timeZone: "UTC" }).format(dayDate(from))} – ${new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(addDays(dayDate(from), 6))}`
    : new Intl.DateTimeFormat("nl-NL", { month: "long", year: "numeric", timeZone: "UTC" }).format(a);
  const openNew = (date?: string) => { setK((x) => x + 1); setForm({ date: date ?? today }); };
  const chip = (x: AgendaItem, compact = false) => (
    <button key={x.id + (compact ? "c" : "")} type="button" onClick={() => (x.kind === "deadline" && x.href ? router.push(x.href) : setDetail(x))}
      className={cn("block w-full truncate rounded border-l-[3px] px-1.5 py-0.5 text-left text-[12px] hover:brightness-95", TONE[x.type])}>
      {x.kind === "deadline" && <Flag className="mr-1 inline size-3 text-danger" aria-hidden />}
      {!x.allDay && <span className="tabular mr-1 text-muted">{time(x.startsAt)}</span>}{x.title}
    </button>
  );

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => go({ datum: isoDay(prev) })} aria-label="Vorige"><ChevronLeft className="size-4" /></Button>
          <h2 className="px-1 text-[15px] font-semibold first-letter:uppercase">{title}</h2>
          <Button variant="ghost" size="sm" onClick={() => go({ datum: isoDay(next) })} aria-label="Volgende"><ChevronRight className="size-4" /></Button>
          <Button variant="secondary" size="sm" onClick={() => go({ datum: "" })}>Vandaag</Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FilterBar>
            <FilterChip active={which === "persoonlijk"} onClick={() => go({ agenda: "" })}>Persoonlijk</FilterChip>
            {showTeam && <FilterChip active={which === "team"} onClick={() => go({ agenda: "team" })}>Team</FilterChip>}
            <FilterChip active={which === "bedrijf"} onClick={() => go({ agenda: "bedrijf" })}>Bedrijf</FilterChip>
          </FilterBar>
          <Segmented label="Weergave" value={view} onChange={(v) => go({ weergave: v === "week" ? "" : v })} options={[{ value: "week", label: "Week" }, { value: "maand", label: "Maand" }]} />
          {canCreate && <Button size="sm" onClick={() => openNew()}><Plus className="size-4" />Agenda-item</Button>}
        </div>
      </div>

      {view === "week" ? (
        <div className="grid gap-3 lg:grid-cols-7" aria-label="Weekagenda">
          {list.map((d) => {
            const ds = isoDay(d);
            const its = on(ds);
            return (
              <Card key={ds} className={cn("flex min-h-36 flex-col p-2", ds === today && "border-accent/50")}>
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <h3 className={cn("text-[12.5px] font-medium first-letter:uppercase", ds === today ? "text-accent" : "text-muted")}>{weekday(d)}</h3>
                  {canCreate && <button type="button" onClick={() => openNew(ds)} className="rounded p-0.5 text-subtle hover:bg-surface-2 hover:text-text" aria-label={`Nieuw op ${weekday(d, true)}`}><Plus className="size-3.5" /></button>}
                </div>
                <ul className="space-y-1" aria-label={weekday(d, true)}>{its.map((x) => <li key={x.id}>{chip(x)}</li>)}</ul>
                {its.length === 0 && <p className="px-1 text-[11.5px] text-subtle">–</p>}
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <div className="grid min-w-[44rem] grid-cols-7 gap-px overflow-hidden rounded-lg border border-border bg-border" aria-label="Maandagenda">
            {["ma", "di", "wo", "do", "vr", "za", "zo"].map((w) => <div key={w} className="bg-surface-2 px-2 py-1 text-[11.5px] font-medium text-muted">{w}</div>)}
            {list.map((d) => {
              const ds = isoDay(d);
              const its = on(ds);
              const inMonth = ds.slice(0, 7) === anchor.slice(0, 7);
              return (
                <div key={ds} className={cn("min-h-24 bg-surface p-1", !inMonth && "bg-surface-2/50")}>
                  <button type="button" onClick={() => go({ weergave: "", datum: ds })} className={cn("mb-0.5 rounded px-1 text-[11.5px] tabular", ds === today ? "bg-accent font-semibold text-accent-fg" : inMonth ? "text-text" : "text-subtle")}>{d.getUTCDate()}</button>
                  <div className="space-y-0.5">{its.slice(0, 3).map((x) => chip(x, true))}{its.length > 3 && <p className="px-1 text-[11px] text-muted">+{its.length - 3} meer</p>}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      <p className="mt-3 flex flex-wrap gap-2 text-[11.5px] text-muted">
        {(["APPOINTMENT", "SHOOT", "MEETING", "COMPANY", "LEAVE", "ABSENCE"] as EventTypeKey[]).map((t) => <span key={t} className={cn("rounded border-l-[3px] px-1.5", TONE[t])}>{EVENT_TYPE[t].label}</span>)}
        <span className={cn("rounded border-l-[3px] px-1.5", TONE.DEADLINE)}>Deadline / mijlpaal</span>
      </p>

      {form && <EventFormModal key={k} open onClose={() => setForm(null)} item={form.item} date={form.date} canCompanyWide={canCompanyWide} staff={staff} meId={meId} />}
      {detail && (
        <Modal open onClose={() => setDetail(null)} title={detail.title}
          description={detail.allDay ? (detail.days.length > 1 ? `${detail.days[0]} t/m ${detail.days[detail.days.length - 1]}` : detail.days[0]) : `${localDate(detail.startsAt)} · ${time(detail.startsAt)} – ${time(detail.endsAt)}`}
          footer={detail.mine || canCompanyWide ? <>
            <Button variant="ghost" loading={pending} onClick={() => start(async () => { const r = await deleteEventAction(detail.id); toast(r.message, r.ok ? "success" : "error"); if (r.ok) { setDetail(null); router.refresh(); } })}><Trash2 className="size-4" />Verwijderen</Button>
            <Button onClick={() => { setK((x) => x + 1); setForm({ item: detail }); setDetail(null); }}>Bewerken</Button>
          </> : undefined}>
          <div className="space-y-2 text-[13.5px]">
            {detail.type !== "DEADLINE" && <Badge tone={EVENT_TYPE[detail.type].tone}>{EVENT_TYPE[detail.type].label}</Badge>}
            {detail.location && <p className="flex items-center gap-1.5"><MapPin className="size-4 text-muted" />{detail.location}</p>}
            {detail.owner && !detail.mine && <p className="text-muted">Van {detail.owner.name}</p>}
            {detail.attendees.length > 0 && <p><span className="text-muted">Met: </span>{detail.attendees.map((x) => x.name).join(", ")}</p>}
            {detail.client && <p><span className="text-muted">Klant: </span><Link href={`/klanten/${detail.client.id}`} className="text-accent hover:underline">{detail.client.name}</Link></p>}
            {detail.description && <p className="whitespace-pre-line">{detail.description}</p>}
          </div>
        </Modal>
      )}
    </>
  );
}
