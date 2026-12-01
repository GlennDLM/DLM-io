"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Lock, Plus, Trash2, Users } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SelectField, TextField } from "@/components/ui/field";
import { Checkbox, Switch } from "@/components/ui/controls";
import { Modal } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useFormAction } from "@/components/ui/use-form-action";
import { useToast } from "@/components/ui/toast";
import { ACTIONS, PERMISSION_MODULES, SCOPE_RANK, SCOPES, SUPER_ADMIN_KEY, type Action, type Scope } from "@/lib/permissions";
import { cn } from "@/lib/cn";
import { createRole, deleteRole, saveRole } from "./actions";

type RoleRow = { id: string; key: string; name: string; description: string; isSystem: boolean; isAdditional: boolean; requiresTwoFactor: boolean; users: number; permissions: Record<string, string> };

const ACTION_KEYS = Object.keys(ACTIONS) as Action[];
const GROUPS = [...new Set(PERMISSION_MODULES.map((m) => m.group))];

export function RolesEditor({ roles, selectedKey, canEdit, canCreate, canDelete, canSecurity, isSuperAdmin, ownPerms }: {
  roles: RoleRow[]; selectedKey?: string; canEdit: boolean; canCreate: boolean; canDelete: boolean; canSecurity: boolean; isSuperAdmin: boolean;
  ownPerms: Record<string, string> | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const role = roles.find((r) => r.key === selectedKey);
  const [newOpen, setNewOpen] = useState(false);
  const [del, setDel] = useState(false);
  const [pending, start] = useTransition();
  const save = useFormAction(saveRole);
  const create = useFormAction(createRole, { onSuccess: (s) => { setNewOpen(false); if (s.data) router.push(`/rollen?rol=${s.data.key}`); } });

  const isSuper = role?.key === SUPER_ADMIN_KEY;
  const editable = !!role && canEdit && !isSuper && (!role.isSystem || isSuperAdmin);
  /** Mag deze beheerder dit recht toekennen? (nooit meer dan de eigen rechten) */
  const mayGrant = (perm: string) => ownPerms === null || perm in ownPerms;

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <Card className="h-fit">
        <CardHeader title="Rollen" actions={canCreate && <Button size="sm" variant="secondary" onClick={() => setNewOpen(true)} aria-label="Nieuwe rol"><Plus className="size-4" /></Button>} />
        <ul className="p-2">
          {roles.map((r) => (
            <li key={r.id}>
              <Link href={`/rollen?rol=${r.key}`} aria-current={r.key === selectedKey ? "page" : undefined}
                className={cn("flex items-center gap-2 rounded-md px-2.5 py-2 text-[13px]", r.key === selectedKey ? "bg-accent-soft font-medium text-accent" : "hover:bg-surface-2")}>
                <span className="flex-1 truncate">{r.name}</span>
                {r.isAdditional && <span className="text-[10.5px] text-subtle">aanvullend</span>}
                <span className="inline-flex items-center gap-0.5 text-[11px] text-subtle"><Users className="size-3" />{r.users}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      {role && (
        <Card>
          <form key={role.id} onSubmit={save.onSubmit} noValidate>
            <input type="hidden" name="roleId" value={role.id} />
            <CardHeader title={role.name}
              description={<>{role.isSystem ? "Standaardrol" : "Eigen rol"} · {role.users} gebruiker(s){role.isAdditional ? " · aanvullende rol" : ""}</>}
              actions={<>
                {!role.isSystem && canDelete && <Button variant="ghost" size="sm" onClick={() => setDel(true)} aria-label="Rol verwijderen"><Trash2 className="size-4" /></Button>}
                {editable && <Button type="submit" size="sm" loading={save.pending}>Opslaan</Button>}
              </>} />
            <CardBody className="space-y-5">
              {isSuper ? (
                <p className="flex items-center gap-2 text-sm text-muted"><Lock className="size-4" />Super admins hebben altijd volledige toegang. Deze rol is niet aan te passen; alleen een super admin kan hem toekennen.</p>
              ) : (
                <>
                  {!editable && <p className="flex items-center gap-2 rounded-md bg-surface-2 px-3 py-2 text-[13px] text-muted"><Lock className="size-4" />{role.isSystem && canEdit ? "Alleen een super admin kan standaardrollen aanpassen." : "Je kunt deze rol bekijken maar niet wijzigen."}</p>}
                  <fieldset disabled={!editable} className="grid gap-4 sm:grid-cols-2">
                    <TextField name="name" label="Naam" defaultValue={role.name} error={save.fieldError("name")} />
                    <TextField name="description" label="Omschrijving" defaultValue={role.description} error={save.fieldError("description")} />
                  </fieldset>
                  <fieldset disabled={!editable || !canSecurity}>
                    <SwitchField name="requiresTwoFactor" defaultChecked={role.requiresTwoFactor} label="Tweestapsverificatie verplicht" description={canSecurity ? "Gebruikers met deze rol moeten 2FA instellen voordat ze verder kunnen." : "Alleen aan te passen met beveiligingsrechten."} />
                  </fieldset>
                  <Matrix role={role} editable={editable} mayGrant={mayGrant} />
                </>
              )}
            </CardBody>
          </form>
        </Card>
      )}

      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="Nieuwe rol" description="Start leeg of kopieer de rechten van een bestaande rol.">
        <form onSubmit={create.onSubmit} noValidate className="space-y-4">
          <TextField name="name" label="Naam" required error={create.fieldError("name")} placeholder="Bijv. Campagnebeheer" />
          <SelectField name="copyFrom" label="Rechten kopiëren van" options={[{ value: "", label: "Niets (lege rol)" }, ...roles.filter((r) => r.key !== SUPER_ADMIN_KEY).map((r) => ({ value: r.id, label: r.name }))]} />
          <Checkbox name="isAdditional" label="Aanvullende rol (naast een basisrol)" />
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button variant="secondary" onClick={() => setNewOpen(false)}>Annuleren</Button>
            <Button type="submit" loading={create.pending}>Aanmaken</Button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog open={del} title={`Rol ${role?.name} verwijderen?`} description="Dit kan alleen als de rol aan niemand is toegekend." confirmLabel="Verwijderen" loading={pending}
        onCancel={() => setDel(false)} onConfirm={() => start(async () => { const r = await deleteRole(role!.id); toast(r.message, r.ok ? "success" : "error"); setDel(false); if (r.ok) router.push("/rollen"); })} />
    </div>
  );
}

function SwitchField({ name, defaultChecked, label, description }: { name: string; defaultChecked: boolean; label: string; description: string }) {
  const [on, setOn] = useState(defaultChecked);
  return (<>{on && <input type="hidden" name={name} value="on" />}<Switch checked={on} onChange={setOn} label={label} description={description} /></>);
}

function Matrix({ role, editable, mayGrant }: { role: RoleRow; editable: boolean; mayGrant: (p: string) => boolean }) {
  return (
    <div className="-mx-5 overflow-x-auto">
      <table className="w-full min-w-[820px] text-[13px]">
        <caption className="sr-only">Rechtenmatrix voor {role.name}</caption>
        <thead>
          <tr className="border-y border-border bg-surface-2/50 text-left text-[11.5px] text-muted">
            <th scope="col" className="px-5 py-2 font-medium">Onderdeel</th>
            <th scope="col" className="px-3 py-2 font-medium">Bereik</th>
            {ACTION_KEYS.map((a) => <th key={a} scope="col" className="px-1.5 py-2 text-center font-medium">{ACTIONS[a]}</th>)}
          </tr>
        </thead>
        {GROUPS.map((g) => (
          <tbody key={g}>
            <tr><th colSpan={ACTION_KEYS.length + 2} scope="colgroup" className="px-5 pb-1 pt-3 text-left text-[10.5px] font-semibold uppercase tracking-wider text-subtle">{g}</th></tr>
            {PERMISSION_MODULES.filter((m) => m.group === g).map((m) => {
              const scopes = Object.entries(role.permissions).filter(([p]) => p.startsWith(m.key + ".")).map(([, s]) => s as Scope);
              const scope = scopes.sort((a, b) => SCOPE_RANK[b] - SCOPE_RANK[a])[0] ?? "alles";
              return (
                <tr key={m.key} className="border-b border-border last:border-0">
                  <th scope="row" className="px-5 py-2 text-left font-normal">{m.label}{m.sensitive && <Badge className="ml-2" tone="warning">gevoelig</Badge>}</th>
                  <td className="px-3 py-1.5">
                    {m.scoped ? (
                      <select name={`s:${m.key}`} defaultValue={scope} disabled={!editable} aria-label={`Bereik ${m.label}`}
                        className="h-7 rounded border border-border bg-surface px-1.5 text-[12px]">
                        {(Object.keys(SCOPES) as Scope[]).map((s) => <option key={s} value={s}>{SCOPES[s]}</option>)}
                      </select>
                    ) : <span className="text-xs text-subtle">Organisatie</span>}
                  </td>
                  {ACTION_KEYS.map((a) => {
                    const perm = `${m.key}.${a}`;
                    if (!m.actions.includes(a)) return <td key={a} className="px-1.5 text-center text-subtle">·</td>;
                    const checked = perm in role.permissions;
                    return (
                      <td key={a} className="px-1.5 text-center">
                        <input type="checkbox" name={`p:${perm}`} defaultChecked={checked} disabled={!editable || (!checked && !mayGrant(perm))}
                          aria-label={`${m.label}: ${ACTIONS[a]}`} className="size-4 accent-[var(--accent)]" />
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>
    </div>
  );
}
