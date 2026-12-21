import type { Capture, Report } from "./proof.ts";

export interface LiveRun {
  /** The Scenario file, from the repository root. */
  readonly journey: string;
  /** The name that the app gives the Harness. */
  readonly harness: string;
  readonly cliVersion: string | undefined;
  readonly commit: string;
  /** True when the checkout had a change that `commit` does not hold. Such a result proves nothing about the commit. */
  readonly uncommittedChanges: boolean;
  readonly date: string;
}

interface Played {
  readonly report: Report | undefined;
  /** The text of the Harness CLI when a usage limit stopped it. */
  readonly usageLimit: string | undefined;
}

export type LiveOutcome = { readonly notRun: string } | Played;

/** A host that starts with a period is a domain: it holds each host below it, and not the domain itself. */
export const reachesHost = (host: string, hostname: string) =>
  hostname === host || (host.startsWith(".") && hostname.endsWith(host));

const refusals = [
  {
    holds: (environment: NodeJS.ProcessEnv) => Boolean(environment.CI),
    message: () => "A live run makes real model calls with the sign-in of a person. It does not run in CI.",
  },
  {
    holds: (_environment: NodeJS.ProcessEnv, harness: string | undefined, known: ReadonlyArray<string>) =>
      harness === undefined || !known.includes(harness),
    message: (known: ReadonlyArray<string>) => `Give one Harness: --harness <${known.join(" | ")}>`,
  },
];

/** The reason why a live run must not start, or `undefined` when it can. */
export const liveRunRefusal = (
  environment: NodeJS.ProcessEnv,
  harness: string | undefined,
  known: ReadonlyArray<string>,
) => refusals.find(({ holds }) => holds(environment, harness, known))?.message(known);

type Status = "passed" | "failed" | "not-run";

interface Verdict {
  readonly holds: (played: Played) => boolean;
  readonly status: Status;
  readonly reason: (played: Played) => string | undefined;
}

const onlyTest = ({ report }: Played) => (report?.tests.length === 1 ? report.tests[0] : undefined);

// The order is the rule: a usage limit stops the Harness and not the journey, so it comes before
// the failure of the step that waited for the Harness.
const verdicts: ReadonlyArray<Verdict> = [
  {
    holds: ({ report }) => report === undefined,
    status: "failed",
    reason: () => "Playwright wrote no report",
  },
  {
    holds: (played) => onlyTest(played) === undefined,
    status: "failed",
    reason: ({ report }) =>
      `the scenario file ran ${report?.tests.length} tests, and a live run needs exactly one`,
  },
  {
    holds: (played) => onlyTest(played)?.status === "passed",
    status: "passed",
    reason: () => undefined,
  },
  {
    holds: ({ usageLimit }) => usageLimit !== undefined,
    status: "not-run",
    reason: ({ usageLimit }) => usageLimit,
  },
  {
    holds: () => true,
    status: "failed",
    reason: (played) => {
      const only = onlyTest(played);
      return only?.message ?? `the test ended ${only?.status ?? "without a status"}`;
    },
  },
];

const playedStatusOf = (played: Played) => {
  const verdict = verdicts.find(({ holds }) => holds(played));
  return { status: verdict?.status ?? "failed", reason: verdict?.reason(played) };
};

const statusOf = (outcome: LiveOutcome) =>
  "notRun" in outcome ? { status: "not-run" as const, reason: outcome.notRun } : playedStatusOf(outcome);

const exitCodes = { passed: 0, failed: 1, "not-run": 2 };

/** `link` gives the address that the result holds for a picture, for example a path from the result file. */
export const buildLiveResult = (run: LiveRun, outcome: LiveOutcome, link: (path: string) => string) => {
  const { status, reason } = statusOf(outcome);
  const only = "notRun" in outcome ? undefined : onlyTest(outcome);
  const pictures: ReadonlyArray<Capture> = (only?.captures ?? []).map(({ label, path }) => ({
    label,
    path: link(path),
  }));
  return {
    exitCode: exitCodes[status],
    result: { ...run, title: only?.title ?? "", status, reason, pictures },
  };
};

export type ResultHarness = "claude-code" | "codex" | "cursor";

const resultHarnesses: ReadonlyArray<{
  readonly name: string;
  readonly harness: ResultHarness;
  readonly authentication?: "ramp-router";
}> = [
  { name: "claude", harness: "claude-code" },
  { name: "claude-ramp-router", harness: "claude-code", authentication: "ramp-router" },
  { name: "codex", harness: "codex" },
  { name: "cursor", harness: "cursor" },
];

const resultHarnessOf = (name: string) => resultHarnesses.find((candidate) => candidate.name === name);

export interface ResultEntry {
  readonly kind: "live-run";
  readonly journey: string;
  readonly harness: ResultHarness;
  readonly passed: boolean;
  readonly commit: string;
  readonly date: string;
  readonly cliVersion: string;
  readonly authentication?: "ramp-router";
}

export interface RowRef {
  readonly id: string;
  readonly kind: string;
}

const tagsOf = (outcome: LiveOutcome): ReadonlyArray<string> =>
  "notRun" in outcome ? [] : (onlyTest(outcome)?.tags ?? []);

const journeyIdOf = (rows: ReadonlyArray<RowRef>, tags: ReadonlyArray<string>) =>
  rows.find(({ kind, id }) => kind === "journey" && tags.includes(`@${id}`))?.id;

export const resultEntryOf = (run: LiveRun, outcome: LiveOutcome, rows: ReadonlyArray<RowRef>) => {
  const { status } = statusOf(outcome);
  const journey = journeyIdOf(rows, tagsOf(outcome));
  const result = resultHarnessOf(run.harness);
  const provesNothing = run.uncommittedChanges || status === "not-run";
  const lacksAKey = run.cliVersion === undefined || journey === undefined || result === undefined;
  if (provesNothing || lacksAKey) return undefined;
  return {
    kind: "live-run",
    journey,
    harness: result.harness,
    passed: status === "passed",
    commit: run.commit,
    date: run.date,
    cliVersion: run.cliVersion,
    authentication: result.authentication,
  } satisfies ResultEntry;
};

export const withResultEntry = (entries: ReadonlyArray<ResultEntry>, entry: ResultEntry) => {
  const isOfItsHarness = (existing: ResultEntry) =>
    existing.harness === entry.harness && existing.authentication === entry.authentication;
  const replaceOfItsHarness = (existing: ResultEntry) => (isOfItsHarness(existing) ? entry : existing);
  return entries.some(isOfItsHarness) ? entries.map(replaceOfItsHarness) : [...entries, entry];
};
