import { createContext } from "react";

import type { WorkflowClient, WorkflowSessionState } from "./workflow-session";

export interface WorkflowSessionValue {
  readonly state: WorkflowSessionState;
  readonly actions: WorkflowClient;
  readonly meta: { readonly unreadable: ReadonlyArray<{ readonly id: string; readonly message: string }> };
}

export const WorkflowSessionContext = createContext<WorkflowSessionValue | null>(null);
