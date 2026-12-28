import { isTrackerItem, keyOf, type RunRecord, WorkflowActionOrigin } from "@cogwork/contracts";
import type { AnyTool } from "@tanstack/ai";
import * as Effect from "effect/Effect";
import * as FiberSet from "effect/FiberSet";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Semaphore from "effect/Semaphore";

import { Coordination } from "./coordination";
import { BranchLease } from "./git/branch-lease";
import { WorktreeManager } from "./git/worktree";
import * as IssueSearchTool from "./issue-search-tool";
import { IssueTracker } from "./issue-tracker/issue-tracker";
import type { RegisteredWorkspace } from "./projector";
import * as PublishPullRequestTool from "./publish-pull-request-tool";
import * as PullRequestPublication from "./pull-request-publication";
import * as PullRequestTool from "./pull-request-tool";
import { RequestCaller } from "./request-budget";
import * as RestackPullRequestTool from "./restack-pull-request-tool";
import { type PullRequestContext, SourceControlProvider } from "./source-control";
import * as StackStateTool from "./stack-state-tool";
import { runWorkItemOf, type TriggerAdmission } from "./triggers/trigger-observation-admission";
import * as VerifyPublicationTool from "./verify-publication-tool";
import type { EngineToolName } from "./workflow-action-entry";
import { WorkflowArtifactStore } from "./workflow-artifact-store";
import * as WorktreeSetupTool from "./worktree-setup-tool";

const publicationToolNames = [
  "publish-pull-request",
  "restack-pull-request",
  "verify-publication",
] as const satisfies ReadonlyArray<EngineToolName>;

export interface RunWorktree {
  readonly workspace: RegisteredWorkspace;
  readonly path: string;
}

export interface RunAndAdmission {
  readonly run: RunRecord;
  readonly admission: TriggerAdmission;
}

const toolOrigin = ({ run, admission }: RunAndAdmission, tool: EngineToolName) => {
  const item = keyOf(admission.event.key);
  return WorkflowActionOrigin.make({
    item,
    workflow: admission.subscription.workflow,
    attempt: run.id,
    writeKey: `${item}:${run.operation}:${run.id}:${tool}`,
    lineage: admission.lineage,
  });
};

