// PROTOTYPE — throwaway. The review page of an import of a Workflow file (wayfinder ticket #1536,
// open point 9). It shows in the detail pane of the Definitions tab: the person chooses the text,
// reads what the Workflow does, and then the import makes the Workflow, off. Delete this file with
// the other workflow-editor-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { RiArrowRightSLine, RiUploadLine } from "@remixicon/react";

import { ChooseText } from "./workflow-editor-prototype-import-choose";
import { useWorkflowImport } from "./workflow-editor-prototype-import-context";
import { WorkflowImportProvider } from "./workflow-editor-prototype-import-provider";
import { ReviewText } from "./workflow-editor-prototype-import-review";

function ImportHeader() {
  const { state } = useWorkflowImport();
  return (
    <header className="flex h-10 shrink-0 items-center gap-1.5 border-b px-5 text-sm">
      <RiUploadLine aria-hidden className="size-4 text-muted-foreground" />
      <h1 className="font-medium">Import a Workflow</h1>
      <RiArrowRightSLine aria-hidden className="size-4 text-muted-foreground" />
      <span className="text-muted-foreground">{state.reviewing ? "Review" : "Choose the text"}</span>
    </header>
  );
}

function ChooseFooter() {
  const { state, actions } = useWorkflowImport();
  return (
    <>
      <Button size="sm" variant="ghost" onClick={actions.cancel}>
        Cancel
      </Button>
      <Button size="sm" disabled={state.text.trim() === ""} onClick={actions.review}>
        Review
      </Button>
    </>
  );
}

function ReviewFooter() {
  const { actions, meta } = useWorkflowImport();
  return (
    <>
      <p className="me-auto text-sm text-muted-foreground">It stays off until you turn it on.</p>
      <Button size="sm" variant="ghost" onClick={actions.cancel}>
        Cancel
      </Button>
      <Button size="sm" disabled={!meta.canImport} onClick={actions.importWorkflow}>
        Import
      </Button>
    </>
  );
}

function ImportSteps() {
  const { state } = useWorkflowImport();
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ImportHeader />
      <div className="min-h-0 flex-1 overflow-auto">
        <div className="mx-auto flex w-full max-w-[46rem] flex-col gap-7 px-8 py-6">
          {state.reviewing ? <ReviewText /> : <ChooseText />}
        </div>
      </div>
      {/* The prototype bar floats over the bottom of the window. The space keeps the buttons clear of it. */}
      <footer className="flex shrink-0 items-center justify-end gap-2 border-t px-5 pt-3 pb-16">
        {state.reviewing ? <ReviewFooter /> : <ChooseFooter />}
      </footer>
    </div>
  );
}

export function WorkflowImportReview() {
  return (
    <WorkflowImportProvider>
      <ImportSteps />
    </WorkflowImportProvider>
  );
}
