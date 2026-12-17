// PROTOTYPE — throwaway. The context of one Trigger row of the reading view of variant C of the
// Workflow editor: the Trigger, and what it was before the change of the chat agent (wayfinder
// ticket #1536). Delete this file with the other workflow-editor-prototype files.

import { createContext, use } from "react";

import type { TriggerView } from "./workflow-editor-prototype-document-read";
import type { PlacedTrigger } from "./workflow-editor-prototype-variant-c-changes";

export interface TriggerRowContextValue {
  readonly state: {
    /** The Trigger of the document, with its place in the list. */
    readonly placed: PlacedTrigger;
    /** The Trigger before the change of the chat agent. `null`: the sentence has no mark. */
    readonly earlier: TriggerView | null;
  };
}

export const TriggerRowContext = createContext<TriggerRowContextValue | null>(null);

export function useTriggerRow() {
  const value = use(TriggerRowContext);
  if (!value) throw new Error("useTriggerRow needs a Trigger row");
  return value.state;
}
