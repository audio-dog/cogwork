// PROTOTYPE — throwaway. The marks of the reading view of variant C of the Workflow editor: text
// that the chat agent added or removed, and the mark of a Diagnostic at its sentence (wayfinder
// ticket #1536). Delete this file with the other workflow-editor-prototype files.

import { HoverCard, HoverCardContent, HoverCardTrigger } from "@cogwork/ui/components/hover-card";
import { cn } from "@cogwork/ui/lib/utils";
import { RiErrorWarningFill, RiInformationLine } from "@remixicon/react";
import type { ReactNode } from "react";

import type { Diagnostic } from "./workflow-editor-prototype-document-check";

/** Words that the chat agent added, in a sentence. */
export const addedMark =
  "rounded-[0.2rem] bg-success/20 box-decoration-clone px-[0.2em] py-[0.1em] no-underline";

/** Words that the chat agent removed, in a sentence. */
export const removedMark =
  "rounded-[0.2rem] bg-destructive/8 box-decoration-clone px-[0.2em] py-[0.1em] text-muted-foreground line-through decoration-destructive/60";

/** A whole row or paragraph that the chat agent added. */
export const addedBlock = "-mx-2.5 rounded-md border-l-2 border-success bg-success/10 px-2 py-1";

/** A whole row or paragraph that the chat agent removed. */
export const removedBlock =
  "-mx-2.5 rounded-md border-l-2 border-destructive/50 bg-destructive/5 px-2 py-1 text-muted-foreground line-through decoration-destructive/50";

// The mix is in oklab: in oklch, the hue goes from yellow to the blue of the foreground through green.
/** The warning color of the design system, dark enough to read as text. */
export const warningText = "text-[color-mix(in_oklab,var(--warning),var(--foreground)_40%)]";

/**
 * A value of a sentence. When the chat agent changed it, the words of the earlier revision show
 * struck through before it. No children: the value went.
 */
export function Changed({ earlier, children }: { earlier: string | null; children?: ReactNode }) {
  if (earlier === null) return children;
  return (
    <>
      {earlier !== "" && <del className={removedMark}>{earlier}</del>}
      {earlier !== "" && children !== undefined && " "}
      {children !== undefined && <ins className={addedMark}>{children}</ins>}
    </>
  );
}

/**
 * The mark of the Diagnostics at one sentence (WM-22): a warning mark when one stops the Workflow,
 * a quiet mark for advice. The messages are in a hover card.
 */
export function DiagnosticMark({ diagnostics }: { diagnostics: ReadonlyArray<Diagnostic> }) {
  if (diagnostics.length === 0) return null;
  const stops = diagnostics.some((diagnostic) => diagnostic.class === "stops");
  return (
    <HoverCard>
      <HoverCardTrigger
        delay={150}
        render={<button type="button" aria-label={stops ? "Stops the Workflow" : "Advice"} />}
        className={cn(
          "inline-flex size-4 shrink-0 cursor-default items-center justify-center rounded-sm align-[-0.15em] outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
          stops ? warningText : "text-muted-foreground",
        )}
      >
        {stops ? <RiErrorWarningFill className="size-4" /> : <RiInformationLine className="size-4" />}
      </HoverCardTrigger>
      <HoverCardContent align="start" className="flex w-72 flex-col gap-1.5">
        <p className="text-xs font-medium text-muted-foreground">
          {stops ? "This stops the Workflow" : "Advice"}
        </p>
        {diagnostics.map((diagnostic) => (
          <p key={diagnostic.message} className="text-sm">
            {diagnostic.message}
          </p>
        ))}
      </HoverCardContent>
    </HoverCard>
  );
}

/** The Diagnostics whose path starts with the given path. */
export const diagnosticsAt = (diagnostics: ReadonlyArray<Diagnostic>, path: ReadonlyArray<string | number>) =>
  diagnostics.filter((diagnostic) => path.every((segment, index) => diagnostic.path[index] === segment));

export function PartHeading({ children }: { children: ReactNode }) {
  return <h2 className="text-xs font-medium text-muted-foreground">{children}</h2>;
}
