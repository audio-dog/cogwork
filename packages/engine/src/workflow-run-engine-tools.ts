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
import { type PullRequestContext, SourceControlProvider } from "./source-control";
import type { TriggerAdmission } from "./trigger-observation-admission";
import type { EngineToolName } from "./workflow-action-entry";
import { WorkflowArtifactStore } from "./workflow-artifact-store";
import { WorktreeManager } from "./worktree";
import type { WorktreeSettings } from "./worktree-settings";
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

const declaresSetup = (settings?: WorktreeSettings) =>
  (settings?.setup?.length ?? 0) + (settings?.linkPaths?.length ?? 0) > 0;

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
    const outcome = declaresSetup(runWorktree.workspace.config.worktrees)
      ? WorktreeSetupTool.outcomeOf(
          oneSetupAtATime.withPermit(worktrees.setup(runWorktree.workspace, runWorktree.path)),
        )
      : WorktreeSetupTool.unconfigured;
    return [WorktreeSetupTool.make(outcome, runPromise)];
  });

  const publicationTools = Effect.fn("WorkflowRun.publicationTools")(function* (
    runWorktree: RunWorktree | null,
    runAndAdmission: RunAndAdmission,
  ) {
    const branch = runAndAdmission.run.branch;
    const item = runAndAdmission.admission.event.key;
    const canPublish =
      sourceControl !== null &&
      worktrees !== null &&
      runWorktree !== null &&
      branch !== null &&
      isTrackerItem(item);
    if (!canPublish) return [];
    const runPromise = yield* FiberSet.makeRuntimePromise();
    const oneCallAtATime = yield* Semaphore.make(1);
    const request = {
      workspace: runWorktree.workspace,
      item,
      branch,
      origin: publicationOrigin(runAndAdmission),
    };
    const publish = (input: typeof PullRequestPublication.PublicationInput.Encoded) =>
      oneCallAtATime
        .withPermit(PullRequestPublication.publish(request, input))
        .pipe(
          Effect.provideService(SourceControlProvider, sourceControl),
          Effect.provideService(WorktreeManager, worktrees),
          Effect.provideService(WorkflowArtifactStore, artifacts),
          Effect.provideService(Coordination, coordination),
        );
    return [PublishPullRequestTool.make(publish, runPromise)];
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
    ];
    return { tools, reviewedPullRequests: Ref.get(pullRequestSnapshots) };
  });
});
