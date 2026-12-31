import {
  BranchName,
  type HarnessName,
  issueTrackerErrorIsPermanent,
  type MachineReadiness,
  NeedIdentity,
  ParkReason,
  type PluginContribution,
  PluginContributionLoad,
  type ResourceSystem,
  RunId,
  RunPlanContributionMember,
  sessionResumable,
  type WorkflowCatalog,
  type WorkflowDocument,
  type WorkflowOperation,
  WorkItemId,
  WorkItemRef,
  type WorkspaceId,
} from "@cogwork/contracts";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Match from "effect/Match";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";

import { ContextAssembler } from "./context-assembler";
import { ControlStore } from "./control-store";
import { Coordination } from "./coordination";
import { BranchLease, BranchLeaseBusy } from "./git/branch-lease";
import { WorktreeManager } from "./git/worktree";
import type { WorktreeError } from "./git/worktree-error";
import { ticketSlug } from "./git/worktree-naming";
import { baseBranchOf } from "./git/worktree-settings";
import { Harness } from "./harness";
import { IssueTrackerError } from "./issue-tracker/issue-tracker";
import { PluginManager } from "./plugin";
import type { RegisteredWorkspace } from "./projector";
import { resourceReferencesOf } from "./resource-references";
import { RunLedger } from "./run-ledger";
import { subagentMembers } from "./run-plan";
import { mcpServerSwitchedOn, type PluginMcpInput, pluginMcpServers } from "./run-plan-mcp";
import {
  admissionProse,
  HarnessPreflight,
  harnessOptions,
  type PushOwner,
  pushOwnerOf,
} from "./run-plan-resolution";
import { SessionStore } from "./session-store";
import { SourceControlProvider } from "./source-control";
import { type GatedMcpServer, ToolGate } from "./tool-gate";
import {
  runWorkItemOf,
  runWorkspaceOf,
  type TriggerAdmission,
} from "./triggers/trigger-observation-admission";
import { WorkflowArtifactStore } from "./workflow-artifact-store";

const fallbackBranch = WorkItemRef.match({
  Issue: ({ id }) => ticketSlug(id),
  PullRequest: () => "pull-request",
  GranolaNote: () => "workflow",
  SlackMessage: () => "workflow",
  SlackConversation: () => "workflow",
  ScheduleInstant: () => "workflow",
  FanOutChild: () => "workflow",
});

const runItemId = WorkItemRef.match({
  Issue: ({ id }) => id,
  PullRequest: ({ number }) => WorkItemId.make(`#${number}`),
  GranolaNote: () => WorkItemId.make("#workflow"),
  SlackMessage: () => WorkItemId.make("#workflow"),
  SlackConversation: () => WorkItemId.make("#workflow"),
  ScheduleInstant: () => WorkItemId.make("#workflow"),
  FanOutChild: () => WorkItemId.make("#workflow"),
});

const worktreeBlocked = ({ reason, branch, path, operation, unmergedPaths }: WorktreeError): ParkReason =>
  ParkReason.cases.WorktreeBlocked.make(
    { reason, branch, path, operation, unmergedPaths },
    { disableChecks: true },
  );

const readsSystem = ({ load }: PluginContribution, system: ResourceSystem) =>
  PluginContributionLoad.guards.Loaded(load) && load.mcpServer?.reads.includes(system) === true;

interface McpRequirement {
  readonly candidates: ReadonlyArray<string>;
  readonly unadmitted: HarnessPreflight;
}

const linkedSystems = (admission: TriggerAdmission) => [
  ...new Set(resourceReferencesOf(admissionProse(admission)).map(({ system }) => system)),
];

const readRequirements = (
  switchedOn: ReadonlyArray<PluginContribution>,
  system: ResourceSystem,
): ReadonlyArray<McpRequirement> => {
  const readers = switchedOn.flatMap((contribution) =>
    readsSystem(contribution, system) ? [contribution.id] : [],
  );
  return readers.length === 0
    ? []
    : [
        {
          candidates: readers,
          unadmitted: HarnessPreflight.ResourceUnread({
            system,
            readers: readers.map((reader) => NeedIdentity.make(reader)),
          }),
        },
      ];
};

