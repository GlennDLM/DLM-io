"use client";

import { useMemo, useState, useTransition } from "react";
import { Ban, Copy, KeyRound, Link2, LogOut, MoreHorizontal, Pencil, ShieldCheck, ShieldOff, UserCheck, UserPlus, UserX, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, type Tone } from "@/components/ui/badge";
import { CardHeader } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Dropdown, MenuItem, MenuSeparator } from "@/components/ui/dropdown-menu";
import { Modal, SidePanel } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SelectField, TextField } from "@/components/ui/field";
import { Checkbox, FilterBar, FilterChip, SearchInput } from "@/components/ui/controls";
import { Avatar } from "@/components/ui/avatar";
import { useFormAction } from "@/components/ui/use-form-action";
import { useToast } from "@/components/ui/toast";
import { formatDate, formatRelative } from "@/lib/format";
import { createAccessLink, inviteUser, resetUserTwoFactor, revokeUserSessions, setUserStatus, updateUser } from "./actions";

type RoleOpt = { id: string; key: string; name: string; isAdditional: boolean; description: string; assignable: boolean };
export type UserRow = {
  id: string; name: string; email: string; jobTitle: string | null; status: "INVITED" | "ACTIVE" | "BLOCKED" | "DEACTIVATED";
  roleIds: string[]; isSuperAdmin: boolean; totp: boolean; locked: boolean; lastLoginAt: string | null;
  accessStartsAt: string | null; accessEndsAt: string | null; expired: boolean;
};
type Perms = { create: boolean; edit: boolean; assign: boolean; reset2fa: boolean; superAdmin: boolean };

const STATUS: Record<UserRow["status"], { label: string; tone: Tone }> = {
  ACTIVE: { label: "Actief", tone: "success" }, INVITED: { label: "Uitgenodigd", tone: "accent" },
  BLOCKED: { label: "Geblokkeerd", tone: "danger" }, DEACTIVATED: { label: "Uit dienst", tone: "neutral" },
};
const dateInput = (iso: string | null) => (iso ? iso.slice(0, 10) : "");

function UserFields({ roles, user, err, canAssign }: { roles: RoleOpt[]; user?: UserRow; err: (k: string) => string | undefined; canAssign: boolean }) {
  const base = roles.filter((r) => !r.isAdditional);
  const extra = roles.filter((r) => r.isAdditional);
  const currentBase = user?.roleIds.find((id) => base.some((b) => b.id === id)) ?? "";
  const disabledRole = (r: RoleOpt) => !canAssign || (!r.assignable && !user?.roleIds.includes(r.id));
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField name="name" label="Naam" required defaultValue={user?.name} error={err("name")} />
      <TextField name="jobTitle" label="Functie" defaultValue={user?.jobTitle ?? ""} error={err("jobTitle")} placeholder="Bijv. Webdesigner" />
      <SelectField name="baseRole" label="Basisrol" required defaultValue={currentBase} error={err("baseRole")} containerClassName="sm:col-span-2"
        disabled={!canAssign}
        options={[{ value: "", label: "Kies een rol…" }, ...base.filter((r) => r.assignable || r.id === currentBase).map((r) => ({ value: r.id, label: r.name }))]}
        hint="Functie en rol zijn los van elkaar: de rol bepaalt de rechten." />
      {!canAssign && <input type="hidden" name="baseRole" value={currentBase} />}
      <fieldset className="sm:col-span-2">
        <legend className="mb-1.5 text-[13px] font-medium">Aanvullende rollen</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {extra.map((r) => (
            <div key={r.id}>
              <Checkbox name="extraRoles" value={r.id} label={r.name} defaultChecked={user?.roleIds.includes(r.id)} disabled={disabledRole(r)} />
              {!canAssign && user?.roleIds.includes(r.id) && <input type="hidden" name="extraRoles" value={r.id} />}
            </div>
          ))}
        </div>
      </fieldset>
      <TextField name="accessStartsAt" type="date" label="Toegang vanaf" defaultValue={dateInput(user?.accessStartsAt ?? null)} error={err("accessStartsAt")} />
      <TextField name="accessEndsAt" type="date" label="Toegang tot en met" defaultValue={dateInput(user?.accessEndsAt ?? null)} error={err("accessEndsAt")}
        hint="Voor stagiairs en freelancers: daarna wordt de toegang automatisch geblokkeerd" />
    </div>
  );
}

function LinkBox({ link, mailSent }: { link: string; mailSent: boolean }) {
  const toast = useToast();
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted">{mailSent ? "De link is ook per e-mail verstuurd." : "E-mail is nog niet ingesteld. Deel deze link via een veilig kanaal (bijv. persoonlijk bericht)."}</p>
      <div className="flex gap-2">
        <input readOnly value={link} aria-label="Link" onFocus={(e) => e.currentTarget.select()} data-testid="access-link"
          className="h-9 min-w-0 flex-1 rounded-md border border-border bg-surface-2 px-3 font-mono text-xs" />
        <Button variant="secondary" onClick={() => { navigator.clipboard?.writeText(link); toast("Link gekopieerd."); }}><Copy className="size-4" />Kopiëren</Button>
      </div>
    </div>
  );
}

