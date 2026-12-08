import { createContext } from "react";

import type { AttentionActions, AttentionMeta, AttentionState, ParkDraft } from "./attention-board-provider";

export interface AttentionContextValue {
  state: AttentionState;
  actions: AttentionActions;
  meta: AttentionMeta;
}

export const AttentionContext = createContext<AttentionContextValue | null>(null);

export interface DraftsContextValue {
  state: { drafts: Readonly<Record<string, ParkDraft>> };
  actions: {
    update: (id: string, change: Partial<ParkDraft>) => void;
    discard: (id: string) => void;
  };
  meta: Record<string, never>;
}

export const DraftsContext = createContext<DraftsContextValue | null>(null);
