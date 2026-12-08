import { Cause, WorkflowCatalogKey } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import type { PullRequestBelow, PullRequestStack } from "../source-control";
import type { ConditionState, TriggerSubscription } from "../trigger-source";
import type { GitHubClientService, GitHubRepoRef, RawPull } from "./client";
import { headAndBaseRevision } from "./source-control-target";

export const behindMergedKey = WorkflowCatalogKey.make("github.pull-request-behind-merged-pull-request");

export const pullRequestBelowOf = Effect.fn("GitHubPullRequestTriggerSource.pullRequestBelowOf")(function* (
  client: GitHubClientService,
  target: GitHubRepoRef,
  pull: { readonly number: number; readonly stack?: PullRequestStack | null },
) {
  if (pull.stack == null || pull.stack.position < 2) return Option.none<PullRequestBelow>();
  const pullRequests = yield* client.stackPullRequests(target, pull.stack.number);
  const pullRequest = pullRequests[pullRequests.indexOf(pull.number) - 1];
  if (pullRequest === undefined) return Option.none<PullRequestBelow>();
  const below = yield* client.getPullState(target, pullRequest);
  return Option.some<PullRequestBelow>({ pullRequest, below });
});

export const behindMergedConditions = Effect.fn("GitHubPullRequestTriggerSource.behindMergedConditions")(
  function* (
    client: GitHubClientService,
    target: GitHubRepoRef,
    selected: ReadonlyArray<TriggerSubscription>,
    pull: RawPull,
    actorLogin: string,
  ) {
    const observes =
      selected.some(({ entry }) => entry === behindMergedKey) && pull.authorLogin === actorLogin;
    if (!observes) return [];
    const found = yield* pullRequestBelowOf(client, target, pull);
    if (Option.isNone(found)) return [];
    const { below } = found.value;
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
