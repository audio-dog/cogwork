import type { WorkspaceId } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Num from "effect/Number";

import { type CheckRun, isFailing, latestFailingCheckAtMillis, withoutReplacedCancellations } from "../ci";
import { fullPassPolls, providerModifiedSinceGraceMillis } from "../provider-trigger-source";
import type { PullRequestStack } from "../source-control";
import type { GitHubClientService, GitHubRepoRef, RawPull } from "./client";

interface CheckFacts {
  readonly failed: ReadonlyArray<string>;
  readonly failedAtMillis: number | null;
  readonly settled: boolean;
  readonly absent: boolean;
}

export interface KeptRead {
  readonly number: number;
  readonly headSha: string;
  readonly baseSha: string | undefined;
  readonly baseTip: string | undefined;
  readonly updatedAtMillis: number;
  readonly readAtMillis: number;
  readonly checks: CheckFacts;
  readonly mergeableState: string | null;
  readonly mergedBelow: MergeOfPullRequestBelow | undefined;
}

export interface MergeOfPullRequestBelow {
  readonly pullRequest: number;
  readonly mergeCommit: string;
  readonly mergedAtMillis: number;
}

export interface PriorRead {
  readonly kept: KeptRead | undefined;
  readonly inRollingRead: boolean;
  readonly baseTip: string | undefined;
}

export interface WorkspaceReads {
  readonly kept: ReadonlyMap<number, KeptRead>;
  readonly rollingAfter: number | null;
}

export type ObservationReads = ReadonlyMap<WorkspaceId, WorkspaceReads>;

const designTargetOpenItemsPerWorkspace = 10_000 / 50;
const largestWorkspaceReadInOnePass = 500;
const rollingPullsPerPoll = (openPulls: number) =>
  Num.clamp(Math.ceil(openPulls / fullPassPolls), {
    minimum: Math.ceil(designTargetOpenItemsPerWorkspace / fullPassPolls),
    maximum: Math.ceil(largestWorkspaceReadInOnePass / fullPassPolls),
  });

// GitHub Actions gives a job that runs again a new id, so a second failure of that job is a new failure.
const failureIdentityOf = ({ name, conclusion, actionsJobId }: CheckRun) =>
  [name, conclusion, ...(actionsJobId == null ? [] : [actionsJobId])].join(":");

export const checkFactsOf = (checks: ReadonlyArray<CheckRun>): CheckFacts => ({
  failed: withoutReplacedCancellations(checks).filter(isFailing).map(failureIdentityOf).toSorted(),
  failedAtMillis: latestFailingCheckAtMillis(checks),
  settled: checks.length > 0 && checks.every(({ status }) => status === "completed"),
  absent: checks.length === 0,
});

export const mergeabilityComputed = (mergeableState: string | null) =>
  mergeableState !== null && mergeableState !== "unknown";

export type BaseTips = ReadonlyMap<string | undefined, string>;

export const readBaseTips = Effect.fn("GitHubPullRequestTriggerSource.readBaseTips")(function* (
  client: GitHubClientService,
  target: GitHubRepoRef,
  pulls: ReadonlyArray<RawPull>,
) {
  const baseRefs = new Set(pulls.flatMap(({ baseRef }) => (baseRef === undefined ? [] : [baseRef])));
  const tips: BaseTips = new Map(
    yield* Effect.forEach(
      baseRefs,
      (baseRef) => Effect.map(client.branchTip(target, baseRef), (tip) => [baseRef, tip] as const),
      { concurrency: 1 },
    ),
  );
  return tips;
});

export const hasPullRequestBelow = (stack: PullRequestStack | null | undefined): stack is PullRequestStack =>
  stack != null && stack.position >= 2;

export const stackReadsOf = (pulls: ReadonlyArray<RawPull>) => [
  ...new Set(pulls.flatMap(({ stack }) => (stack == null ? [] : [stack.number]))),
];

export const reusableReadsOf = (prior: PriorRead | undefined, pull: RawPull) => {
  if (prior?.kept === undefined) return {};
  const { kept, inRollingRead, baseTip } = prior;
  const sameHeadOutsideRollingRead = kept.headSha === pull.headSha && !inRollingRead;
  const sameBase = kept.baseSha === pull.baseSha && kept.baseTip === baseTip;
  const checksReusable = sameHeadOutsideRollingRead && kept.checks.settled;
  const mergeabilityReusable =
    sameHeadOutsideRollingRead && sameBase && mergeabilityComputed(kept.mergeableState);
  const feedbackReusable =
    kept.updatedAtMillis === pull.updatedAtMillis &&
    kept.readAtMillis - kept.updatedAtMillis >= providerModifiedSinceGraceMillis;
  return {
    checks: checksReusable ? kept.checks : undefined,
    mergeableState: mergeabilityReusable ? kept.mergeableState : undefined,
    feedback: feedbackReusable ? [] : undefined,
  };
};

export const rollingReadOf = (openPulls: ReadonlyArray<RawPull>, after: number | null) => {
  const numbers = openPulls.map(({ number }) => number).toSorted((left, right) => left - right);
  const start = Math.max(
    0,
    numbers.findIndex((number) => after === null || number > after),
  );
  const size = rollingPullsPerPoll(numbers.length);
  const chosen = [...numbers.slice(start), ...numbers.slice(0, start)].slice(0, size);
  return { numbers: new Set(chosen), after: chosen.at(-1) ?? null };
};

export const keptAfterRead = (
  kept: ReadonlyMap<number, KeptRead>,
  openPulls: ReadonlyArray<RawPull>,
  fresh: ReadonlyArray<KeptRead>,
) => {
  const open = new Set(openPulls.map(({ number }) => number));
  return new Map([
    ...[...kept].filter(([number]) => open.has(number)),
    ...fresh.map((read) => [read.number, read] as const),
  ]);
};
