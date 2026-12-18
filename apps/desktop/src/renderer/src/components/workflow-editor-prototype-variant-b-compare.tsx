// PROTOTYPE — throwaway. The comparison of the draft with the newer revision that refused its save
// (WM-21), in variant B of the Workflow editor prototype (wayfinder ticket #1536): the two texts
// side by side, with the lines that are different marked. Delete this file with the other
// workflow-editor-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@cogwork/ui/components/dialog";
import { cn } from "@cogwork/ui/lib/utils";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import { useDocumentEditor } from "./workflow-editor-prototype-variant-b-context";
import { type CompareRow, compareRows, type DiffRow } from "./workflow-editor-prototype-variant-b-lines";

/** A place with no line: the other text has a line that this text does not have. */
function NoLine() {
  return <div className="col-span-2 bg-muted/60" />;
}

function DraftLine({ row, different }: { row: DiffRow; different: boolean }) {
  return (
    <>
      <span
        className={cn(
          "px-2 text-right text-muted-foreground/70 tabular-nums select-none",
          different && "bg-destructive/15 text-destructive",
        )}
      >
        {row.before + 1}
      </span>
      <span className={cn("px-2 break-words whitespace-pre-wrap", different && "bg-destructive/10")}>
        {row.text}
      </span>
    </>
  );
}

function NewestLine({ row, different }: { row: DiffRow; different: boolean }) {
  return (
    <>
      <span
        className={cn(
          "border-l px-2 text-right text-muted-foreground/70 tabular-nums select-none",
          different && "bg-success/20 text-foreground",
        )}
      >
        {row.after + 1}
      </span>
      <span className={cn("px-2 break-words whitespace-pre-wrap", different && "bg-success/10")}>
        {row.text}
      </span>
    </>
  );
}

function CompareLine({ row }: { row: CompareRow }) {
  return (
    <div className="grid min-h-5 grid-cols-[2.75rem_minmax(0,1fr)_2.75rem_minmax(0,1fr)]">
      {row.left === null ? <NoLine /> : <DraftLine row={row.left} different={row.different} />}
      {row.right === null ? <NoLine /> : <NewestLine row={row.right} different={row.different} />}
    </div>
  );
}

export function CompareDialog() {
  const { state, actions } = useWorkflowEditor();
  const editor = useDocumentEditor();
  if (state.save.kind !== "conflict") return null;
  const { newest } = state.save;
  const reload = () => {
    editor.actions.setCompareOpen(false);
    actions.reloadNewest();
  };
  return (
    <Dialog open={editor.state.compareOpen} onOpenChange={(open) => editor.actions.setCompareOpen(open)}>
      <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-[min(72rem,calc(100%-4rem))]">
        <DialogHeader>
          <DialogTitle>A newer revision exists</DialogTitle>
          <DialogDescription>
            Your draft started from revision {state.revision}. A different session saved revision{" "}
            {newest.revision}.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 text-xs font-medium text-muted-foreground">
          <span>Your draft</span>
          <span>Revision {newest.revision}</span>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border font-mono text-xs leading-5">
          {compareRows(state.text, newest.text).map((row, index) => (
            // A row of the comparison has no id: its place is its name.
            <CompareLine key={index} row={row} />
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => editor.actions.setCompareOpen(false)}>
            Keep my draft
          </Button>
          <Button onClick={reload}>Reload revision {newest.revision}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
