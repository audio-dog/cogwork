import { Cause, WorkflowCatalogKey } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import type { PullRequestBelow, PullRequestStack } from "../source-control";
import type { ConditionState, TriggerSubscription } from "../triggers/trigger-source";
import type { GitHubClientService, GitHubRepoRef, RawPull } from "./client";
import {
  hasPullRequestBelow,
  type MergedBelow,
  type MergeOfPullRequestBelow,
  stackReadsOf,
} from "./pull-request-read-plan";
import { headAndBaseRevision } from "./source-control-target";

export const behindMergedKey = WorkflowCatalogKey.make("github.pull-request-behind-merged-pull-request");

type StackRead = (stack: number) => ReturnType<GitHubClientService["stackPullRequests"]>;

interface StackedPull {
  readonly number: number;
  readonly stack?: PullRequestStack | null;
}

export interface PollStackReads {
  readonly stackPullRequests: StackRead;
  readonly openPullRequests: ReadonlySet<number>;
}

const belowInStack = Effect.fn("GitHubPullRequestTriggerSource.belowInStack")(function* (
  stackPullRequests: StackRead,
  pull: StackedPull,
) {
  if (!hasPullRequestBelow(pull.stack)) return Option.none<number>();
  const pullRequests = yield* stackPullRequests(pull.stack.number);
  return Option.fromUndefinedOr(pullRequests[pullRequests.indexOf(pull.number) - 1]);
});

export const pullRequestBelowOf = Effect.fn("GitHubPullRequestTriggerSource.pullRequestBelowOf")(function* (
  client: GitHubClientService,
  target: GitHubRepoRef,
  pull: StackedPull,
) {
  const found = yield* belowInStack((stack) => client.stackPullRequests(target, stack), pull);
  if (Option.isNone(found)) return Option.none<PullRequestBelow>();
  const below = yield* client.getPullState(target, found.value);
  return Option.some<PullRequestBelow>({ pullRequest: found.value, below });
});

export const pollStackReadsOf = Effect.fn("GitHubPullRequestTriggerSource.pollStackReadsOf")(function* (
  client: GitHubClientService,
  target: GitHubRepoRef,
  openPulls: ReadonlyArray<RawPull>,
) {
  const reads = new Map(
    yield* Effect.forEach(
      stackReadsOf(openPulls),
      (stack) =>
        client.stackPullRequests(target, stack).pipe(
          Effect.cached,
          Effect.map((read) => [stack, read] as const),
        ),
      { concurrency: 1 },
    ),
  );
  return {
    stackPullRequests: (stack) => reads.get(stack) ?? Effect.succeed<Array<number>>([]),
    openPullRequests: new Set(openPulls.map(({ number }) => number)),
  } satisfies PollStackReads;
});

interface BehindMergedRead {
  readonly conditions: ConditionState["conditions"];
  readonly mergedBelow: MergedBelow | undefined;
}

const noBehindMerged: BehindMergedRead = { conditions: [], mergedBelow: undefined };

const mergedBelowOf = Effect.fn("GitHubPullRequestTriggerSource.mergedBelowOf")(function* (
  client: GitHubClientService,
  target: GitHubRepoRef,
  pullRequest: number,
  keptBelow: MergedBelow | undefined,
) {
  if (keptBelow?.pullRequest === pullRequest) return Option.some<MergeOfPullRequestBelow>(keptBelow);
  const below = yield* client.getPullState(target, pullRequest);
  if (below.state !== "merged") return Option.none<MergeOfPullRequestBelow>();
  const { mergeCommit, mergedAtMillis } = below;
  return Option.some<MergeOfPullRequestBelow>({ pullRequest, mergeCommit, mergedAtMillis });
});

const headHoldsMergeOf = Effect.fn("GitHubPullRequestTriggerSource.headHoldsMergeOf")(function* (
  client: GitHubClientService,
  target: GitHubRepoRef,
  headSha: string,
  below: MergeOfPullRequestBelow,
  keptBelow: MergedBelow | undefined,
) {
  const keptForHead = keptBelow?.pullRequest === below.pullRequest && keptBelow.headSha === headSha;
  if (keptForHead) return keptBelow.headHoldsMerge;
  return yield* client.containsCommit(target, headSha, below.mergeCommit);
});

export const behindMergedConditions = Effect.fn("GitHubPullRequestTriggerSource.behindMergedConditions")(
  function* (
    client: GitHubClientService,
    target: GitHubRepoRef,
    selected: ReadonlyArray<TriggerSubscription>,
    pull: RawPull,
    actorLogin: string,
    stackReads: PollStackReads,
    keptBelow: MergedBelow | undefined,
  ) {
    const observes =
      selected.some(({ entry }) => entry === behindMergedKey) && pull.authorLogin === actorLogin;
    if (!observes) return noBehindMerged;
    const found = yield* belowInStack(stackReads.stackPullRequests, pull);
    const belowOpenOrAbsent = Option.isNone(found) || stackReads.openPullRequests.has(found.value);
    if (belowOpenOrAbsent) return noBehindMerged;
    const below = yield* mergedBelowOf(client, target, found.value, keptBelow);
    if (Option.isNone(below)) return noBehindMerged;
    const headHoldsMerge = yield* headHoldsMergeOf(client, target, pull.headSha, below.value, keptBelow);
    const { pullRequest, mergeCommit, mergedAtMillis } = below.value;
    const mergedBelow: MergedBelow = {
      pullRequest,
      mergeCommit,
      mergedAtMillis,
      headSha: pull.headSha,
      headHoldsMerge,
    };
    return {
      conditions: headHoldsMerge
        ? []
        : [
            {
              entry: behindMergedKey,
              parameters: [],
              revision: headAndBaseRevision("behind-merged", pull),
              cause: Cause.cases.Unknown.make({}),
              atMillis: mergedBelow.mergedAtMillis,
            },
          ],
      mergedBelow,
    } satisfies BehindMergedRead;
  },
);
