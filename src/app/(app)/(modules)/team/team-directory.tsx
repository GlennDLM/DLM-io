"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Mail, Phone, UserPlus, Users, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { STATUS_BADGE } from "@/lib/user-status";
import { Card } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar, FilterChip, SearchInput } from "@/components/ui/controls";
import { Modal } from "@/components/ui/modal";
import { useFormAction } from "@/components/ui/use-form-action";
import { useToast } from "@/components/ui/toast";
import type { EmployeeFormOptions } from "@/server/team";
import { EmployeeForm } from "./employee-form";
import { LinkDialog } from "./link-dialog";
import { prepareEmployees, saveEmployee } from "./actions";

type Person = {
  id: string; name: string; jobTitle: string | null; email: string | null; phone: string | null; status: string; avatar: string | null;
  departmentId: string | null; department: string | null; disciplines: { id: string; name: string; domain: "social" | "web" | "content" | null }[];
};


export function TeamDirectory({ people, departments, meId, canCreate, showStatus, missingCurrent, openAdd, options }: {
  people: Person[]; departments: { id: string; name: string }[]; meId: string; canCreate: boolean; showStatus: boolean;
  missingCurrent: number; openAdd: boolean; options: EmployeeFormOptions | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [dept, setDept] = useState<string | null>(null);
  const [adding, setAdding] = useState(openAdd);
  const [formKey, setFormKey] = useState(0);
  const [link, setLink] = useState<{ link: string; mailSent: boolean } | null>(null);
  const [pending, start] = useTransition();
  const save = useFormAction(saveEmployee, {
    onSuccess: (s) => { setAdding(false); if (s.data?.link) setLink({ link: s.data.link, mailSent: s.data.mailSent }); },
  });

  const rows = useMemo(() => people.filter((p) =>
    (!dept || p.departmentId === dept) &&
    [p.name, p.jobTitle, p.department, ...p.disciplines.map((d) => d.name)].join(" ").toLowerCase().includes(q.toLowerCase())), [people, q, dept]);

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterBar>
          <SearchInput placeholder="Zoek op naam, functie of vakgebied…" value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ("")} className="w-full sm:w-72" />
          <FilterChip active={!dept} onClick={() => setDept(null)} count={people.length}>Iedereen</FilterChip>
          {departments.map((d) => (
            <FilterChip key={d.id} active={dept === d.id} onClick={() => setDept(dept === d.id ? null : d.id)} count={people.filter((p) => p.departmentId === d.id).length}>{d.name}</FilterChip>
          ))}
        </FilterBar>
        {canCreate && (
          <div className="flex shrink-0 gap-2">
            {missingCurrent > 0 && (
              <Button variant="secondary" size="sm" loading={pending}
                onClick={() => start(async () => { const r = await prepareEmployees(); toast(r.message, r.ok ? "success" : "error"); router.refresh(); })}>
                <Wand2 className="size-4" />Huidige medewerkers voorbereiden ({missingCurrent})
              </Button>
            )}
            <Button size="sm" onClick={() => { setFormKey((k) => k + 1); setAdding(true); }}><UserPlus className="size-4" />Medewerker toevoegen</Button>
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <Card><EmptyState icon={Users} title="Geen collega's gevonden" description={people.length ? "Pas je zoekopdracht of filter aan." : "Voeg de eerste medewerker toe."} /></Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-label="Collega's">
          {rows.map((p) => {
            const st = showStatus ? STATUS_BADGE[p.status] : undefined;
            return (
              <li key={p.id}>
                <Card className="flex h-full flex-col p-4 transition-colors hover:border-border-strong">
                  <Link href={`/team/${p.id}`} className="flex items-start gap-3">
                    <Avatar name={p.name} src={p.avatar} size="lg" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-text">{p.name}{p.id === meId && <span className="ml-1.5 text-xs font-normal text-muted">(jij)</span>}</span>
                      <span className="block truncate text-[13px] text-muted">{p.jobTitle ?? "Geen functie"}</span>
                      <span className="block truncate text-xs text-subtle">{p.department ?? "Geen afdeling"}</span>
                    </span>
                    {st && <Badge tone={st.tone}>{st.label}</Badge>}
                  </Link>
                  {p.disciplines.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1">{p.disciplines.slice(0, 4).map((d) => <Badge key={d.id} tone={d.domain ?? "neutral"}>{d.name}</Badge>)}</div>
                  )}
                  {(p.email || p.phone) && (
                    <div className="mt-auto flex gap-3 pt-3 text-[12.5px]">
                      {p.email && <a href={`mailto:${p.email}`} className="inline-flex items-center gap-1 text-accent hover:underline"><Mail className="size-3.5" />E-mail</a>}
                      {p.phone && <a href={`tel:${p.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1 text-accent hover:underline"><Phone className="size-3.5" />Bellen</a>}
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      {options && (
        <Modal open={adding} onClose={() => setAdding(false)} size="lg" title="Medewerker toevoegen"
          description="Een voorbereid profiel kan nog niet inloggen. Het account wordt actief na een uitnodiging.">
          <form key={formKey} onSubmit={save.onSubmit} noValidate>
            <EmployeeForm options={options} err={save.fieldError} pending={save.pending} onCancel={() => setAdding(false)} isNew />
          </form>
        </Modal>
      )}
      <LinkDialog link={link} onClose={() => setLink(null)} />
    </>
  );
}