export function UsersManager({ users, roles, perms, currentUserId, mailConfigured, openInvite }: {
  users: UserRow[]; roles: RoleOpt[]; perms: Perms; currentUserId: string; mailConfigured: boolean; openInvite: boolean;
}) {
  const [inviteOpen, setInviteOpen] = useState(openInvite && perms.create);
  const [inviteKey, setInviteKey] = useState(0);
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [link, setLink] = useState<{ link: string; mailSent: boolean; title: string } | null>(null);
  const [confirm, setConfirm] = useState<{ title: string; text: string; label: string; run: () => Promise<{ ok: boolean; message: string }> } | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"alle" | "actief" | "uitgenodigd" | "inactief">("alle");
  const [pending, start] = useTransition();
  const toast = useToast();
  const roleName = (id: string) => roles.find((r) => r.id === id)?.name ?? "?";

  const invite = useFormAction(inviteUser, {
    onSuccess: (s) => { setInviteOpen(false); if (s.data) setLink({ ...s.data, title: "Uitnodiging aangemaakt" }); },
  });
  const edit = useFormAction(updateUser, { onSuccess: () => setEditing(null) });

  const rows = useMemo(() => users.filter((u) =>
    (u.name + " " + u.email + " " + (u.jobTitle ?? "")).toLowerCase().includes(q.toLowerCase()) &&
    (filter === "alle" || (filter === "actief" && u.status === "ACTIVE") || (filter === "uitgenodigd" && u.status === "INVITED") || (filter === "inactief" && (u.status === "BLOCKED" || u.status === "DEACTIVATED")))), [users, q, filter]);

  const run = (fn: () => Promise<{ ok: boolean; message: string; data?: { link: string; mailSent: boolean } }>, title?: string) => start(async () => {
    const r = await fn();
    if (r.ok && r.data && title) setLink({ ...r.data, title }); else toast(r.message, r.ok ? "success" : "error");
  });

  const canTouch = (u: UserRow) => perms.edit && (!u.isSuperAdmin || perms.superAdmin);

  return (
    <>
      <CardHeader title="Gebruikers" description={`${users.filter((u) => u.status === "ACTIVE").length} actief · ${users.filter((u) => u.status === "INVITED").length} uitgenodigd`}
        actions={perms.create && <Button size="sm" onClick={() => { setInviteKey((k) => k + 1); setInviteOpen(true); }}><UserPlus className="size-4" />Gebruiker uitnodigen</Button>} />
      <div className="border-b border-border px-5 py-3">
        <FilterBar>
          <SearchInput placeholder="Zoek op naam, e-mail of functie…" value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ("")} className="w-full sm:w-64" />
          {(["alle", "actief", "uitgenodigd", "inactief"] as const).map((f) => (
            <FilterChip key={f} active={filter === f} onClick={() => setFilter(f)}>{{ alle: "Alle", actief: "Actief", uitgenodigd: "Uitgenodigd", inactief: "Geblokkeerd / uit dienst" }[f]}</FilterChip>
          ))}
        </FilterBar>
      </div>
      <DataTable rows={rows} rowKey={(u) => u.id} caption="Gebruikers"
        empty={<EmptyState icon={Users} title="Geen gebruikers gevonden" description={users.length ? "Pas je zoekopdracht of filter aan." : "Nodig de eerste collega uit."} />}
        columns={[
          { key: "naam", header: "Gebruiker", cell: (u) => (
            <span className="flex items-center gap-3">
              <Avatar name={u.name} />
              <span className="min-w-0"><span className="block font-medium">{u.name}{u.id === currentUserId && <span className="ml-1.5 text-xs font-normal text-muted">(jij)</span>}</span>
                <span className="block truncate text-xs text-muted">{u.email}{u.jobTitle ? ` · ${u.jobTitle}` : ""}</span></span>
            </span>
          ) },
          { key: "rollen", header: "Rollen", hideOnMobile: true, cell: (u) => <span className="flex flex-wrap gap-1">{u.roleIds.map((id) => <Badge key={id}>{roleName(id)}</Badge>)}</span> },
          { key: "status", header: "Status", cell: (u) => (
            <span className="flex flex-wrap gap-1">
              <Badge tone={STATUS[u.status].tone} dot>{STATUS[u.status].label}</Badge>
              {u.expired && <Badge tone="warning">Toegang verlopen</Badge>}
              {u.locked && <Badge tone="warning">Tijdelijk vergrendeld</Badge>}
            </span>
          ) },
          { key: "2fa", header: "2FA", hideOnMobile: true, cell: (u) => u.totp ? <span className="inline-flex items-center gap-1 text-xs text-success"><ShieldCheck className="size-3.5" />Aan</span> : <span className="text-xs text-subtle">Uit</span> },
          { key: "login", header: "Laatst ingelogd", hideOnMobile: true, className: "text-muted whitespace-nowrap", cell: (u) => u.lastLoginAt ? formatRelative(u.lastLoginAt) : "–" },
          { key: "tot", header: "Toegang tot", hideOnMobile: true, className: "text-muted whitespace-nowrap", cell: (u) => u.accessEndsAt ? formatDate(u.accessEndsAt) : "–" },
          { key: "acties", header: "", align: "right", cell: (u) => canTouch(u) && (
            <Dropdown label={`Acties voor ${u.name}`} trigger={({ toggle, open }) => (
              <Button variant="ghost" size="sm" onClick={toggle} aria-expanded={open} aria-label={`Acties voor ${u.name}`}><MoreHorizontal className="size-4" /></Button>
            )}>
              {(close) => (
                <>
                  <MenuItem icon={Pencil} onSelect={() => { close(); setEditing(u); }}>Bewerken</MenuItem>
                  {(u.status === "INVITED" || u.status === "ACTIVE") && (
                    <MenuItem icon={u.status === "INVITED" ? Link2 : KeyRound} onSelect={() => { close(); run(() => createAccessLink(u.id), u.status === "INVITED" ? "Nieuwe uitnodigingslink" : "Herstellink"); }}>
                      {u.status === "INVITED" ? "Nieuwe uitnodigingslink" : "Herstellink aanmaken"}
                    </MenuItem>
                  )}
                  {u.status === "ACTIVE" && <MenuItem icon={LogOut} onSelect={() => { close(); run(() => revokeUserSessions(u.id)); }}>Alle sessies beëindigen</MenuItem>}
                  {perms.reset2fa && u.totp && <MenuItem icon={ShieldOff} onSelect={() => { close(); setConfirm({ title: "Tweestapsverificatie resetten?", text: `${u.name} moet bij de volgende login 2FA opnieuw instellen.`, label: "Resetten", run: () => resetUserTwoFactor(u.id) }); }}>2FA resetten</MenuItem>}
                  {u.id !== currentUserId && <MenuSeparator />}
                  {u.id !== currentUserId && (u.status === "BLOCKED" || u.status === "DEACTIVATED") && (
                    <MenuItem icon={UserCheck} onSelect={() => { close(); run(() => setUserStatus(u.id, "ACTIVE")); }}>Opnieuw activeren</MenuItem>
                  )}
                  {u.id !== currentUserId && u.status !== "BLOCKED" && u.status !== "DEACTIVATED" && (
                    <MenuItem icon={Ban} onSelect={() => { close(); setConfirm({ title: `${u.name} blokkeren?`, text: "Alle sessies worden beëindigd; inloggen is niet meer mogelijk. Gegevens blijven bewaard.", label: "Blokkeren", run: () => setUserStatus(u.id, "BLOCKED") }); }}>Blokkeren</MenuItem>
                  )}
                  {u.id !== currentUserId && u.status !== "DEACTIVATED" && (
                    <MenuItem icon={UserX} onSelect={() => { close(); setConfirm({ title: `${u.name} uit dienst melden?`, text: "Het account wordt gedeactiveerd. Werkzaamheden en historie blijven bewaard.", label: "Deactiveren", run: () => setUserStatus(u.id, "DEACTIVATED") }); }}>Uit dienst (deactiveren)</MenuItem>
                  )}
                </>
              )}
            </Dropdown>
          ) },
        ]} />

      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} size="lg" title="Gebruiker uitnodigen"
        description={mailConfigured ? "De gebruiker ontvangt een e-mail met een link om een wachtwoord te kiezen." : "Je krijgt een uitnodigingslink om zelf te delen (e-mail is nog niet ingesteld)."}>
        <form key={inviteKey} onSubmit={invite.onSubmit} noValidate className="space-y-4">
          <TextField name="email" type="email" label="Zakelijk e-mailadres" required error={invite.fieldError("email")} />
          <UserFields roles={roles} err={invite.fieldError} canAssign />
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button variant="secondary" onClick={() => setInviteOpen(false)}>Annuleren</Button>
            <Button type="submit" loading={invite.pending}>Uitnodigen</Button>
          </div>
        </form>
      </Modal>

      <SidePanel open={!!editing} onClose={() => setEditing(null)} title={editing ? `${editing.name} bewerken` : ""} description={editing?.email}>
        {editing && (
          <form key={editing.id} onSubmit={edit.onSubmit} noValidate className="space-y-4">
            <input type="hidden" name="id" value={editing.id} />
            <UserFields roles={roles} user={editing} err={edit.fieldError} canAssign={perms.assign} />
            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <Button variant="secondary" onClick={() => setEditing(null)}>Annuleren</Button>
              <Button type="submit" loading={edit.pending}>Opslaan</Button>
            </div>
          </form>
        )}
      </SidePanel>

      <Modal open={!!link} onClose={() => setLink(null)} title={link?.title ?? ""} footer={<Button onClick={() => setLink(null)}>Klaar</Button>}>
        {link && <LinkBox link={link.link} mailSent={link.mailSent} />}
      </Modal>

      <ConfirmDialog open={!!confirm} title={confirm?.title ?? ""} description={confirm?.text} confirmLabel={confirm?.label} loading={pending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => { const c = confirm; setConfirm(null); if (c) run(c.run); }} />
    </>
  );
}
