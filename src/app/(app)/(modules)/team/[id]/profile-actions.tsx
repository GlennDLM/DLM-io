"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Pencil, Send, UserCog } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { SidePanel } from "@/components/ui/modal";
import { useFormAction } from "@/components/ui/use-form-action";
import { useToast } from "@/components/ui/toast";
import type { EmployeeFormOptions } from "@/server/team";
import { EmployeeForm, type EmployeeValues } from "../employee-form";
import { LinkDialog } from "../link-dialog";
import { inviteEmployee, saveEmployee } from "../actions";

export function ProfileActions({ isSelf, canEdit, openEdit, status, hasEmail, options, values, name }: {
  name: string; isSelf: boolean; canEdit: boolean; openEdit: boolean; status: string; hasEmail: boolean; options: EmployeeFormOptions | null; values: EmployeeValues;
}) {
  const [editing, setEditing] = useState(openEdit);
  const [link, setLink] = useState<{ link: string; mailSent: boolean } | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const save = useFormAction(saveEmployee, { onSuccess: () => { setEditing(false); router.refresh(); } });
  return (
    <>
      {isSelf && <Link href="/account" className={buttonClasses("secondary", "md")}><UserCog className="size-4" />Mijn account</Link>}
      {canEdit && (status === "PREPARED" || status === "INVITED") && (
        <Button variant="secondary" disabled={!hasEmail} title={hasEmail ? undefined : "Vul eerst een e-mailadres in"} loading={pending}
          onClick={() => start(async () => { const r = await inviteEmployee(values.id!); if (r.ok && r.data) { setLink(r.data); router.refresh(); } else toast(r.message, "error"); })}>
          <Send className="size-4" />{status === "PREPARED" ? "Uitnodigen" : "Nieuwe uitnodiging"}
        </Button>
      )}
      {canEdit && <Button onClick={() => setEditing(true)}><Pencil className="size-4" />Bewerken</Button>}
      {options && (
        <SidePanel open={editing} onClose={() => setEditing(false)} title={`${name} bewerken`} className="w-[min(40rem,100vw)]">
          <form onSubmit={save.onSubmit} noValidate>
            <EmployeeForm values={values} options={options} err={save.fieldError} pending={save.pending} onCancel={() => setEditing(false)} isNew={false} />
          </form>
        </SidePanel>
      )}
      <LinkDialog link={link} onClose={() => setLink(null)} />
    </>
  );
}
