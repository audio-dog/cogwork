export type CheckState = "passing" | "failing" | "pending";

export interface CheckRun {
  readonly name: string;
  readonly status: string;
  readonly conclusion: string | null;
  readonly startedAtMillis: number;
  readonly completedAtMillis?: number;
  readonly detailsUrl?: string | null;
  readonly outputTitle?: string | null;
  readonly outputSummary?: string | null;
  readonly actionsJobId?: number | null;
}

const failingConclusions = new Set(["failure", "timed_out", "cancelled", "startup_failure"]);

export const isFailing = (run: CheckRun) => run.conclusion !== null && failingConclusions.has(run.conclusion);

const startOf = ({ status, startedAtMillis }: CheckRun) =>
  status === "completed" ? startedAtMillis : Number.POSITIVE_INFINITY;

const supersedes = (run: CheckRun, seen: CheckRun | undefined) => !seen || startOf(run) >= startOf(seen);

const latestPerName = (runs: ReadonlyArray<CheckRun>) => [
  ...runs
    .reduce(
      (byName, run) => (supersedes(run, byName.get(run.name)) ? byName.set(run.name, run) : byName),
      new Map<string, CheckRun>(),
    )
    .values(),
];

export const withoutReplacedCancellations = (runs: ReadonlyArray<CheckRun>) => {
  const latest = new Set(latestPerName(runs));
  return runs.filter((run) => run.conclusion !== "cancelled" || latest.has(run));
};

export const checkState = (runs: ReadonlyArray<CheckRun>): CheckState => {
  const latest = latestPerName(runs);
  if (latest.some(isFailing)) return "failing";
  if (latest.some((run) => run.status !== "completed")) return "pending";
  return "passing";
};

export const latestFailingCheckAtMillis = (runs: ReadonlyArray<CheckRun>) =>
  withoutReplacedCancellations(runs)
    .filter(isFailing)
    .reduce((latest, run) => Math.max(latest, run.completedAtMillis ?? 0), 0) || null;
