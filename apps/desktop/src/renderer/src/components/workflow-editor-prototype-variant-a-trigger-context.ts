// PROTOTYPE — throwaway. The context of one Trigger row of variant A of the Workflow editor
// (wayfinder ticket #1536): the Trigger, and the writes below its path. Delete this file with the
// other workflow-editor-prototype files.

import { createContext, use } from "react";

import type { FrontMatterPath, FrontMatterValue } from "./workflow-editor-prototype-document";
import type { TriggerView } from "./workflow-editor-prototype-document-read";

export interface TriggerRowContextValue {
  readonly state: {
    readonly index: number;
    readonly trigger: TriggerView;
  };
  readonly actions: {
    /** Writes one key of the Trigger: a parameter, `filters`, `where` or `started-by`. */
    readonly set: (name: string, value: FrontMatterValue) => void;
    readonly remove: (name: string) => void;
    /** Writes below a key of the Trigger, for one field of the match. */
    readonly setIn: (path: FrontMatterPath, value: FrontMatterValue) => void;
    readonly removeIn: (path: FrontMatterPath) => void;
    readonly removeTrigger: () => void;
  };
  readonly meta: {
    /** `["triggers", index]`. */
    readonly path: FrontMatterPath;
  };
}

export const TriggerRowContext = createContext<TriggerRowContextValue | null>(null);

export function useTriggerRow() {
  const value = use(TriggerRowContext);
  if (!value) throw new Error("useTriggerRow needs a Trigger row");
  return value;
}
