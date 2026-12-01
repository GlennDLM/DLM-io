import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";

type Changes = Record<string, { van: unknown; naar: unknown }>;

/** Vergelijkt twee objecten en geeft alleen gewijzigde velden terug. */
export function diff<T extends Record<string, unknown>>(before: T | null, after: T, keys: (keyof T)[]): Changes {
  const out: Changes = {};
  for (const k of keys) {
    const a = before?.[k] ?? null;
    const b = after[k] ?? null;
    if (a !== b) out[String(k)] = { van: a, naar: b };
  }
  return out;
}

export type AuditActor = { id: string; name: string } | null;

/**
 * Schrijft een regel in het (append-only) auditlog met de ingelogde gebruiker als actor.
 * Acties die met "auth." of "security." beginnen vallen onder het beveiligingslogboek.
 */
export async function writeAudit(
  entry: { action: string; entityType: string; entityId?: string; summary: string; changes?: Changes; actor?: AuditActor; ipAddress?: string | null },
  tx: Prisma.TransactionClient = db,
) {
  await tx.auditLog.create({
    data: {
      actorId: entry.actor?.id ?? null,
      actorLabel: entry.actor?.name ?? "Systeem",
      ipAddress: entry.ipAddress ?? null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      summary: entry.summary,
      changes: entry.changes && Object.keys(entry.changes).length ? (entry.changes as Prisma.InputJsonValue) : undefined,
    },
  });
}
