// PROTOTYPE — throwaway. The styles, the sections and the hint tooltip of the thread details card of
// the chat home layout prototype (wayfinder ticket #1535), after `threadDetailsPanelStyles.ts`,
// `ThreadDetailsSection.tsx` and `ThreadDetailsBlocks.tsx` of t3code.
// Delete this file with the other layout-prototype files.

import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { type ReactElement, type ReactNode, useId } from "react";

// ---------------------------------------------------------------------------------------------
// The parts of the card (`threadDetailsPanelStyles.ts`, `ThreadDetailsSection.tsx`)
// ---------------------------------------------------------------------------------------------

export const control =
  "relative inline-flex h-8 min-w-0 shrink-0 cursor-pointer items-center gap-2.5 rounded-lg border border-transparent px-2.5 text-left text-[13px] font-medium whitespace-nowrap text-foreground/80 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-64";
export const rowControl = cn(
  control,
  "w-full justify-start hover:bg-foreground/5 data-popup-open:bg-foreground/5",
);
export const lockedRow = cn(control, "w-full cursor-default justify-start");
export const iconClass = "size-4 shrink-0 text-muted-foreground";
export const statusText = "shrink-0 text-[0.6875rem] font-normal";

/** A section with its heading. */
export function DetailsSection({
  title,
  actions,
  className,
  children,
}: {
  title: string;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={cn("px-2 pt-2 pb-2.5", className)}>
      <div className="mb-1 flex min-h-8 min-w-0 items-center justify-between gap-2 px-2.5">
        <h3
          id={headingId}
          className="min-w-0 truncate text-[0.6875rem] font-medium text-muted-foreground select-none"
        >
          {title}
        </h3>
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

/** A section whose rows name themselves: no heading shows. */
export function DetailsBlock({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={label} className={cn("flex flex-col px-2 pt-2 pb-2.5", className)}>
      {children}
    </section>
  );
}

export function HintTooltip({
  trigger,
  title,
  hint,
}: {
  trigger: ReactElement;
  title: string;
  hint: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger delay={200} render={trigger} />
      <TooltipContent side="left">
        <span className="block font-medium">{title}</span>
        <span className="block text-muted-foreground">{hint}</span>
      </TooltipContent>
    </Tooltip>
  );
}
