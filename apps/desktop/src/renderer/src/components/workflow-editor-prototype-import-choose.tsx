// PROTOTYPE — throwaway. The first step of an import of a Workflow: the person drops or chooses a
// file, or pastes the text (wayfinder ticket #1536). The sample buttons are for the prototype only.
// Delete this file with the other workflow-editor-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Textarea } from "@cogwork/ui/components/textarea";
import { cn } from "@cogwork/ui/lib/utils";
import { RiFileUploadLine } from "@remixicon/react";
import { type ChangeEvent, type DragEvent, useRef } from "react";

import { useWorkflowImport } from "./workflow-editor-prototype-import-context";
import { importSamples } from "./workflow-editor-prototype-import-samples";

/** A real file input and a real drop. The button opens the file dialog of the system. */
function FileDropArea() {
  const { state, actions } = useWorkflowImport();
  const input = useRef<HTMLInputElement>(null);

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const [file] = event.target.files ?? [];
    if (file) actions.chooseFile(file);
    // The same file can be chosen a second time only when the input is empty.
    event.target.value = "";
  }

  function drop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    const [file] = event.dataTransfer.files;
    if (file) actions.chooseFile(file);
    else actions.setDragging(false);
  }

  function dragOver(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    if (!state.dragging) actions.setDragging(true);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={dragOver}
        onDragLeave={() => actions.setDragging(false)}
        onDrop={drop}
        className={cn(
          // A child that takes pointer events ends the drag over the button each time the pointer enters it.
          "flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed px-6 py-10 text-center transition-colors outline-none *:pointer-events-none hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          state.dragging && "border-ring bg-muted/60",
        )}
      >
        <RiFileUploadLine aria-hidden className="size-6 text-muted-foreground" />
        <span className="text-sm font-medium">Drop a Workflow file, or choose one</span>
        <span className="font-mono text-xs text-muted-foreground">.md</span>
      </button>
      <input
        ref={input}
        hidden
        type="file"
        aria-label="Workflow file"
        accept=".md,.markdown,text/markdown,text/plain"
        onChange={choose}
      />
    </>
  );
}

function Samples() {
  const { actions } = useWorkflowImport();
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <span>Samples</span>
      {importSamples.map((sample) => (
        <Button
          key={sample.label}
          size="xs"
          variant="link"
          className="h-auto p-0"
          onClick={() => actions.chooseSample(sample)}
        >
          {sample.label}
        </Button>
      ))}
    </div>
  );
}

/** The first step: the text of the Workflow. */
export function ChooseText() {
  const { state, actions } = useWorkflowImport();
  return (
    <div className="flex flex-col gap-5">
      <FileDropArea />
      <Textarea
        aria-label="The text of the Workflow"
        placeholder="Or paste the text of a Workflow"
        value={state.text}
        spellCheck={false}
        className="max-h-96 min-h-48 overflow-auto font-mono text-xs leading-5 md:text-xs"
        onChange={(event) => actions.setText(event.target.value)}
      />
      <Samples />
    </div>
  );
}
