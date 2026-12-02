import {
  type ConnectionBindingId,
  DaemonRpcs,
  type OperationSettingBatch,
  type RunId,
  type WorkItemId,
  type WorkspaceId,
} from "@cogwork/contracts";
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as FiberSet from "effect/FiberSet";
import * as Atom from "effect/reactivity/Atom";
import * as AtomRpc from "effect/reactivity/AtomRpc";
import * as RpcClient from "effect/rpc/RpcClient";
import * as Stream from "effect/Stream";

import { electronDaemonBridge } from "./electron-bridge";
import { reportDesktopProcessHealth } from "./process-health";
import { layerProtocolIpc } from "./protocol";

export class DaemonAtomRpc extends AtomRpc.Service<DaemonAtomRpc>()("DaemonAtomRpc", {
  group: DaemonRpcs,
  protocol: layerProtocolIpc(electronDaemonBridge),
  makeEffect: Effect.gen(function* () {
    const client = yield* RpcClient.make(DaemonRpcs, { flatten: true });
    const runPromise = yield* FiberSet.makeRuntimePromise();
    const checkHarnessesOnResume = () =>
      runPromise(
        client("CheckHarnesses", undefined).pipe(
          Effect.catchCauseIf(
            (cause) => !Cause.hasInterruptsOnly(cause),
            (cause) => Effect.logError("Harness readiness wake check failed", { cause }),
          ),
        ),
      );
    const listenForSystemResume = () => ({
      [Symbol.dispose]: window.cogwork.onSystemResume(checkHarnessesOnResume),
    });
    yield* Effect.sync(listenForSystemResume).pipe(Effect.acquireDisposable);
    yield* reportDesktopProcessHealth(
      () => window.cogwork.getProcessHealth(),
      (samples) => client("ReportProcessHealth", { samples }),
    ).pipe(Effect.forkScoped);
    return client;
  }),
}) {}

export const pullChunkSize = 256;

export const boundPullChunks = <A, E, R>(stream: Stream.Stream<A, E, R>) =>
  stream.pipe(
    Stream.chunks,
    Stream.flatMap((chunk) => Stream.rechunk(Stream.fromIterable(chunk), pullChunkSize)),
  );

export const daemonEventAtom = DaemonAtomRpc.runtime.pull(
  Stream.unwrap(DaemonAtomRpc.pipe(Effect.map((client) => client("WatchEvents", undefined)))),
  { disableAccumulation: true },
);

export const runActivityAtom = Atom.family((runId: RunId) =>
  DaemonAtomRpc.runtime.pull(
    Stream.unwrap(DaemonAtomRpc.pipe(Effect.map((client) => client("WatchActivity", { id: runId })))).pipe(
      boundPullChunks,
    ),
    { disableAccumulation: true },
  ),
);

export const cancelRunAtom = DaemonAtomRpc.mutation("CancelRun");

export const handBackAtom = Atom.keepAlive(DaemonAtomRpc.mutation("HandBack"));

export const handBackTargetAtom = Atom.keepAlive(
  Atom.make<{
    readonly workspace: WorkspaceId;
    readonly workItem: WorkItemId;
  } | null>(null),
);

export const previewStartOverAtom = Atom.family((_workItem: WorkItemId) =>
  DaemonAtomRpc.mutation("PreviewStartOver"),
);

export const startOverAtom = Atom.family((_workItem: WorkItemId) => DaemonAtomRpc.mutation("StartOver"));

export const setSchedulingAtom = DaemonAtomRpc.mutation("SetScheduling");

export const setDaemonLimitAtom = DaemonAtomRpc.mutation("SetDaemonLimit");

export const setContributionSettingAtom = DaemonAtomRpc.mutation("SetContributionSetting");

export const setOperationSettingAtom = Atom.family((_workspace: WorkspaceId) =>
  DaemonAtomRpc.runtime.fn<{
    readonly payload: { readonly updates: OperationSettingBatch };
  }>()(({ payload }) => Effect.flatMap(DaemonAtomRpc, (client) => client("SetOperationSetting", payload)), {
    concurrent: true,
  }),
);

export const pluginsAtom = DaemonAtomRpc.query("GetPlugins", undefined);

export const connectionsAtom = DaemonAtomRpc.query("GetConnections", undefined);

export const harnessCatalogsAtom = Atom.keepAlive(DaemonAtomRpc.query("GetHarnessCatalogs", undefined));

