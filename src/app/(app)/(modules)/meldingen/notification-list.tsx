"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { CheckCheck } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FilterBar, FilterChip } from "@/components/ui/controls";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatRelative } from "@/lib/format";
import { markAllRead, markRead } from "./actions";

export type NotificationItem = { id: string; title: string; body: string | null; href: string | null; read: boolean; createdAt: string; actor: { name: string; avatar: string | null } | null };

export function NotificationList({ items, unread, unreadOnly, empty }: { items: NotificationItem[]; unread: number; unreadOnly: boolean; empty: ReactNode }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <FilterBar>
          <FilterChip active={!unreadOnly} onClick={() => router.replace("/meldingen")}>Alle</FilterChip>
          <FilterChip active={unreadOnly} onClick={() => router.replace("/meldingen?filter=ongelezen")} count={unread}>Ongelezen</FilterChip>
        </FilterBar>
        {unread > 0 && <Button variant="secondary" size="sm" loading={pending} onClick={() => start(async () => { const r = await markAllRead(); toast(r.message, r.ok ? "success" : "error"); router.refresh(); })}><CheckCheck className="size-4" />Alles gelezen</Button>}
      </div>
      {items.length === 0 ? empty : (
        <Card>
          <ul className="divide-y divide-border" aria-label="Meldingen">
            {items.map((n) => (
              <li key={n.id}>
                <Link href={n.href ?? "/meldingen"} onClick={() => { if (!n.read) void markRead(n.id); }}
                  className={cn("flex items-start gap-3 px-4 py-3 hover:bg-surface-2/60", !n.read && "bg-accent-soft/30")}>
                  <Avatar name={n.actor?.name ?? "Workspace"} src={n.actor?.avatar} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-[13.5px]", !n.read && "font-medium")}>{n.title}</span>
                    {n.body && <span className="block truncate text-xs text-muted">{n.body}</span>}
                    <span className="text-xs text-subtle">{formatRelative(n.createdAt)}</span>
                  </span>
                  {!n.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" aria-label="ongelezen" />}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
