// PROTOTYPE — throwaway. Variant C of the Workflow editor, "Conversation": the chat agent writes,
// and the document shows what changed. The left column is a reading view of the Workflow, and the
// right column is a conversation with the chat agent about it (wayfinder ticket #1536). Delete this
// file with the other workflow-editor-prototype files.

import { Conversation } from "./workflow-editor-prototype-variant-c-conversation";
import { ReadingView } from "./workflow-editor-prototype-variant-c-page";
import { VariantCProvider } from "./workflow-editor-prototype-variant-c-provider";

export function VariantC() {
  return (
    <VariantCProvider>
      <div className="flex min-h-0 flex-1">
        <ReadingView />
        <Conversation />
      </div>
    </VariantCProvider>
  );
}
