// PROTOTYPE — throwaway. The mark of a Diagnostic at the control of its path, in variant A of the
// Workflow editor (wayfinder ticket #1536): a small icon with a hover card. Delete this file with
// the other workflow-editor-prototype files.

import { HoverCard, HoverCardContent, HoverCardTrigger } from "@cogwork/ui/components/hover-card";
import { cn } from "@cogwork/ui/lib/utils";
import { RiErrorWarningFill, RiInformationFill } from "@remixicon/react";

import type { FrontMatterPath } from "./workflow-editor-prototype-document";
import { useDiagnosticsAt } from "./workflow-editor-prototype-variant-a-ui";

/** The look of a control while the banner of a Diagnostic points at it. */
export const markedClassName =
  "transition-[box-shadow,background-color] duration-300 data-marked:bg-warning/15 data-marked:ring-2 data-marked:ring-warning/60";

/**
 * WM-22 at the control: a Diagnostic that stops the Workflow is red, and advice is yellow. The
 * message is in a hover card, so the control keeps its size.
 */
export function DiagnosticMark({ path }: { path: FrontMatterPath }) {
  const diagnostics = useDiagnosticsAt(path);
  if (diagnostics.length === 0) return null;
  const stops = diagnostics.some((diagnostic) => diagnostic.class === "stops");
  return (
    <HoverCard>
      <HoverCardTrigger
        delay={150}
        render={
          <span
            aria-label={stops ? "This stops the Workflow" : "Advice"}
            className={cn(
              "inline-flex shrink-0 cursor-default align-[-0.15em] [&_svg]:size-[1.1em]",
              stops ? "text-destructive" : "text-warning",
            )}
          />
        }
      >
        {stops ? <RiErrorWarningFill /> : <RiInformationFill />}
      </HoverCardTrigger>
      <HoverCardContent side="top" align="start" className="flex w-72 flex-col gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          {stops ? "This stops the Workflow" : "Advice"}
        </span>
        {diagnostics.map((diagnostic) => (
          <span key={diagnostic.message} className="text-sm leading-snug">
            {diagnostic.message}
          </span>
        ))}
      </HoverCardContent>
    </HoverCard>
  );
}
