import { Cause, WorkflowCatalogKey, type WorkspaceId } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import type { StackedOnRead, StackedOnRecord } from "../source-control";
import type { ConditionState, TriggerSubscription } from "../trigger-source";
import { recordForPull } from "../worktree-link-key";
import type { GitHubClientService, GitHubRepoRef, RawPull } from "./client";
import type { StackedOnPull } from "./pull-request-prose";
import { headAndBaseRevision } from "./source-control-target";

export const behindMergedKey = WorkflowCatalogKey.make("github.pull-request-behind-merged-pull-request");

export const stackedOnRecordsFor = (
  stackedOnIn: StackedOnRead,
  workspace: WorkspaceId,
  selected: ReadonlyArray<TriggerSubscription>,
) => (selected.some(({ entry }) => entry === behindMergedKey) ? stackedOnIn(workspace) : Effect.succeed([]));

export const behindMergedConditions = Effect.fn("GitHubPullRequestTriggerSource.behindMergedConditions")(
  function* (
    client: GitHubClientService,
    target: GitHubRepoRef,
    records: ReadonlyArray<StackedOnRecord>,
    pull: RawPull,
  ) {
    const stackedOn = recordForPull(records, pull)?.stackedOn;
    if (stackedOn === undefined) return [];
    const below = yield* client.getPullState(target, stackedOn.pullRequest);
    if (below.state !== "merged") return [];
    if (yield* client.containsCommit(target, pull.headSha, below.mergeCommit)) return [];
    return [
      {
        entry: behindMergedKey,
        parameters: [],
        revision: headAndBaseRevision("behind-merged", pull),
        cause: Cause.cases.Unknown.make({}),
        atMillis: below.mergedAtMillis,
      },
    ] satisfies ConditionState["conditions"];
  },
);

export const stackedOnPullOf = Effect.fn("GitHubPullRequestTriggerSource.stackedOnPullOf")(function* (
  client: GitHubClientService,
  target: GitHubRepoRef,
  stackedOnIn: StackedOnRead,
  workspace: WorkspaceId,
  pull: RawPull,
) {
  const stackedOn = recordForPull(yield* stackedOnIn(workspace), pull)?.stackedOn;
  if (stackedOn === undefined) return Option.none();
  const { state } = yield* client.getPullState(target, stackedOn.pullRequest);
  return Option.some<StackedOnPull>({
    pullRequest: stackedOn.pullRequest,
    headBranch: stackedOn.headBranch,
    state,
  });
});