const mcpRequirements = (
  requires: ReadonlyArray<NeedIdentity>,
  systems: ReadonlyArray<ResourceSystem>,
  sources: PluginMcpInput,
): ReadonlyArray<McpRequirement> => {
  const switchedOn = sources.contributions.filter(
    (contribution) => contribution.kind === "mcp-server" && mcpServerSwitchedOn({ ...sources, contribution }),
  );
  const required = switchedOn
    .filter(({ id }) => requires.includes(NeedIdentity.make(id)))
    .map(({ id }) => ({
      candidates: [id],
      unadmitted: HarnessPreflight.NeedMissing({ need: NeedIdentity.make(id) }),
    }));
  const read = systems.flatMap((system) => readRequirements(switchedOn, system));
  return [...required, ...read];
};

const exhaustedUnlessRetryable = (error: { readonly retryable: boolean; readonly message: string }) =>
  error.retryable
    ? null
    : ParkReason.cases.Exhausted.make({ reason: error.message }, { disableChecks: true });

export class CheckoutRefused extends Data.TaggedError("CheckoutRefused")<{
  readonly message: string;
  readonly park: ParkReason | null;
}> {}

export const selectedWorkspaceIds = (
  document: WorkflowDocument,
  workspaces: ReadonlyArray<RegisteredWorkspace>,
) => {
  const registered = workspaces.map(({ config }) => config.id);
  return Predicate.isTagged(document.workspaces, "Listed")
    ? document.workspaces.workspaces.filter((workspace) => registered.includes(workspace))
    : registered;
};

export interface RunPreparationInput {
  readonly admission: TriggerAdmission;
  readonly workspace: RegisteredWorkspace | null;
  readonly branch: BranchName | null;
  readonly operation: WorkflowOperation;
  readonly harness: HarnessName;
  readonly catalog: WorkflowCatalog;
  readonly run: { readonly id: RunId; readonly workspace: WorkspaceId; readonly startedAtMillis: number };
  readonly pendingPlanAttempt: RunId | null;
  readonly resend: { readonly run: RunId; readonly request: string } | null;
}

