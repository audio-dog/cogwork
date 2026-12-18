// PROTOTYPE — throwaway. The detail pane of the Definitions tab: the variant of the Workflow editor
// that the prototype bar selects, or the review page of an import (wayfinder ticket #1536). Delete
// this file with the other workflow-editor-prototype files.

import { Empty, EmptyHeader, EmptyTitle } from "@cogwork/ui/components/empty";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import { WorkflowImportReview } from "./workflow-editor-prototype-import";
import { VariantA } from "./workflow-editor-prototype-variant-a";
import { VariantB } from "./workflow-editor-prototype-variant-b";
import { VariantC } from "./workflow-editor-prototype-variant-c";
import { VariantD } from "./workflow-editor-prototype-variant-d";

/** The key is the id of the Workflow, so the state of a variant starts again for each Workflow. */
function OpenVariant() {
  const { state } = useWorkflowEditor();
  if (state.variant === "B") return <VariantB key={state.workflowId} />;
  if (state.variant === "C") return <VariantC key={state.workflowId} />;
  if (state.variant === "A") return <VariantA key={state.workflowId} />;
  return <VariantD key={state.workflowId} />;
}

/**
 * The pane is a column with the full height and width of the right side. A variant decides its own
 * layout and scroll: its root element takes `min-h-0 flex-1`.
 */
export function WorkflowEditorPrototype() {
  const { state } = useWorkflowEditor();
  if (state.importOpen) return <WorkflowImportReview />;
  if (state.workflowId === "") {
    return (
      <Empty className="min-h-0 flex-1">
        <EmptyHeader>
          <EmptyTitle>No Workflow</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }
  return <OpenVariant />;
}
