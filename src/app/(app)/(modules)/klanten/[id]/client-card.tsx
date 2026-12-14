"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Globe, Mail, MapPin, MessageSquare, Pencil, Phone, Pin, PinOff, Plus, Trash2, UserRound, Users } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/controls";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useFormAction } from "@/components/ui/use-form-action";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatDateTime, formatRelative } from "@/lib/format";
import { WEBSITE_STATUS, type WebsiteStatusKey } from "@/lib/websites";
import {
  CLIENT_HEALTH, CLIENT_HEALTH_KEYS, CONTACT_ROLES, DECISION_AUTHORITY, NOTE_TYPES, PREFERRED_CHANNELS,
  type ClientHealthKey, type DecisionAuthorityKey, type HealthSignal, type NoteTypeKey,
} from "@/lib/clients";
import type { ActionResult } from "@/lib/action-result";
import Link from "next/link";
import { ClientFormModal, type ClientValues, type StaffOption } from "../client-form";
import {
  addNote, deleteClient, removeMember, saveMember, deleteContact, deleteLocation, deleteNote, deleteWebsite, saveContact, saveHealth, saveLocation, saveWebsite, toggleNotePin,
} from "../actions";

/** Voert een serveractie uit met melding en verversen. */
function useRun() {
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const run = (fn: () => Promise<ActionResult>, after?: () => void) => start(async () => {
    const r = await fn();
    toast(r.message, r.ok ? "success" : "error");
    if (r.ok) { after?.(); router.refresh(); }
  });
  return { pending, run };
}

// ───────────────────────── Kopacties ─────────────────────────

export function ClientActions({ values, staff, canEdit, canDelete, canAssign, meId }: {
  values: ClientValues; staff: StaffOption[]; canEdit: boolean; canDelete: boolean; canAssign: boolean; meId: string;
}) {
  const [editing, setEditing] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const router = useRouter();
  const { pending, run } = useRun();
  return (
    <div className="flex gap-2">
      {canDelete && <Button variant="ghost" size="sm" onClick={() => setConfirm(true)} aria-label="Klant verwijderen"><Trash2 className="size-4" /></Button>}
      {canEdit && <Button size="sm" onClick={() => { setFormKey((k) => k + 1); setEditing(true); }}><Pencil className="size-4" />Bewerken</Button>}
      {canEdit && <ClientFormModal key={formKey} open={editing} onClose={() => setEditing(false)} values={values} staff={staff} canAssign={canAssign} meId={meId} onSaved={() => router.refresh()} />}
      <ConfirmDialog open={confirm} title={`${values.name} verwijderen?`} confirmLabel="Naar prullenbak" loading={pending}
        description="De klant verdwijnt uit alle overzichten en is binnen de bewaartermijn te herstellen via de prullenbak."
        onCancel={() => setConfirm(false)} onConfirm={() => run(() => deleteClient(values.id), () => router.push("/klanten"))} />
    </div>
  );
}

// ───────────────────────── Klantgezondheid ─────────────────────────

const SIGNAL_DOT: Record<HealthSignal["tone"], string> = { success: "bg-success", warning: "bg-warning", danger: "bg-danger", neutral: "bg-border-strong" };

