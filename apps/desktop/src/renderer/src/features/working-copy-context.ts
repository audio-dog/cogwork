import type { WorkflowRecord } from "@cogwork/contracts";
import { createContext } from "react";

import type { ListValues } from "../components/workflow-catalog-menu";
import type { PublishRefusal, SaveStatus, WorkingCopyInput } from "./working-copy";
import type { WorkingCopiesClient, WorkingCopyField } from "./working-copy-provider";

export const WorkingCopiesContext = createContext<WorkingCopiesClient | null>(null);

export interface WorkingCopyValue {
  readonly state: {
    readonly workflow: WorkflowRecord;
    readonly saveStatus: SaveStatus;
    readonly publishRefusal: PublishRefusal | null;
  };
  readonly actions: {
    readonly field: (
      read: (workflow: WorkflowRecord) => string,
      write: (text: string) => WorkingCopyInput,
    ) => WorkingCopyField;
    readonly edit: (input: WorkingCopyInput) => void;
    readonly publish: () => void;
    readonly switchEnabled: (enabled: boolean) => void;
  };
  readonly meta: { readonly listValues: ListValues };
}

export const WorkingCopyContext = createContext<WorkingCopyValue | null>(null);
