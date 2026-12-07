"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useFormAction } from "@/components/ui/use-form-action";
import { createContractAction } from "../actions";
import { ContractFields, type HeaderValues } from "../contract-fields";

type Opt = { value: string; label: string };

export function NewContractForm({ clients, staff, initial }: { clients: Opt[]; staff: Opt[]; initial: HeaderValues }) {
  const { onSubmit, pending, fieldError } = useFormAction(createContractAction);
  return (
    <Card className="max-w-3xl p-5">
      <form onSubmit={onSubmit} noValidate aria-label="Nieuw contract">
        <ContractFields v={initial} clients={clients} staff={staff} err={fieldError} />
        <div className="mt-4 flex justify-end"><Button type="submit" loading={pending}>Contract aanmaken</Button></div>
      </form>
    </Card>
  );
}
