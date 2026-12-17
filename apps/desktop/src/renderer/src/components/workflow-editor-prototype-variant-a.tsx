// PROTOTYPE — throwaway. Variant A of the Workflow editor, "Composer": the instructions are a
// composer, and the settings are chips (wayfinder ticket #1536). The column is the chat lane: the
// header, the notices, "When", the composer, and the text of the document. Delete this file with
// the other workflow-editor-prototype files.

import { Alert, AlertDescription, AlertTitle } from "@cogwork/ui/components/alert";
import { RiErrorWarningLine } from "@remixicon/react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import { WorkflowComposer } from "./workflow-editor-prototype-variant-a-composer";
import { EditorHeader } from "./workflow-editor-prototype-variant-a-header";
import { EditorNotices } from "./workflow-editor-prototype-variant-a-notices";
import { DocumentLines, DocumentText, MarkTimers } from "./workflow-editor-prototype-variant-a-text";
import { WhenSection } from "./workflow-editor-prototype-variant-a-triggers";

/**
 * The front matter does not parse, so no chip can read or write it. A text from an import or from
 * the chat agent can be in this state. Variant A has no control that edits the text, so it shows
 * the cause and the text.
 */
function UnreadableDocument() {
  const { meta } = useWorkflowEditor();
  if (meta.view !== null || meta.reading.kind === "decoded") return null;
  return (
    <>
      <Alert variant="error">
        <RiErrorWarningLine />
        <AlertTitle>The settings of this Workflow do not parse</AlertTitle>
        <AlertDescription>{meta.reading.refusal.message}</AlertDescription>
      </Alert>
      <DocumentLines />
    </>
  );
}

/** The text is below the composer while the chips can write it. */
function ReadableDocumentText() {
  const { meta } = useWorkflowEditor();
  if (meta.view === null) return null;
  return <DocumentText />;
}

export function VariantA() {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="mx-auto flex w-full max-w-[50rem] flex-col gap-6 px-8 pt-7 pb-16">
        <div className="flex flex-col gap-3">
          <EditorHeader />
          <EditorNotices />
        </div>
        <UnreadableDocument />
        <WhenSection />
        <WorkflowComposer />
        <ReadableDocumentText />
      </div>
      <MarkTimers />
    </div>
  );
}