export function HealthPanel({ clientId, canEdit, health, reason, updated, signals }: {
  clientId: string; canEdit: boolean; health: ClientHealthKey | null; reason: string | null;
  updated: { at: string; by: string | null } | null; signals: HealthSignal[];
}) {
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<string>(health ?? "");
  const save = useFormAction(saveHealth, { onSuccess: () => setOpen(false) });
  return (
    <Card className="h-fit">
      <CardHeader title="Klantgezondheid" actions={canEdit ? <Button variant="ghost" size="sm" onClick={() => { setChoice(health ?? ""); setOpen(true); }}>Aanpassen</Button> : undefined} />
      <div className="space-y-4 px-5 pb-5">
        {health ? (
          <div>
            <Badge dot tone={CLIENT_HEALTH[health].tone}>{CLIENT_HEALTH[health].label}</Badge>
            <p className="mt-2 text-[13.5px]"><span className="text-muted">Reden: </span>{reason}</p>
            {updated && <p className="mt-1 text-xs text-muted">{updated.by ? `${updated.by}, ` : ""}{formatRelative(updated.at)}</p>}
          </div>
        ) : <p className="text-[13.5px] text-muted">Nog geen score gegeven.</p>}
        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-subtle">Signalen</p>
          <ul className="space-y-1.5">
            {signals.map((s) => (
              <li key={s.text} className="flex items-start gap-2 text-[13px]"><span className={cn("mt-1.5 size-2 shrink-0 rounded-full", SIGNAL_DOT[s.tone])} aria-hidden />{s.text}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-subtle">Meer signalen (taken, facturen, contracten) volgen zodra die onderdelen er zijn.</p>
        </div>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Klantgezondheid aanpassen" description="De reden is verplicht en blijft zichtbaar voor collega's.">
        <form onSubmit={save.onSubmit} noValidate className="space-y-4">
          <input type="hidden" name="clientId" value={clientId} />
          <input type="hidden" name="health" value={choice} />
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Score">
            {CLIENT_HEALTH_KEYS.map((k) => (
              <button key={k} type="button" role="radio" aria-checked={choice === k} onClick={() => setChoice(k)}
                className={cn("rounded-md border px-3 py-1.5 text-[13px] transition-colors", choice === k ? "border-accent bg-accent-soft font-medium text-accent" : "border-border text-muted hover:text-text")}>
                {CLIENT_HEALTH[k].label}
              </button>
            ))}
            {health && <button type="button" role="radio" aria-checked={choice === ""} onClick={() => setChoice("")}
              className={cn("rounded-md border px-3 py-1.5 text-[13px]", choice === "" ? "border-accent bg-accent-soft text-accent" : "border-border text-muted")}>Geen score</button>}
          </div>
          {choice && <TextAreaField name="reason" label="Reden" required rows={3} defaultValue={choice === health ? reason ?? "" : ""} error={save.fieldError("reason")} placeholder="Bijv. tevreden na evaluatiegesprek, nieuwe campagne gestart" />}
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button variant="secondary" onClick={() => setOpen(false)}>Annuleren</Button>
            <Button type="submit" loading={save.pending}>Opslaan</Button>
          </div>
        </form>
      </Modal>
    </Card>
  );
}

// ───────────────────────── Contactpersonen ─────────────────────────

export type Contact = {
  id: string; firstName: string; lastName: string; jobTitle: string | null; email: string | null; phone: string | null;
  responsibilities: string | null; preferredChannel: string | null; decisionAuthority: DecisionAuthorityKey;
  isPrimary: boolean; isFinancial: boolean; isMarketing: boolean; canApprove: boolean; notes: string | null;
};

export function ContactsPanel({ clientId, canEdit, contacts }: { clientId: string; canEdit: boolean; contacts: Contact[] }) {
  const [editing, setEditing] = useState<Contact | "new" | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [removing, setRemoving] = useState<Contact | null>(null);
  const { pending, run } = useRun();
  const save = useFormAction(saveContact, { onSuccess: () => setEditing(null) });
  const c = editing && editing !== "new" ? editing : null;
  const open = (x: Contact | "new") => { setFormKey((k) => k + 1); setEditing(x); };

  return (
    <>
      {contacts.length === 0 ? (
        <Card><EmptyState icon={UserRound} title="Nog geen contactpersonen" description="Leg vast wie je aanspreekpunt is, wie de facturen krijgt en wie mag goedkeuren."
          action={canEdit ? <Button size="sm" onClick={() => open("new")}><Plus className="size-4" />Contactpersoon toevoegen</Button> : undefined} /></Card>
      ) : (
        <>
          {canEdit && <div className="mb-3 flex justify-end"><Button size="sm" onClick={() => open("new")}><Plus className="size-4" />Contactpersoon toevoegen</Button></div>}
          <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3" aria-label="Contactpersonen">
            {contacts.map((p) => {
              const name = `${p.firstName} ${p.lastName}`.trim();
              return (
                <li key={p.id}>
                  <Card className="flex h-full flex-col p-4">
                    <div className="flex items-start gap-3">
                      <Avatar name={name} size="lg" />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{name}</p>
                        <p className="text-[13px] text-muted">{p.jobTitle ?? "Geen functie"}</p>
                      </div>
                      {canEdit && (
                        <span className="flex shrink-0">
                          <Button variant="ghost" size="sm" onClick={() => open(p)} aria-label={`${name} bewerken`}><Pencil className="size-3.5" /></Button>
                          <Button variant="ghost" size="sm" onClick={() => setRemoving(p)} aria-label={`${name} verwijderen`}><Trash2 className="size-3.5" /></Button>
                        </span>
                      )}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1">
                      {CONTACT_ROLES.filter((r) => p[r.key]).map((r) => <Badge key={r.key} tone={r.key === "isPrimary" ? "accent" : "neutral"}>{r.label}</Badge>)}
                      {p.decisionAuthority !== "NONE" && <Badge tone={p.decisionAuthority === "DECIDES" ? "success" : "neutral"}>{DECISION_AUTHORITY[p.decisionAuthority]}</Badge>}
                    </div>
                    <div className="mt-3 space-y-1 text-[13px]">
                      {p.email && <a href={`mailto:${p.email}`} className="flex items-center gap-2 text-accent hover:underline"><Mail className="size-3.5" />{p.email}</a>}
                      {p.phone && <a href={`tel:${p.phone.replace(/\s/g, "")}`} className="flex items-center gap-2 text-accent hover:underline"><Phone className="size-3.5" />{p.phone}</a>}
                      {p.preferredChannel && <p className="flex items-center gap-2 text-muted"><MessageSquare className="size-3.5" />Voorkeur: {p.preferredChannel}</p>}
                    </div>
                    {p.responsibilities && <p className="mt-3 text-[13px]"><span className="text-muted">Verantwoordelijk voor: </span>{p.responsibilities}</p>}
                    {p.notes && <p className="mt-2 whitespace-pre-line text-[13px] text-muted">{p.notes}</p>}
                  </Card>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} size="lg" title={c ? `${c.firstName} ${c.lastName}`.trim() : "Contactpersoon toevoegen"}>
        <form key={formKey} onSubmit={save.onSubmit} noValidate className="space-y-4">
          <input type="hidden" name="clientId" value={clientId} />
          {c && <input type="hidden" name="id" value={c.id} />}
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField name="firstName" label="Voornaam" required defaultValue={c?.firstName} error={save.fieldError("firstName")} autoFocus />
            <TextField name="lastName" label="Achternaam" defaultValue={c?.lastName} error={save.fieldError("lastName")} />
            <TextField name="jobTitle" label="Functie" defaultValue={c?.jobTitle ?? ""} error={save.fieldError("jobTitle")} />
            <TextField name="email" type="email" label="E-mailadres" defaultValue={c?.email ?? ""} error={save.fieldError("email")} />
            <TextField name="phone" type="tel" label="Telefoonnummer" defaultValue={c?.phone ?? ""} error={save.fieldError("phone")} />
            <SelectField name="preferredChannel" label="Communicatievoorkeur" defaultValue={c?.preferredChannel ?? ""} error={save.fieldError("preferredChannel")}
              options={[{ value: "", label: "Geen voorkeur" }, ...PREFERRED_CHANNELS.map((x) => ({ value: x, label: x }))]} />
            <SelectField name="decisionAuthority" label="Beslissingsbevoegdheid" defaultValue={c?.decisionAuthority ?? "NONE"}
              options={(Object.keys(DECISION_AUTHORITY) as DecisionAuthorityKey[]).map((k) => ({ value: k, label: DECISION_AUTHORITY[k] }))} />
            <TextField name="responsibilities" label="Verantwoordelijkheden" defaultValue={c?.responsibilities ?? ""} error={save.fieldError("responsibilities")} placeholder="Bijv. website en social media" />
          </div>
          <div>
            <p className="mb-1.5 text-[13px] font-medium">Rol bij de klant</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {CONTACT_ROLES.map((r) => <Checkbox key={r.key} name={r.key} label={r.key === "isPrimary" ? "Primaire contactpersoon" : r.key === "isFinancial" ? "Financiële contactpersoon" : r.key === "isMarketing" ? "Marketingcontactpersoon" : "Mag werk goedkeuren"} defaultChecked={c ? c[r.key] : r.key === "isPrimary" && contacts.length === 0} />)}
            </div>
          </div>
          <TextAreaField name="notes" label="Notities" rows={2} defaultValue={c?.notes ?? ""} error={save.fieldError("notes")} />
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button variant="secondary" onClick={() => setEditing(null)}>Annuleren</Button>
            <Button type="submit" loading={save.pending}>{c ? "Opslaan" : "Toevoegen"}</Button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog open={!!removing} title="Contactpersoon verwijderen?" confirmLabel="Verwijderen" loading={pending}
        description={`${removing ? `${removing.firstName} ${removing.lastName}`.trim() : ""} wordt van deze klant verwijderd. Vastgelegde contactmomenten blijven bewaard.`}
        onCancel={() => setRemoving(null)} onConfirm={() => run(() => deleteContact(clientId, removing!.id), () => setRemoving(null))} />
    </>
  );
}

// ───────────────────────── Communicatie ─────────────────────────

type Note = { id: string; type: NoteTypeKey; body: string; occurredAt: string; pinned: boolean; author: { id: string; name: string; avatar: string | null } | null; contact: string | null };
const nowLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

export function NotesPanel({ clientId, canEdit, canDeleteAny, meId, notes, contacts }: {
  clientId: string; canEdit: boolean; canDeleteAny: boolean; meId: string; notes: Note[]; contacts: { id: string; name: string }[];
}) {
  const [type, setType] = useState<NoteTypeKey>("NOTE");
  const [formKey, setFormKey] = useState(0);
  const [filter, setFilter] = useState<"alle" | "contact">("alle");
  const { pending, run } = useRun();
  const add = useFormAction(addNote, { onSuccess: () => { setFormKey((k) => k + 1); setType("NOTE"); } });
  const list = notes.filter((n) => filter === "alle" || NOTE_TYPES[n.type].contact);

  return (
    <div className="grid gap-5 xl:grid-cols-3">
      {canEdit && (
        <Card className="h-fit xl:order-2">
          <CardHeader title="Vastleggen" description="Interne notitie of contactmoment met de klant." />
          <form key={formKey} onSubmit={add.onSubmit} noValidate className="space-y-3 px-5 pb-5">
            <input type="hidden" name="clientId" value={clientId} />
            <input type="hidden" name="type" value={type} />
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Soort">
              {(Object.keys(NOTE_TYPES) as NoteTypeKey[]).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={type === k} onClick={() => setType(k)}
                  className={cn("rounded-md border px-2.5 py-1 text-[12.5px] transition-colors", type === k ? "border-accent bg-accent-soft font-medium text-accent" : "border-border text-muted hover:text-text")}>
                  {NOTE_TYPES[k].label}
                </button>
              ))}
            </div>
            <TextAreaField name="body" label={NOTE_TYPES[type].contact ? "Wat is er besproken?" : "Notitie"} rows={4} required error={add.fieldError("body")} />
            {NOTE_TYPES[type].contact && (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                <SelectField name="contactId" label="Met" options={[{ value: "", label: "Niet gekoppeld" }, ...contacts.map((c) => ({ value: c.id, label: c.name }))]} />
                <TextField name="occurredAt" type="datetime-local" label="Wanneer" defaultValue={nowLocal()} max={nowLocal()} error={add.fieldError("occurredAt")} />
              </div>
            )}
            <div className="flex justify-end"><Button type="submit" size="sm" loading={add.pending}>Opslaan</Button></div>
          </form>
        </Card>
      )}
      <div className={cn("space-y-3", canEdit ? "xl:col-span-2 xl:order-1" : "xl:col-span-3")}>
        <div className="flex gap-1.5">
          {(["alle", "contact"] as const).map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
              className={cn("rounded-md border px-2.5 py-1 text-[12.5px]", filter === f ? "border-accent/40 bg-accent-soft text-accent" : "border-border text-muted hover:text-text")}>
              {f === "alle" ? "Alles" : "Alleen contactmomenten"}
            </button>
          ))}
        </div>
        {list.length === 0 ? (
          <Card><EmptyState icon={MessageSquare} title="Nog niets vastgelegd" description="Notities en contactmomenten (telefoon, afspraken, e-mail) verschijnen hier." /></Card>
        ) : (
          <ul className="space-y-3" aria-label="Notities en contactmomenten">
            {list.map((n) => {
              const mayDelete = canEdit && (n.author?.id === meId || canDeleteAny);
              return (
                <li key={n.id}>
                  <Card className={cn("p-4", n.pinned && "border-accent/40")}>
                    <div className="flex items-start gap-3">
                      <Avatar name={n.author?.name ?? "?"} src={n.author?.avatar} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
                          <span className="font-medium">{n.author?.name ?? "Onbekend"}</span>
                          <Badge tone={NOTE_TYPES[n.type].contact ? "accent" : "neutral"}>{NOTE_TYPES[n.type].label}</Badge>
                          {n.contact && <span className="text-muted">met {n.contact}</span>}
                          {n.pinned && <span className="inline-flex items-center gap-1 text-xs text-accent"><Pin className="size-3" />Vastgepind</span>}
                        </p>
                        <p className="text-xs text-muted" title={formatDateTime(n.occurredAt)}>{formatDateTime(n.occurredAt)}</p>
                        <p className="mt-2 whitespace-pre-line text-[13.5px]">{n.body}</p>
                      </div>
                      {canEdit && (
                        <span className="flex shrink-0">
                          <Button variant="ghost" size="sm" disabled={pending} onClick={() => run(() => toggleNotePin(clientId, n.id))} aria-label={n.pinned ? "Losmaken" : "Vastpinnen"}>
                            {n.pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
                          </Button>
                          {mayDelete && <Button variant="ghost" size="sm" disabled={pending} onClick={() => run(() => deleteNote(clientId, n.id))} aria-label="Notitie verwijderen"><Trash2 className="size-3.5" /></Button>}
                        </span>
                      )}
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

// ───────────────────────── Vestigingen en websites ─────────────────────────

type Location = { id: string; name: string; addressLine: string | null; postalCode: string | null; city: string | null; phone: string | null };

export function LocationsPanel({ clientId, canEdit, locations }: { clientId: string; canEdit: boolean; locations: Location[] }) {
  const [editing, setEditing] = useState<Location | "new" | null>(null);
  const [formKey, setFormKey] = useState(0);
  const { pending, run } = useRun();
  const save = useFormAction(saveLocation, { onSuccess: () => setEditing(null) });
  const l = editing && editing !== "new" ? editing : null;
  return (
    <Card>
      <CardHeader title="Vestigingen" actions={canEdit ? <Button variant="ghost" size="sm" onClick={() => { setFormKey((k) => k + 1); setEditing("new"); }}><Plus className="size-4" />Toevoegen</Button> : undefined} />
      {locations.length === 0 ? <p className="px-5 pb-5 text-sm text-muted">Geen extra vestigingen. Het hoofdadres staat bij de bedrijfsgegevens.</p> : (
        <ul className="divide-y divide-border px-5 pb-2">
          {locations.map((x) => (
            <li key={x.id} className="flex items-start gap-3 py-2.5">
              <MapPin className="mt-0.5 size-4 shrink-0 text-subtle" aria-hidden />
              <div className="min-w-0 flex-1 text-[13.5px]">
                <p className="font-medium">{x.name}</p>
                <p className="text-muted">{[x.addressLine, [x.postalCode, x.city].filter(Boolean).join(" ")].filter(Boolean).join(", ") || "Geen adres"}{x.phone ? ` · ${x.phone}` : ""}</p>
              </div>
              {canEdit && (
                <span className="flex shrink-0">
                  <Button variant="ghost" size="sm" onClick={() => { setFormKey((k) => k + 1); setEditing(x); }} aria-label={`${x.name} bewerken`}><Pencil className="size-3.5" /></Button>
                  <Button variant="ghost" size="sm" disabled={pending} onClick={() => run(() => deleteLocation(clientId, x.id))} aria-label={`${x.name} verwijderen`}><Trash2 className="size-3.5" /></Button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={l ? "Vestiging bewerken" : "Vestiging toevoegen"}>
        <form key={formKey} onSubmit={save.onSubmit} noValidate className="space-y-4">
          <input type="hidden" name="clientId" value={clientId} />
          {l && <input type="hidden" name="id" value={l.id} />}
          <TextField name="name" label="Naam" required defaultValue={l?.name} error={save.fieldError("name")} placeholder="Bijv. Filiaal Emmen" autoFocus />
          <TextField name="addressLine" label="Adres" defaultValue={l?.addressLine ?? ""} error={save.fieldError("addressLine")} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField name="postalCode" label="Postcode" defaultValue={l?.postalCode ?? ""} error={save.fieldError("postalCode")} />
            <TextField name="city" label="Plaats" defaultValue={l?.city ?? ""} error={save.fieldError("city")} />
          </div>
          <TextField name="phone" type="tel" label="Telefoon" defaultValue={l?.phone ?? ""} error={save.fieldError("phone")} />
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button variant="secondary" onClick={() => setEditing(null)}>Annuleren</Button>
            <Button type="submit" loading={save.pending}>Opslaan</Button>
          </div>
        </form>
      </Modal>
    </Card>
  );
}

export function WebsitesPanel({ clientId, canEdit, websites, workplace = false }: {
  clientId: string; canEdit: boolean; workplace?: boolean;
  websites: { id: string; url: string; label: string | null; status?: WebsiteStatusKey }[];
}) {
  const [adding, setAdding] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const { pending, run } = useRun();
  const save = useFormAction(saveWebsite, { onSuccess: () => setAdding(false) });
  return (
    <Card>
      <CardHeader title="Overige websites" description="Webshops, landingspagina's of andere domeinen van deze klant." actions={canEdit ? <Button variant="ghost" size="sm" onClick={() => { setFormKey((k) => k + 1); setAdding(true); }}><Plus className="size-4" />Toevoegen</Button> : undefined} />
      {websites.length === 0 ? <p className="px-5 pb-5 text-sm text-muted">Geen extra websites.</p> : (
        <ul className="divide-y divide-border px-5 pb-2">
          {websites.map((w) => (
            <li key={w.id} className="flex items-center gap-3 py-2.5 text-[13.5px]">
              <Globe className="size-4 shrink-0 text-subtle" aria-hidden />
              <a href={w.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-accent hover:underline">{w.url.replace(/^https?:\/\//, "")}</a>
              {w.label && <span className="text-muted">{w.label}</span>}
              {w.status && w.status !== "LIVE" && <Badge tone={WEBSITE_STATUS[w.status].tone}>{WEBSITE_STATUS[w.status].label}</Badge>}
              {workplace && <Link href={`/werkplekken/webdesign/${w.id}`} className="text-xs text-accent hover:underline" aria-label={`${w.url} openen in werkplek Webdesign`}>Werkplek</Link>}
              {canEdit && <Button variant="ghost" size="sm" disabled={pending} onClick={() => run(() => deleteWebsite(clientId, w.id))} aria-label={`${w.url} verwijderen`}><Trash2 className="size-3.5" /></Button>}
            </li>
          ))}
        </ul>
      )}
      <Modal open={adding} onClose={() => setAdding(false)} title="Website toevoegen">
        <form key={formKey} onSubmit={save.onSubmit} noValidate className="space-y-4">
          <input type="hidden" name="clientId" value={clientId} />
          <TextField name="url" label="Website" required placeholder="webshop.voorbeeld.nl" error={save.fieldError("url")} autoFocus />
          <TextField name="label" label="Omschrijving" placeholder="Bijv. Webshop" />
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button variant="secondary" onClick={() => setAdding(false)}>Annuleren</Button>
            <Button type="submit" loading={save.pending}>Toevoegen</Button>
          </div>
        </form>
      </Modal>
    </Card>
  );
}

// ───────────────────────── Team bij de klant ─────────────────────────

type Domain = "social" | "web" | "content" | null;
type TeamMember = {
  userId: string; name: string; jobTitle: string | null; avatar: string | null; isAccountManager: boolean; role: string | null;
  disciplines: { id: string; name: string; domain: Domain }[];
};
const DOMAIN_CHIP: Record<string, string> = {
  social: "peer-checked:border-domain-social peer-checked:bg-domain-social-soft peer-checked:text-domain-social",
  web: "peer-checked:border-domain-web peer-checked:bg-domain-web-soft peer-checked:text-domain-web",
  content: "peer-checked:border-domain-content peer-checked:bg-domain-content-soft peer-checked:text-domain-content",
};

/** Wie doet wat bij deze klant: vakgebieden in de vaste dienstkleur, plus een vrije rol. */
export function TeamPanel({ clientId, canAssign, team, staff, disciplines }: {
  clientId: string; canAssign: boolean; team: TeamMember[]; staff: StaffOption[]; disciplines: { id: string; name: string; domain: Domain }[];
}) {
  const [editing, setEditing] = useState<TeamMember | "new" | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [removing, setRemoving] = useState<TeamMember | null>(null);
  const { pending, run } = useRun();
  const save = useFormAction(saveMember, { onSuccess: () => setEditing(null) });
  const m = editing && editing !== "new" ? editing : null;
  const open = (x: TeamMember | "new") => { setFormKey((k) => k + 1); setEditing(x); };
  const available = staff.filter((s) => !team.some((t) => t.userId === s.value && (t.disciplines.length || t.role)));

  return (
    <Card>
      <CardHeader title="Team bij deze klant" description="Wie doet wat voor deze klant."
        actions={canAssign ? <Button variant="ghost" size="sm" onClick={() => open("new")}><Plus className="size-4" />Toevoegen</Button> : undefined} />
      {team.length === 0 ? (
        <EmptyState icon={Users} title="Nog geen team" description="Voeg collega's toe met wat ze voor deze klant doen, bijv. social media, ads of webdesign." />
      ) : (
        <ul className="divide-y divide-border px-5 pb-2" aria-label="Team bij deze klant">
          {team.map((t) => (
            <li key={t.userId} className="flex items-start gap-3 py-3">
              <Avatar name={t.name} src={t.avatar} />
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px]">
                  <Link href={`/team/${t.userId}`} className="font-medium hover:text-accent">{t.name}</Link>
                  {t.isAccountManager && <span className="ml-2 text-xs font-medium text-accent">Accountmanager</span>}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1">
                  {t.disciplines.map((d) => <Badge key={d.id} tone={d.domain ?? "neutral"}>{d.name}</Badge>)}
                  {t.role && <Badge>{t.role}</Badge>}
                  {!t.disciplines.length && !t.role && <span className="text-xs text-muted">{t.jobTitle ? `${t.jobTitle} · nog niet ingevuld bij deze klant` : "Nog niet ingevuld bij deze klant"}</span>}
                </div>
              </div>
              {canAssign && (
                <span className="flex shrink-0">
                  <Button variant="ghost" size="sm" onClick={() => open(t)} aria-label={`Rol van ${t.name} bewerken`}><Pencil className="size-3.5" /></Button>
                  {(t.disciplines.length > 0 || t.role || !t.isAccountManager) && (
                    <Button variant="ghost" size="sm" onClick={() => setRemoving(t)} aria-label={`${t.name} uit het team halen`}><Trash2 className="size-3.5" /></Button>
                  )}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={m ? `${m.name} bij deze klant` : "Teamlid toevoegen"} description="Kies de vakgebieden en/of vul een rol in.">
        <form key={formKey} onSubmit={save.onSubmit} noValidate className="space-y-4">
          <input type="hidden" name="clientId" value={clientId} />
          {m ? <input type="hidden" name="userId" value={m.userId} /> : (
            <SelectField name="userId" label="Medewerker" required error={save.fieldError("userId")}
              options={[{ value: "", label: "Kies een collega" }, ...available]} />
          )}
          <div>
            <p className="mb-1.5 text-[13px] font-medium">Vakgebieden bij deze klant</p>
            <div className="flex flex-wrap gap-2">
              {disciplines.map((d) => (
                <label key={d.id} className="cursor-pointer">
                  <input type="checkbox" name="disciplineIds" value={d.id} defaultChecked={m?.disciplines.some((x) => x.id === d.id)} className="peer sr-only" />
                  <span className={cn("inline-flex h-8 items-center rounded-full border border-border px-3 text-[12.5px] text-muted transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
                    d.domain ? DOMAIN_CHIP[d.domain] : "peer-checked:border-accent peer-checked:bg-accent-soft peer-checked:text-accent")}>{d.name}</span>
                </label>
              ))}
            </div>
          </div>
          <TextField name="role" label="Rol (optioneel)" defaultValue={m?.role ?? ""} maxLength={60} error={save.fieldError("role")} placeholder="Bijv. Strateeg" />
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button variant="secondary" onClick={() => setEditing(null)}>Annuleren</Button>
            <Button type="submit" loading={save.pending}>Opslaan</Button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog open={!!removing} title={`${removing?.name ?? ""} uit het team halen?`} confirmLabel="Uit team halen" loading={pending}
        description={removing?.isAccountManager ? "De accountmanager blijft accountmanager; alleen de vakgebieden en rol bij deze klant worden verwijderd." : "Deze collega is daarna niet meer betrokken bij deze klant."}
        onCancel={() => setRemoving(null)} onConfirm={() => run(() => removeMember(clientId, removing!.userId), () => setRemoving(null))} />
    </Card>
  );
}
