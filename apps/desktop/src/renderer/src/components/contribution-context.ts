import { createContext } from "react";

import type { Contribution as ContributionRecord, ScopeRef } from "../features/configuration-model";
import type { DroppedRow } from "../features/configuration-resolve";
import type { RowStatus } from "./customize-list";

interface ContributionState {
  readonly contribution: ContributionRecord;
  readonly on: boolean;
  readonly failed: boolean;
  readonly status: RowStatus;
  readonly diagnostics: readonly DroppedRow[];
  readonly spread: readonly string[];
  readonly writing: boolean;
}

interface ContributionActions {
  readonly setEnabled: (enabled: boolean) => void;
}

interface ContributionMeta {
  readonly target: ScopeRef | undefined;
}

export interface ContributionContextValue {
  readonly state: ContributionState;
  readonly actions: ContributionActions;
  readonly meta: ContributionMeta;
}

export const ContributionContext = createContext<ContributionContextValue | null>(null);
