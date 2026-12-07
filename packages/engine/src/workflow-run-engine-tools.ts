import { isTrackerItem, keyOf, type RunRecord, WorkflowActionOrigin } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as FiberSet from "effect/FiberSet";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Semaphore from "effect/Semaphore";

import { Coordination } from "./coordination";
import * as IssueSearchTool from "./issue-search-tool";
import { IssueTracker } from "./issue-tracker";
import type { RegisteredWorkspace } from "./projector";
import * as PublishPullRequestTool from "./publish-pull-request-tool";
import * as PullRequestPublication from "./pull-request-publication";
import * as PullRequestTool from "./pull-request-tool";
import { RequestCaller } from "./request-budget";
import { type PullRequestContext, SourceControlProvider } from "./source-control";
import * as StackStateTool from "./stack-state-tool";
import type { TriggerAdmission } from "./trigger-observation-admission";
import type { EngineToolName } from "./workflow-action-entry";
import { WorkflowArtifactStore } from "./workflow-artifact-store";
import { WorktreeManager } from "./worktree";
import * as WorktreeSetupTool from "./worktree-setup-tool";

export interface RunWorktree {
  readonly workspace: RegisteredWorkspace;
  readonly path: string;
}

export interface RunAndAdmission {
  readonly run: RunRecord;
  readonly admission: TriggerAdmission;
}

const publicationOrigin = ({ run, admission }: RunAndAdmission) => {
  const item = keyOf(admission.event.key);
  return WorkflowActionOrigin.make({
    item,
    workflow: admission.subscription.workflow,
    attempt: run.id,
    writeKey: `${item}:${run.operation}:${run.id}:publish-pull-request`,
    lineage: admission.lineage,
  });
};

export const make = Effect.gen(function* () {
  const issueTracker = yield* IssueTracker;
  const sourceControl = Option.getOrNull(yield* Effect.serviceOption(SourceControlProvider));
  const worktrees = Option.getOrNull(yield* Effect.serviceOption(WorktreeManager));
  const artifacts = yield* WorkflowArtifactStore;
  const coordination = yield* Coordination;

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
        Effect.provideService(RequestCaller, "run-critical"),
      );
    return Option.some({ request, provide });
  };

  const publicationTools = Effect.fn("WorkflowRun.publicationTools")(function* (
    runWorktree: RunWorktree | null,
    runAndAdmission: RunAndAdmission,
  ) {
    const ready = stackToolsContext(runWorktree, runAndAdmission);
    if (Option.isNone(ready)) return [];
    const context = ready.value;
    const runPromise = yield* FiberSet.makeRuntimePromise();
    const oneCallAtATime = yield* Semaphore.make(1);
    const request = { ...context.request, origin: publicationOrigin(runAndAdmission) };
    const publish = (input: typeof PullRequestPublication.PublicationInput.Encoded) =>
      context.provide(oneCallAtATime.withPermit(PullRequestPublication.publish(request, input)));
    return [PublishPullRequestTool.make(publish, runPromise)];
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
      ...(toolNeeds.has("publish-pull-request") ? yield* publicationTools(runWorktree, runAndAdmission) : []),
      ...(toolNeeds.has("stack-state") ? yield* stackStateTools(runWorktree, runAndAdmission) : []),
    ];
    return { tools, reviewedPullRequests: Ref.get(pullRequestSnapshots) };
  });
});
