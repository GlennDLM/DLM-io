import type { ReactNode } from "react";

/** Lichte tooltip op hover en toetsenbordfocus. Voor essentiële info nooit alleen een tooltip gebruiken. */
export function Tooltip({ content, children, side = "top" }: { content: string; children: ReactNode; side?: "top" | "bottom" }) {
  return (
    <span className="group/tt relative inline-flex">
      {children}
      <span role="tooltip"
        className={`pointer-events-none absolute left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-md bg-text px-2 py-1 text-[11.5px] font-medium text-bg opacity-0 shadow transition-opacity delay-150 group-hover/tt:opacity-100 group-focus-within/tt:opacity-100 ${side === "top" ? "bottom-full mb-1.5" : "top-full mt-1.5"}`}>
        {content}
      </span>
    </span>
  );
}
