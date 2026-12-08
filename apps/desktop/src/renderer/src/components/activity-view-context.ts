import { createContext } from "react";

import type { ActivityRow, NowState } from "../features/activity-session";
import type { FunnelFilterContextValue } from "./funnel-filter";

interface ActivityViewState {
  readonly now: NowState;
  readonly rows: readonly ActivityRow[];
  readonly query: string;
  readonly verbose: boolean;
  readonly frozen: boolean;
}

interface ActivityViewActions {
  readonly setQuery: (query: string) => void;
  readonly toggleVerbose: () => void;
  readonly toggleFrozen: () => void;
  readonly openRow: (row: ActivityRow) => void;
  readonly openRun: (run: NowState["runs"][number]) => void;
}

interface ActivityViewMeta {
  readonly filter: FunnelFilterContextValue;
}

interface ActivityViewContextValue {
  readonly state: ActivityViewState;
  readonly actions: ActivityViewActions;
  readonly meta: ActivityViewMeta;
}

export const ActivityViewContext = createContext<ActivityViewContextValue | null>(null);
