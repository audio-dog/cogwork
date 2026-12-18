// PROTOTYPE — throwaway. "Show the text" at the end of the reading view of variant C of the
// Workflow editor: the whole document, read-only, with the lines that the chat agent changed
// (wayfinder ticket #1536). Delete this file with the other workflow-editor-prototype files.

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import { cn } from "@cogwork/ui/lib/utils";
import { RiArrowRightSLine } from "@remixicon/react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import { type TextLine, textLines } from "./workflow-editor-prototype-variant-c-changes";
import { useVariantC } from "./workflow-editor-prototype-variant-c-context";

const lineSigns = { same: "", added: "+", removed: "−" } as const;

function Line({ line }: { line: TextLine }) {
  return (
    <div
      className={cn(
        "grid grid-cols-[2rem_1rem_minmax(0,1fr)] px-2",
        line.kind === "added" && "bg-success/15",
        line.kind === "removed" && "bg-destructive/8 text-muted-foreground",
      )}
    >
      <span aria-hidden className="pe-2 text-right text-muted-foreground/70 tabular-nums select-none">
        {line.kind === "removed" ? "" : line.number}
      </span>
      <span aria-hidden className="text-muted-foreground select-none">
        {lineSigns[line.kind]}
      </span>
      <code
        className={cn(
          "min-h-[1lh] font-mono wrap-anywhere whitespace-pre-wrap",
          line.kind === "removed" && "line-through decoration-destructive/50",
        )}
      >
        {line.text}
      </code>
    </div>
  );
}

/** The whole document as text. A person reads it here, and changes it in the conversation. */
export function WholeText() {
  const { state } = useWorkflowEditor();
  const { meta } = useVariantC();
  return (
    <Collapsible className="flex flex-col gap-2">
      <CollapsibleTrigger className="group/text flex w-fit cursor-pointer items-center gap-1 rounded-sm text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60">
        <RiArrowRightSLine
          aria-hidden
          className="size-3.5 transition-transform group-aria-expanded/text:rotate-90"
        />
        Show the text
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="overflow-hidden rounded-md border border-border/70 bg-muted/45 py-1.5 font-mono text-[0.6875rem] leading-relaxed select-text">
          {textLines(meta.previousText, state.text).map((line, index) => (
            // A line has no id: its place in the text is its name.
            <Line key={`${line.kind}:${index}`} line={line} />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
