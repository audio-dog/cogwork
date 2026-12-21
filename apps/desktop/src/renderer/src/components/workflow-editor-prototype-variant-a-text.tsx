// PROTOTYPE — throwaway. "Show the text" in variant A of the Workflow editor (wayfinder ticket
// #1536): the whole document, read-only, with the lines that the last chip wrote marked for a
// moment. It lets a person check that a chip keeps the body, the comments and the order of the
// front matter. Delete this file with the other workflow-editor-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { cn } from "@cogwork/ui/lib/utils";
import { useTimeoutEffect } from "@react-hookz/web";
import { RiArrowRightSLine } from "@remixicon/react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import { useVariantAUi } from "./workflow-editor-prototype-variant-a-ui";

/** How long a mark stays: the lines of a change, and the control that a Diagnostic points at. */
const markTime = 2400;

/** The key of each timer is the stamp of its mark, so a new mark starts the time again. */
function ChangedTimer() {
  const ui = useVariantAUi();
  useTimeoutEffect(ui.clearChanged, markTime);
  return null;
}

function MarkedTimer() {
  const ui = useVariantAUi();
  useTimeoutEffect(ui.clearMarked, markTime);
  return null;
}

export function MarkTimers() {
  const ui = useVariantAUi();
  return (
    <>
      {ui.changed !== null && <ChangedTimer key={`changed-${ui.changed.stamp}`} />}
      {ui.marked !== null && <MarkedTimer key={`marked-${ui.marked.stamp}`} />}
    </>
  );
}

const linesOf = (text: string) => (text.endsWith("\n") ? text.slice(0, -1) : text).split("\n");

/**
 * The mark comes at once and goes slowly. The line that a save refuses stays red, because the
 * save control names it by its number.
 */
export function DocumentLines() {
  const { state, meta } = useWorkflowEditor();
  const ui = useVariantAUi();
  const refusedLine = meta.reading.kind === "refused" ? meta.reading.refusal.line : null;
  const isChanged = (line: number) =>
    ui.changed !== null && line >= ui.changed.first && line <= ui.changed.last;
  return (
    <ol
      aria-label="The text of the Workflow"
      className="overflow-x-auto rounded-xl border bg-muted/30 py-2 font-mono text-xs leading-5"
    >
      {linesOf(state.text).map((line, position) => (
        // A line has no id: its number is its place in the text.
        <li
          key={position}
          data-changed={isChanged(position + 1) || undefined}
          data-refused={refusedLine === position + 1 || undefined}
          className="flex w-max min-w-full pe-4 transition-colors duration-1000 data-changed:bg-warning/25 data-changed:duration-0 data-refused:bg-destructive/10"
        >
          <span className="w-10 shrink-0 pe-3 text-right text-muted-foreground/60 tabular-nums select-none">
            {position + 1}
          </span>
          <span className="whitespace-pre">{line}</span>
        </li>
      ))}
    </ol>
  );
}

/** Closed by default. It stays open from one Workflow to the next. */
export function DocumentText() {
  const ui = useVariantAUi();
  return (
    <section className="flex flex-col gap-2">
      <div>
        <Button
          size="xs"
          variant="ghost"
          className="-ml-1.5 text-muted-foreground"
          onClick={() => ui.setTextOpen(!ui.textOpen)}
        >
          <RiArrowRightSLine
            data-icon="inline-start"
            className={cn("transition-transform duration-150", ui.textOpen && "rotate-90")}
          />
          {ui.textOpen ? "Hide the text" : "Show the text"}
        </Button>
      </div>
      {ui.textOpen && <DocumentLines />}
    </section>
  );
}
