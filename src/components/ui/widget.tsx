import type { ReactNode } from "react";
import { Card } from "./card";
import { cn } from "@/lib/cn";

/**
 * Dashboardwidget: vaste kop (titel, optionele periode/acties) + inhoud.
 * In fase 3 komen verplaatsen/verbergen/toevoegen per gebruiker erbij; de widget
 * zelf blijft hetzelfde component.
 */
export function Widget({ title, subtitle, actions, children, className, bodyClassName }: {
  title: string; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string;
}) {
  return (
    <Card className={cn("flex flex-col", className)}>
      <div className="flex items-start justify-between gap-3 px-4 pt-3.5">
        <div className="min-w-0">
          <h3 className="text-[13.5px] font-semibold text-text">{title}</h3>
          {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
      <div className={cn("flex-1 px-4 pb-4 pt-3", bodyClassName)}>{children}</div>
    </Card>
  );
}
