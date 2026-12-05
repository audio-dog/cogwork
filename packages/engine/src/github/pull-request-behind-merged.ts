import { Cause, WorkflowCatalogKey, type WorkspaceId } from "@cogwork/contracts";
import * as Effect from "effect/Effect";

import type { StackedOnRead } from "../source-control";
import type { ConditionState, TriggerSubscription } from "../trigger-source";
import { recordForPull } from "../worktree-link-key";
import type { GitHubClientService, GitHubRepoRef, RawPull } from "./client";

export const behindMergedKey = WorkflowCatalogKey.make("github.pull-request-behind-merged-pull-request");

type StackedOnRecords = Effect.Success<ReturnType<StackedOnRead>>;

export const stackedOnRecordsFor = (
  stackedOnIn: StackedOnRead,
  workspace: WorkspaceId,
  selected: ReadonlyArray<TriggerSubscription>,
) => (selected.some(({ entry }) => entry === behindMergedKey) ? stackedOnIn(workspace) : Effect.succeed([]));

export const behindMergedConditions = Effect.fn("GitHubPullRequestTriggerSource.behindMergedConditions")(
  function* (client: GitHubClientService, target: GitHubRepoRef, records: StackedOnRecords, pull: RawPull) {
    const stackedOn = recordForPull(records, pull)?.stackedOn;
    if (stackedOn === undefined) return [];
    const below = yield* client.getPullState(target, stackedOn.pullRequest);
    if (below.state !== "merged") return [];
    if (yield* client.containsCommit(target, pull.headSha, below.mergeCommit)) return [];
    const condition: ConditionState["conditions"][number] = {
      entry: behindMergedKey,
      parameters: [],
      revision: `behind-merged:${pull.headSha}:${pull.baseSha ?? "unknown"}`,
      cause: Cause.cases.Unknown.make({}),
      atMillis: below.mergedAtMillis,
    };
    return [condition];
  },
);
