// PROTOTYPE — throwaway. The work log rows of the requests of the chat home layout prototype (wayfinder
// ticket #1535), after `WorkLogLine` and `WorkLogRow` of t3code.
// Delete this file with the other layout-prototype files.

import type { ComponentProps, ReactNode } from "react";

// ---------------------------------------------------------------------------------------------
// The rows of the work log
// ---------------------------------------------------------------------------------------------

/** The icon column of `WorkLogLine` of t3code. */
function RowIcon({ children }: { children: ReactNode }) {
  return (
    <span className="relative w-6 shrink-0 leading-0">
      <span className="inline-block size-6 overflow-hidden align-[calc(0.5cap_-_0.75rem)]">
        <span className="flex size-full items-center justify-center">{children}</span>
      </span>
    </span>
  );
}

/** `WorkLogRow` with `wrapLabel`: a request that waits, with its details and actions below. */
export function RequestRow({
  icon,
  label,
  children,
  ...props
}: { icon: ReactNode; label: ReactNode; children: ReactNode } & Omit<
  ComponentProps<"section">,
  "className"
>) {
  return (
    <section {...props} className="relative w-full min-w-0 rounded-md px-0.5 py-0.5">
      <div className="flex min-h-6 min-w-0 items-start gap-1.5 text-sm leading-relaxed">
        <div className="flex min-w-0 flex-1 items-baseline gap-1.5">
          <RowIcon>{icon}</RowIcon>
          <div className="min-w-0 flex-1 text-muted-foreground">{label}</div>
        </div>
      </div>
      {children}
    </section>
  );
}

/** `WorkLogRow` with one truncated line: a request that has its answer. */
export function QuietRow({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-6 min-w-0 items-center gap-1.5 px-0.5 py-0.5 text-sm leading-relaxed">
      <RowIcon>{icon}</RowIcon>
      <div className="min-w-0 flex-1 truncate text-muted-foreground">{children}</div>
    </div>
  );
}
