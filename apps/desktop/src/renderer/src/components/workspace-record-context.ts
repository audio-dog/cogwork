import type { Connection, WorkspaceId } from "@cogwork/contracts";
import { createContext } from "react";

import type { WorkspaceRecordDraft } from "../features/workspace-record";

export type PatchDraft = (next: Partial<WorkspaceRecordDraft>) => void;

export interface WorkspaceRecordValue {
  readonly state: { readonly draft: WorkspaceRecordDraft; readonly connections: readonly Connection[] };
  readonly actions: { readonly patch: PatchDraft };
  readonly meta: { readonly disabled: boolean; readonly workspace: WorkspaceId | null };
}

export const WorkspaceRecordContext = createContext<WorkspaceRecordValue | null>(null);
