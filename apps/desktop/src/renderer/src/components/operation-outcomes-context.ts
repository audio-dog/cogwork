import type { WorkflowAction, WorkflowOperation } from "@cogwork/contracts";
import { createContext } from "react";

import type { Answers } from "../features/workflow-edits";
import type { OperationOutcomesValue } from "./operation-outcomes-provider";
import type { CatalogChoice } from "./workflow-catalog-menu";

export interface OperationOutcomesContextValue extends OperationOutcomesValue {
  readonly state: OperationOutcomesValue["state"] & { readonly justPicked: string | null };
  readonly actions: {
    readonly pick: (when: Answers, choice: CatalogChoice) => void;
  };
}

export const OperationOutcomesContext = createContext<OperationOutcomesContextValue | null>(null);

export interface OutcomeContextValue {
  readonly state: {
    readonly when: Answers;
    readonly actions: ReadonlyArray<WorkflowAction>;
    readonly handOff: WorkflowOperation["id"] | null;
  };
  readonly actions: { readonly pick: (choice: CatalogChoice) => void };
}

export const OutcomeContext = createContext<OutcomeContextValue | null>(null);