export const make = Effect.gen(function* () {
  const issueTracker = yield* IssueTracker;
  const sourceControl = Option.getOrNull(yield* Effect.serviceOption(SourceControlProvider));
  const worktrees = Option.getOrNull(yield* Effect.serviceOption(WorktreeManager));
  const artifacts = yield* WorkflowArtifactStore;
  const coordination = yield* Coordination;
  const branchLease = yield* BranchLease;

  const worktreeSetupTools = Effect.fn("WorkflowRun.worktreeSetupTools")(function* (
    runWorktree: RunWorktree | null,
  ) {
    const canRunSetup = worktrees !== null && runWorktree !== null;
    if (!canRunSetup) return [];
    const runPromise = yield* FiberSet.makeRuntimePromise();
    const oneSetupAtATime = yield* Semaphore.make(1);
    const setup = oneSetupAtATime.withPermit(worktrees.setup(runWorktree.workspace, runWorktree.path));
    return [WorktreeSetupTool.make(setup, runPromise)];
  });

  const stackToolsContext = (runWorktree: RunWorktree | null, { run, admission }: RunAndAdmission) => {
    const branch = run.branch;
    const item = admission.event.key;
    const ready =
      sourceControl !== null &&
      worktrees !== null &&
      runWorktree !== null &&
      branch !== null &&
      isTrackerItem(item);
    if (!ready) return Option.none();
    const request = { workspace: runWorktree.workspace, item, branch };
    const provide = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
      effect.pipe(
        Effect.provideService(SourceControlProvider, sourceControl),
        Effect.provideService(WorktreeManager, worktrees),
        Effect.provideService(WorkflowArtifactStore, artifacts),
        Effect.provideService(Coordination, coordination),
        Effect.provideService(IssueTracker, issueTracker),
        Effect.provideService(BranchLease, branchLease),
        Effect.provideService(RequestCaller, "run-critical"),
      );
    return Option.some({ request, provide });
  };

  const publicationTools = Effect.fn("WorkflowRun.publicationTools")(function* (
    runWorktree: RunWorktree | null,
    runAndAdmission: RunAndAdmission,
    toolNeeds: ReadonlySet<EngineToolName>,
  ) {
    const ready = stackToolsContext(runWorktree, runAndAdmission);
    const needed = publicationToolNames.some((name) => toolNeeds.has(name));
    if (Option.isNone(ready) || !needed) return [];
    const context = ready.value;
    const runPromise = yield* FiberSet.makeRuntimePromise();
    const oneWriteAtATime = yield* Semaphore.make(1);
    const write = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
      context.provide(oneWriteAtATime.withPermit(effect));
    const request = { ...context.request, origin: toolOrigin(runAndAdmission, "publish-pull-request") };
    const restackRequest = {
      workspace: request.workspace,
      holder: { run: runAndAdmission.run.id, workItem: runWorkItemOf(runAndAdmission.admission) },
      origin: toolOrigin(runAndAdmission, "restack-pull-request"),
    };
    const tools = [
      [
        "publish-pull-request",
        () =>
          PublishPullRequestTool.make(
            (input) => write(PullRequestPublication.publish(request, input)),
            runPromise,
          ),
      ],
      [
        "restack-pull-request",
        () =>
          RestackPullRequestTool.make(
            (input) => write(RestackPullRequestTool.restack(restackRequest, input)),
            runPromise,
          ),
      ],
      [
        "verify-publication",
        () =>
          VerifyPublicationTool.make(
            context.provide(VerifyPublicationTool.verifyPublication(request)),
            runPromise,
          ),
      ],
    ] satisfies ReadonlyArray<readonly [EngineToolName, () => AnyTool]>;
    return tools.flatMap(([name, make]) => (toolNeeds.has(name) ? [make()] : []));
  });

  const stackStateTools = Effect.fn("WorkflowRun.stackStateTools")(function* (
    runWorktree: RunWorktree | null,
    runAndAdmission: RunAndAdmission,
  ) {
    const ready = stackToolsContext(runWorktree, runAndAdmission);
    if (Option.isNone(ready)) return [];
    const { request, provide } = ready.value;
    const runPromise = yield* FiberSet.makeRuntimePromise();
    return [StackStateTool.make(provide(StackStateTool.read(request)), runPromise)];
  });

  return Effect.fn("WorkflowRun.engineTools")(function* (
    toolNeeds: ReadonlySet<EngineToolName>,
    toolWorkspaces: ReadonlyArray<RegisteredWorkspace>,
    runWorktree: RunWorktree | null,
    runAndAdmission: RunAndAdmission,
  ) {
    const pullRequestSnapshots = yield* Ref.make<
      ReadonlyArray<{ readonly workspace: string; readonly pullRequest: PullRequestContext }>
    >([]);
    const tools = [
      ...(toolNeeds.has("issue-search") ? [IssueSearchTool.make(issueTracker, toolWorkspaces)] : []),
      ...(toolNeeds.has("pull-request") && sourceControl
        ? [
            PullRequestTool.make(sourceControl, toolWorkspaces, (selected, pullRequest) =>
              Ref.update(pullRequestSnapshots, (snapshots) => [
                ...snapshots,
                { workspace: selected.config.id, pullRequest },
              ]),
            ),
          ]
        : []),
      ...(toolNeeds.has("worktree-setup") ? yield* worktreeSetupTools(runWorktree) : []),
      ...(yield* publicationTools(runWorktree, runAndAdmission, toolNeeds)),
      ...(toolNeeds.has("stack-state") ? yield* stackStateTools(runWorktree, runAndAdmission) : []),
    ];
    return { tools, reviewedPullRequests: Ref.get(pullRequestSnapshots) };
  });
});
