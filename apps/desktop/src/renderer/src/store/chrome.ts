import type { WorkItemId, WorkspaceId } from "@cogwork/contracts";
import * as Atom from "effect/reactivity/Atom";

export interface ItemSelection {
  readonly workspace: WorkspaceId;
  readonly workItem: WorkItemId;
}

export const workspaceFilterAtom = Atom.keepAlive(Atom.make<WorkspaceId | null>(null));