export const make = Effect.gen(function* () {
  const harness = yield* Harness;
  const sessions = yield* SessionStore;
  const ledger = yield* RunLedger;
  const coordination = yield* Coordination;
  const contextAssembler = yield* ContextAssembler;
  const artifacts = yield* WorkflowArtifactStore;
  const fs = yield* FileSystem.FileSystem;
  const sourceControl = Option.getOrNull(yield* Effect.serviceOption(SourceControlProvider));
  const worktrees = Option.getOrNull(yield* Effect.serviceOption(WorktreeManager));
  const plugins = yield* PluginManager;
  const store = yield* ControlStore;
  const toolGate = yield* ToolGate;
  const branchLeases = yield* BranchLease;

  const admittedSkills = Effect.fn("RunPreparation.admittedSkills")(function* (
    workspace: RegisteredWorkspace | null,
    required: ReadonlyArray<string>,
  ) {
    if (workspace === null) return [];
    const fromPlugins = yield* plugins.contributions(workspace.config.id).pipe(
      Effect.map((contributions) =>
        contributions.filter(({ load }) => PluginContributionLoad.guards.Loaded(load)),
      ),
      Effect.orElseSucceed(() => []),
    );
    const available = [...workspace.contributions, ...fromPlugins].filter(({ kind }) => kind === "skill");
    const contributions = [
      ...available.filter(({ id }) => required.includes(id)),
      ...available.filter(({ id }) => !required.includes(id)),
    ];
    return contributions.flatMap(({ id, localName, file }, index) =>
      contributions.findIndex((skill) => skill.localName === localName) === index
        ? [RunPlanContributionMember.make({ identity: id, name: localName, source: file })]
        : [],
    );
  });

  const mcpSources = Effect.fn("RunPreparation.mcpSources")(function* (workspace: WorkspaceId) {
    const contributions = yield* plugins.contributions(workspace).pipe(Effect.orElseSucceed(() => []));
    const settings =
      store.health === "available"
        ? yield* store.picture.pipe(
            Effect.map(({ contributionSettings }) => contributionSettings),
            Effect.orElseSucceed(() => []),
          )
        : [];
    return { contributions, settings, workspace, gateEndpoint: toolGate.endpoint };
  });

  const probe = (server: GatedMcpServer) =>
    toolGate.verify(server).pipe(
      Effect.match({
        onSuccess: () => undefined,
        onFailure: ({ message }) =>
          HarnessPreflight.McpServerUnready({ need: NeedIdentity.make(server.identity), reason: message }),
      }),
    );

  const unmet = Effect.fn("RunPreparation.unmet")(function* (
    { candidates, unadmitted }: McpRequirement,
    gated: ReadonlyArray<GatedMcpServer>,
  ) {
    const servers = gated.filter(({ identity }) => candidates.includes(identity));
    if (servers.length === 0) return unadmitted;
    const unready = yield* Effect.forEach(servers, probe, { concurrency: "unbounded" });
    return unready.every(Predicate.isNotUndefined) ? unready[0] : undefined;
  });

  const unreadyMcpServer = Effect.fn("RunPreparation.unreadyMcpServer")(function* (
    operation: WorkflowOperation,
    admission: TriggerAdmission,
  ) {
    const sources = yield* mcpSources(runWorkspaceOf(admission));
    const { gated } = pluginMcpServers(sources);
    const requirements = mcpRequirements(operation.requires, linkedSystems(admission), sources);
    const results = yield* Effect.forEach(requirements, (requirement) => unmet(requirement, gated), {
      concurrency: "unbounded",
    });
    return results.find(Predicate.isNotUndefined);
  });

  const preflight = Effect.fn("RunPreparation.preflight")(function* (
    operation: WorkflowOperation,
    machine: Pick<MachineReadiness, "defaultHarness" | "readyNeeds">,
    admission: TriggerAdmission,
  ) {
    const name = operation.model.harness ?? machine.defaultHarness;
    if (name === null) return HarnessPreflight.Unselected();
    const need = operation.requires.find((required) => !machine.readyNeeds.includes(required));
    if (need !== undefined) return HarnessPreflight.NeedMissing({ need });
    const unready = yield* unreadyMcpServer(operation, admission);
    if (unready !== undefined) return unready;
    return yield* harness
      .preflight(name, operation.permissionProfile, operation.model.model, harnessOptions(operation))
      .pipe(
        Effect.match({
          onFailure: ({ message }) => HarnessPreflight.Failed({ name, message }),
          onSuccess: () =>
            HarnessPreflight.Passed({
              name,
              projectedMembers: harness.projectedMembers(name),
              middleware: harness.planMiddleware(name),
              sessionKind: harness.sessionKind(name),
            }),
        }),
      );
  });

  const ensureCheckout = Effect.fn("RunPreparation.ensureCheckout")(function* (
    admission: TriggerAdmission,
    workspace: RegisteredWorkspace | null,
    branch: BranchName | null,
    resume: boolean,
    startPoint: BranchName | undefined,
    pushOwner: PushOwner,
  ) {
    if (workspace === null) {
      const path = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-workflow-" });
      return { path, branch: null, shared: false, operationInProgress: null } as const;
    }
    if (branch === null) {
      return {
        path: workspace.config.checkoutPath,
        branch: null,
        shared: false,
        operationInProgress: null,
      } as const;
    }
    const item = { id: runItemId(admission.event.key), title: "" };
    if (worktrees === null) {
      return yield* new IssueTrackerError({
        reason: "unavailable",
        retryable: false,
        message: "Worktree manager is not configured",
      });
    }
    const checkout = yield* worktrees.ensure(workspace, item, {
      branch,
      startPoint,
      pushOwner,
      resume,
    });
    return {
      path: checkout.path,
      branch,
      shared: checkout.shared,
      operationInProgress: checkout.operationInProgress,
    } as const;
  });

  const checkoutPark = (error: Effect.Error<ReturnType<typeof ensureCheckout>>) =>
    Match.valueTags(error, {
      WorktreeError: (failure) => (failure.retryable ? null : worktreeBlocked(failure)),
      IssueTrackerError: (failure) =>
        exhaustedUnlessRetryable({
          retryable: !issueTrackerErrorIsPermanent(failure),
          message: failure.message,
        }),
      GitError: exhaustedUnlessRetryable,
      WorktreeFsError: exhaustedUnlessRetryable,
      PlatformError: () => null,
    });

  const refusedCheckout = (error: Effect.Error<ReturnType<typeof ensureCheckout>>) =>
    new CheckoutRefused({ message: error.message, park: checkoutPark(error) });

  const leaseBranch = Effect.fn("RunPreparation.leaseBranch")(function* (
    admission: TriggerAdmission,
    workspace: RegisteredWorkspace,
    run: RunId,
  ) {
    const pullRequest =
      sourceControl === null
        ? null
        : yield* sourceControl
            .resolvePullRequest(workspace, admission.event.key)
            .pipe(Effect.mapError(refusedCheckout));
    const branch = BranchName.make(pullRequest?.headBranch ?? fallbackBranch(admission.event.key));
    yield* branchLeases.take(
      { workspace: workspace.config.id, branch },
      { run, workItem: runWorkItemOf(admission) },
    );
    return branch;
  });

  const leaseWorktreeBranch = Effect.fn("RunPreparation.leaseWorktreeBranch")(
    function* (
      admission: TriggerAdmission,
      workspace: RegisteredWorkspace | null,
      permissionProfile: WorkflowOperation["permissionProfile"],
      run: RunId,
    ) {
      const runsInCheckout = workspace === null || permissionProfile === "read-only";
      return runsInCheckout ? null : yield* leaseBranch(admission, workspace, run);
    },
    Effect.catchTags({
      CheckoutRefused: Effect.succeed<CheckoutRefused>,
      BranchLeaseBusy: Effect.succeed<BranchLeaseBusy>,
    }),
  );

  const resendResumption = Effect.fn("RunPreparation.resendResumption")(function* (
    resend: NonNullable<RunPreparationInput["resend"]>,
    selectedHarness: HarnessName,
  ) {
    const sessionId = (yield* ledger.getRun(resend.run))?.session ?? null;
    const session = sessionId === null ? null : yield* ledger.getSession(sessionId);
    const resumable = session?.harness === selectedHarness && sessionResumable(session);
    return resumable ? { session: session.id, request: resend.request } : null;
  });

  const prepare = Effect.fn("RunPreparation.prepare")(function* (input: RunPreparationInput) {
    const { admission, workspace, operation, run } = input;
    const view = yield* coordination.read(admission.event.key);
    const handback =
      view.handback !== null && view.handback.atMillis > admission.event.atMillis ? view.handback : null;
    const handedBackAttempt =
      handback === null || admission.lineage.parent === null ? null : RunId.make(admission.lineage.parent);
    const resumedAttempt = input.pendingPlanAttempt ?? handedBackAttempt;
    const resumedRun = resumedAttempt === null ? null : yield* ledger.getRun(resumedAttempt);
    const resent =
      resumedAttempt === null && input.resend !== null
        ? yield* resendResumption(input.resend, input.harness)
        : null;
    const resumedSession = resumedRun?.session ?? resent?.session ?? null;
    const push = {
      owner: pushOwnerOf(operation, input.catalog, harness.capabilities(input.harness)),
      workspaceBaseBranch: baseBranchOf(workspace?.config.worktrees),
    };
    const checkout = yield* ensureCheckout(
      admission,
      workspace,
      input.branch,
      resumedSession !== null,
      view.stackedOn?.headBranch,
      push.owner,
    ).pipe(Effect.mapError(refusedCheckout));
    const session =
      resumedSession ??
      (yield* sessions.mint(
        { workspace: run.workspace, harness: input.harness, createdAtMillis: run.startedAtMillis },
        harness.sessionKind,
      ));
    const instructions = yield* contextAssembler.assemble({
      runId: run.id,
      workspace: run.workspace,
      cwd: checkout.path,
      projectRoot: checkout.path,
      operatingInstructions: operation,
      contributions: [],
    });
    yield* Effect.addFinalizer(() => contextAssembler.cleanup(run.id).pipe(Effect.ignore));
    return {
      checkout,
      push,
      session,
      handback,
      resendRequest: resent?.request ?? null,
      instructions,
      lineageArtifacts: yield* artifacts.byLineage(admission.lineage.root),
      mcp: pluginMcpServers(yield* mcpSources(run.workspace)),
      subagents: yield* subagentMembers(workspace?.contributions ?? [], operation.requires),
    };
  });

  return { preflight, admittedSkills, leaseWorktreeBranch, prepare } as const;
});
