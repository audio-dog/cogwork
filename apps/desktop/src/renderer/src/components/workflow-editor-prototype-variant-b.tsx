// PROTOTYPE — throwaway. Variant B ("Document") of the Workflow editor prototype (wayfinder ticket
// #1536): the text is the editor, and a form writes the front matter. The whole document is one
// text field at the left. The inspector at the right reads the same text and writes into it.
// Delete this file with the other workflow-editor-prototype files.

import { useKeyboardEvent } from "@react-hookz/web";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import { DocumentInspector } from "./workflow-editor-prototype-variant-b-inspector";
import { DocumentEditorProvider } from "./workflow-editor-prototype-variant-b-provider";
import { DocumentText } from "./workflow-editor-prototype-variant-b-text";
import { DocumentTopBar } from "./workflow-editor-prototype-variant-b-top-bar";

const isSaveKey = (event: KeyboardEvent) =>
  (event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "s";

function DocumentEditor() {
  const { actions } = useWorkflowEditor();
  // The key is for the window: the editor is the only place on this page that has a save.
  useKeyboardEvent(
    isSaveKey,
    (event) => {
      event.preventDefault();
      actions.save();
    },
    [actions.save],
  );
  return (
    // The bottom padding is the height of the prototype bar, which floats above the pane.
    <section aria-label="Workflow editor" className="wfb-root flex min-h-0 flex-1 flex-col pb-13">
      <DocumentTopBar />
      <div className="flex min-h-0 flex-1 border-b">
        <DocumentText />
        <DocumentInspector />
      </div>
    </section>
  );
}

export function VariantB() {
  return (
    <DocumentEditorProvider>
      <DocumentEditor />
    </DocumentEditorProvider>
  );
}
