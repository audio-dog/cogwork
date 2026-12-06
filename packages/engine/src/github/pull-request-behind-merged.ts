import { Cause, WorkflowCatalogKey, type WorkspaceId } from "@cogwork/contracts";
import * as Effect from "effect/Effect";

import type { StackedOnRead, StackedOnRecord } from "../source-control";
import type { ConditionState, TriggerSubscription } from "../trigger-source";
import { recordForPull } from "../worktree-link-key";
import type { GitHubClientService, GitHubRepoRef, RawPull } from "./client";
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
