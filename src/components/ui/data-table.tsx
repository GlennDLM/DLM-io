import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type Column<T> = {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
  /** Verberg kolom op kleine schermen */
  hideOnMobile?: boolean;
  align?: "left" | "right";
};

/**
 * Basistabel voor alle overzichten. Compact, met lege toestand.
 * Sorteren/filteren/paginering wordt server-side via zoekparameters gedaan
 * (wordt per module toegevoegd zodra er grote datasets zijn, vanaf fase 4).
 */
export function DataTable<T>({ columns, rows, rowKey, empty, caption }: {
  columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string; empty: ReactNode; caption?: string;
}) {
  if (rows.length === 0) return <>{empty}</>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr className="border-b border-border text-left">
            {columns.map((c) => (
              <th key={c.key} scope="col" className={cn(
                "px-4 py-2.5 text-[12px] font-medium text-muted whitespace-nowrap",
                c.hideOnMobile && "hidden md:table-cell", c.align === "right" && "text-right", c.className)}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className="border-b border-border last:border-0 hover:bg-surface-2/60">
              {columns.map((c) => (
                <td key={c.key} className={cn("px-4 py-2.5 align-top text-text",
                  c.hideOnMobile && "hidden md:table-cell", c.align === "right" && "text-right tabular", c.className)}>
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
