// PROTOTYPE — throwaway. The parts that each section of the review page of an import uses: the
// section with its heading, the warning line, and the rows of a list of settings (wayfinder ticket
// #1536). Delete this file with the other workflow-editor-prototype files.

import { RiErrorWarningLine } from "@remixicon/react";
import { type ReactNode, useId } from "react";

export function ReviewSection({ title, children }: { title: string; children: ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2.5">
      <h2 id={headingId} className="text-xs font-medium text-muted-foreground select-none">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** A fact that the person must see before the import. */
export function Warning({ children }: { children: ReactNode }) {
  return (
    <p className="text-warning-foreground flex items-start gap-2 text-sm">
      <RiErrorWarningLine aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/** The grid of a list of settings: the name of each setting, then what the file says. */
export const settingRows = "grid grid-cols-[8.5rem_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm";
export const settingName = "text-muted-foreground";