export const harnessReadinessAtom = Atom.keepAlive(DaemonAtomRpc.query("GetHarnessReadiness", undefined));

export const checkHarnessesAtom = DaemonAtomRpc.mutation("CheckHarnesses");

const githubPriorityFieldsForWorkspaceAtom = Atom.family((workspace: WorkspaceId) =>
  Atom.family((connection: ConnectionBindingId) =>
    DaemonAtomRpc.query("GetGitHubPriorityFields", { workspace, connection }),
  ),
);

export const githubPriorityFieldsAtom = (workspace: WorkspaceId, connection: ConnectionBindingId) =>
  githubPriorityFieldsForWorkspaceAtom(workspace)(connection);

const issueTrackerPeopleForWorkspaceAtom = Atom.family((workspace: WorkspaceId) =>
  Atom.family((connection: ConnectionBindingId) =>
    DaemonAtomRpc.query("GetIssueTrackerPeople", { workspace, connection }),
  ),
);

export const issueTrackerPeopleAtom = (workspace: WorkspaceId, connection: ConnectionBindingId) =>
  issueTrackerPeopleForWorkspaceAtom(workspace)(connection);

const linearTeamsForWorkspaceAtom = Atom.family((workspace: WorkspaceId) =>
  Atom.family((connection: ConnectionBindingId) =>
    DaemonAtomRpc.query("GetLinearTeams", { workspace, connection }),
  ),
);

export const linearTeamsAtom = (workspace: WorkspaceId, connection: ConnectionBindingId) =>
  linearTeamsForWorkspaceAtom(workspace)(connection);

export const setHarnessEnabledAtom = DaemonAtomRpc.mutation("SetHarnessEnabled");

export const installPluginAtom = DaemonAtomRpc.mutation("InstallPlugin");

export const uninstallPluginAtom = DaemonAtomRpc.mutation("UninstallPlugin");

export const establishConnectionAtom = DaemonAtomRpc.mutation("EstablishConnection");

export const loginGranolaAtom = DaemonAtomRpc.mutation("LoginGranola");

export const loginSlackAtom = DaemonAtomRpc.mutation("LoginSlack");
export const loginNotionAtom = Atom.keepAlive(DaemonAtomRpc.mutation("LoginNotion"));
export const loginMagicPatternsAtom = DaemonAtomRpc.mutation("LoginMagicPatterns");

export const reconnectConnectionAtom = DaemonAtomRpc.mutation("ReconnectConnection");

export const removeConnectionAtom = DaemonAtomRpc.mutation("RemoveConnection");

export const registerWorkspaceAtom = DaemonAtomRpc.mutation("RegisterWorkspace");

export const updateWorkspaceAtom = DaemonAtomRpc.mutation("UpdateWorkspace");

export const deregisterWorkspaceAtom = DaemonAtomRpc.mutation("DeregisterWorkspace");

export const rebindWorkspaceAtom = DaemonAtomRpc.mutation("RebindWorkspace");

export const workflowsAtom = DaemonAtomRpc.query("ListWorkflows", undefined);

export const workflowAttentionAtom = DaemonAtomRpc.query("ListWorkflowAttention", undefined);

export const workflowNotificationsAtom = DaemonAtomRpc.query("ListWorkflowNotifications", undefined);

export const approveWorkflowPlanAtom = DaemonAtomRpc.mutation("ApproveWorkflowPlan");

export const rejectWorkflowPlanAtom = DaemonAtomRpc.mutation("RejectWorkflowPlan");

export const chooseWorkflowAnswerAtom = DaemonAtomRpc.mutation("ChooseWorkflowAnswer");

export const dismissWorkflowNotificationAtom = DaemonAtomRpc.mutation("DismissWorkflowNotification");

export const workflowCatalogAtom = Atom.keepAlive(DaemonAtomRpc.query("GetWorkflowCatalog", undefined));

export const workflowTemplatesAtom = Atom.keepAlive(DaemonAtomRpc.query("GetWorkflowTemplates", undefined));

export const createWorkflowAtom = DaemonAtomRpc.mutation("CreateWorkflow");

export const switchWorkflowAtom = DaemonAtomRpc.mutation("SwitchWorkflow");

export const deleteWorkflowAtom = DaemonAtomRpc.mutation("DeleteWorkflow");
