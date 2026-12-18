// PROTOTYPE — throwaway. What the model picker and the Permission chip of the composer show and
// change (wayfinder tickets #1535 and #1536). The chat composer gives them the settings of the open
// thread, and the Workflow editor gives them the settings in the Workflow document, so the two
// places have the same controls. Delete this file with the other layout-prototype files.

import { createContext, use } from "react";

import type { Effort, PermissionMode } from "../store/layout-prototype-chat";
import type { Harness } from "./layout-prototype-data";

export interface ModelSettings {
  readonly state: {
    /** The name of the model, as the picker shows it. */
    readonly model: string;
    readonly effort: Effort;
    readonly permissionMode: PermissionMode;
  };
  readonly actions: {
    readonly setModel: (model: string) => void;
    readonly setEffort: (effort: Effort) => void;
    readonly setPermissionMode: (mode: PermissionMode) => void;
  };
  readonly meta: {
    /** The Harness, when the picker does not know the model. */
    readonly harness: Harness;
  };
}

export const ModelSettingsContext = createContext<ModelSettings | null>(null);

export function useModelSettings() {
  const value = use(ModelSettingsContext);
  if (!value) throw new Error("useModelSettings needs the model settings of a thread or of a Workflow");
  return value;
}
