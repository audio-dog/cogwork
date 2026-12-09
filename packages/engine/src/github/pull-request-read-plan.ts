import type { WorkspaceId } from "@cogwork/contracts";

import { type CheckRun, isFailing, latestFailingCheckAtMillis } from "../ci";
import { fullPassPolls } from "../provider-trigger-source";
import type { PullRequestStack } from "../source-control";
import type { RawPull } from "./client";

interface CheckFacts {
  readonly failed: ReadonlyArray<string>;
  readonly failedAtMillis: number | null;
  readonly settled: boolean;
}

export interface KeptRead {
  readonly number: number;
  readonly headSha: string;
  readonly baseSha: string | undefined;
  readonly baseTip: string | undefined;
  readonly updatedAtMillis: number;
  readonly checks: CheckFacts;
  readonly mergeableState: string | null;
}

export interface WorkspaceReads {
  readonly kept: ReadonlyMap<number, KeptRead>;
  readonly rollingAfter: number | null;
}

export type ObservationReads = ReadonlyMap<WorkspaceId, WorkspaceReads>;

const designTargetOpenItemsPerWorkspace = 10_000 / 50;
const pullsPerRollingRead = Math.ceil(designTargetOpenItemsPerWorkspace / fullPassPolls);

// GitHub Actions gives a job that runs again a new id, so a second failure of that job is a new failure.
const failureIdentityOf = ({ name, conclusion, actionsJobId }: CheckRun) =>
  [name, conclusion, ...(actionsJobId == null ? [] : [actionsJobId])].join(":");

export const checkFactsOf = (checks: ReadonlyArray<CheckRun>): CheckFacts => ({
  failed: checks.flatMap((run) => (isFailing(run) ? [failureIdentityOf(run)] : [])).toSorted(),
  failedAtMillis: latestFailingCheckAtMillis(checks),
  settled: checks.length > 0 && checks.every(({ status }) => status === "completed"),
});

export const mergeabilityComputed = (mergeableState: string | null) =>
  mergeableState !== null && mergeableState !== "unknown";

export const baseTipReadsOf = (pulls: ReadonlyArray<RawPull>) => [
  ...new Set(pulls.flatMap(({ baseRef }) => (baseRef === undefined ? [] : [baseRef]))),
];

export const hasPullRequestBelow = (stack: PullRequestStack | null | undefined): stack is PullRequestStack =>
  stack != null && stack.position >= 2;

export const stackReadsOf = (pulls: ReadonlyArray<RawPull>) => [
  ...new Set(pulls.flatMap(({ stack }) => (hasPullRequestBelow(stack) ? [stack.number] : []))),
];

export const reusableReadsOf = (kept: KeptRead | undefined, pull: RawPull, baseTip: string | undefined) => {
  if (kept === undefined) return {};
  const sameHead = kept.headSha === pull.headSha;
  const sameHeadAndBase = sameHead && kept.baseSha === pull.baseSha && kept.baseTip === baseTip;
  return {
    checks: sameHead && kept.checks.settled ? kept.checks : undefined,
    mergeableState:
      sameHeadAndBase && mergeabilityComputed(kept.mergeableState) ? kept.mergeableState : undefined,
    feedback: kept.updatedAtMillis === pull.updatedAtMillis ? [] : undefined,
  };
};

export const rollingFullReadOf = (pulls: ReadonlyArray<RawPull>, after: number | null) => {
  const numbers = pulls.map(({ number }) => number).toSorted((left, right) => left - right);
  const start = Math.max(
    0,
    numbers.findIndex((number) => after === null || number > after),
  );
  const chosen = [...numbers.slice(start), ...numbers.slice(0, start)].slice(0, pullsPerRollingRead);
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
