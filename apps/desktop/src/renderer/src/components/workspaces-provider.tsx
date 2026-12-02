import type {
  ConnectionOverview,
  ControlStore,
  DaemonLimitUpdate,
  WorkspaceId,
  WorkspaceState,
  WorkspaceUpdate,
} from "@cogwork/contracts";
import { useAtom } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";
import { createContext, type ReactNode, use, useId } from "react";

import { deregisterWorkspaceAtom, rebindWorkspaceAtom, updateWorkspaceAtom } from "../daemon/atoms";
import { BoardResult, useBoard } from "../features/activity-session";
import { daemonFailureMessage } from "../features/daemon-failure";
import { useDaemonLimit } from "../features/use-daemon-limit";

type WorkspacesStatus = "loading" | "offline" | "ready";

interface WorkspacesStateValue {
  readonly status: WorkspacesStatus;
  readonly workspaces: readonly WorkspaceState[];
  readonly controlStore: ControlStore | null;
  readonly connectionOverview: ConnectionOverview | null;
}

interface WorkspacesActions {
  readonly update: (workspace: WorkspaceId, update: WorkspaceUpdate) => void;
  readonly rebind: (workspace: WorkspaceId, checkoutPath: string) => void;
  readonly deregister: (workspace: WorkspaceId) => void;
  readonly setLimit: (update: DaemonLimitUpdate) => void;
}

interface WorkspacesMeta {
  readonly rebindPending: boolean;
  readonly rebindError: string | null;
  readonly rebindOutcome: WorkspaceState | null;
  readonly rebindTarget: WorkspaceId | null;
  readonly updatePending: boolean;
  readonly updateError: string | null;
  readonly updateTarget: WorkspaceId | null;
  readonly deregisterPending: boolean;
  readonly deregisterError: string | null;
  readonly deregisterTarget: WorkspaceId | null;
  readonly limitPending: boolean;
  readonly limitError: string | null;
}

export interface WorkspacesValue {
  readonly state: WorkspacesStateValue;
  readonly actions: WorkspacesActions;
  readonly meta: WorkspacesMeta;
}

const WorkspacesContext = createContext<WorkspacesValue | null>(null);

const resultError = <A, E>(result: AsyncResult.AsyncResult<A, E>) =>
  AsyncResult.isFailure(result) ? daemonFailureMessage(result.cause) : null;

const resultValue = <A, E>(result: AsyncResult.AsyncResult<A, E>) =>
  AsyncResult.isSuccess(result) ? (result.value ?? null) : null;

export function useWorkspaces() {
  const value = use(WorkspacesContext);
  if (!value) throw new Error("Workspaces readers must render inside a Workspaces provider");
  return value;
}

export function WorkspacesProvider({ value, children }: { value: WorkspacesValue; children: ReactNode }) {
  return <WorkspacesContext value={value}>{children}</WorkspacesContext>;
}

const rebindTargetAtom = Atom.family((_instance: string) => Atom.make<WorkspaceId | null>(null));
const updateTargetAtom = Atom.family((_instance: string) => Atom.make<WorkspaceId | null>(null));
const deregisterTargetAtom = Atom.family((_instance: string) => Atom.make<WorkspaceId | null>(null));

export function LiveWorkspacesProvider({ children }: { children: ReactNode }) {
  const board = useBoard();
  const [rebindResult, runRebind] = useAtom(rebindWorkspaceAtom);
  const [updateResult, runUpdate] = useAtom(updateWorkspaceAtom);
  const [deregisterResult, runDeregister] = useAtom(deregisterWorkspaceAtom);
  const instance = useId();
  const [rebindTarget, setRebindTarget] = useAtom(rebindTargetAtom(instance));
  const [updateTarget, setUpdateTarget] = useAtom(updateTargetAtom(instance));
  const [deregisterTarget, setDeregisterTarget] = useAtom(deregisterTargetAtom(instance));
  const status = BoardResult.$match(board, {
    Initial: (): WorkspacesStatus => "loading",
    Failure: (): WorkspacesStatus => "offline",
    Success: (): WorkspacesStatus => "ready",
  });
  const picture = BoardResult.$is("Success")(board) ? board.board : null;
  const limits = useDaemonLimit(picture?.controlStore ?? null);
  const workspaces = picture ? [...picture.workspaces.values()] : [];

  const actions: WorkspacesActions = {
    update: (workspace, update) => {
      setUpdateTarget(workspace);
      runUpdate({ payload: { workspace, update } });
    },
    rebind: (workspace, checkoutPath) => {
      setRebindTarget(workspace);
      runRebind({ payload: { workspace, checkoutPath } });
    },
    deregister: (workspace) => {
      setDeregisterTarget(workspace);
      runDeregister({ payload: { workspace } });
    },
    setLimit: limits.setLimit,
  };

  return (
    <WorkspacesProvider
      value={{
        state: {
          status,
          workspaces,
          controlStore: limits.controlStore,
          connectionOverview: picture?.connections ?? null,
        },
        actions,
        meta: {
          rebindPending: rebindResult.waiting,
          rebindError: resultError(rebindResult),
          rebindOutcome: resultValue(rebindResult),
          rebindTarget,
          updatePending: updateResult.waiting,
          updateError: resultError(updateResult),
          updateTarget,
          deregisterPending: deregisterResult.waiting,
          deregisterError: resultError(deregisterResult),
          deregisterTarget,
          limitPending: limits.result.waiting,
          limitError: resultError(limits.result),
        },
      }}
    >
      {children}
    </WorkspacesProvider>
  );
}
