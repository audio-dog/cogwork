import { describe, expect, it } from "vitest";

import {
  buildLiveResult,
  type LiveOutcome,
  liveRunRefusal,
  reachesHost,
  type ResultEntry,
  resultEntryOf,
  withResultEntry,
} from "./live-run.ts";
import type { ReportTest } from "./proof.ts";

const harnesses = ["claude", "codex", "cursor"];

const run = {
  journey: "packages/scenarios/src/thread.scenario.mjs",
  harness: "codex",
  cliVersion: "codex-cli 1.0.0",
  commit: "head000000000",
  uncommittedChanges: false,
  date: "2026-12-18T00:00:00.000Z",
};

const testOf = (test: Partial<ReportTest>) => ({
  title: "The thread shows the reply",
  tags: ["@JO-01"],
  failedExpectation: false,
  captures: [{ label: "reply", path: "/results/playwright/reply.png" }],
  ...test,
});

const played = (tests: ReadonlyArray<Partial<ReportTest>>, usageLimit?: string) => ({
  report: { tests: tests.map(testOf) },
  usageLimit,
});

const failedStep = { status: "failed", message: "Error: expect(locator).toBeVisible() failed" };

const resultOf = (outcome: LiveOutcome) =>
  buildLiveResult(run, outcome, (path) => path.replace("/results/", ""));

describe("a live run", () => {
  it.each([
    { name: "passed", outcome: played([{ status: "passed" }]), status: "passed", exitCode: 0 },
    { name: "failed", outcome: played([failedStep]), status: "failed", exitCode: 1 },
    {
      name: "stopped at a usage limit",
      outcome: played([failedStep], "You've hit your usage limit"),
      status: "not-run",
      exitCode: 2,
    },
    {
      name: "found no sign-in",
      outcome: { notRun: "Codex has no sign-in on this machine." },
      status: "not-run",
      exitCode: 2,
    },
    {
      name: "wrote no report",
      outcome: { report: undefined, usageLimit: undefined },
      status: "failed",
      exitCode: 1,
    },
    {
      name: "ran two tests",
      outcome: played([{ status: "passed" }, { status: "passed" }]),
      status: "failed",
      exitCode: 1,
    },
  ])("is $status when the journey $name", ({ outcome, status, exitCode }) => {
    const { result, exitCode: actual } = resultOf(outcome);

    expect(result.status).toBe(status);
    expect(actual).toBe(exitCode);
  });

  it("gives the usage limit as the reason, not the failed step", () => {
    const { result } = resultOf(played([failedStep], "You've hit your usage limit"));

    expect(result.reason).toBe("You've hit your usage limit");
  });

  it("holds the journey, the Harness, the commit and the pictures", () => {
    const { result } = resultOf(played([{ status: "passed" }]));

    expect(result).toMatchObject({
      ...run,
      title: "The thread shows the reply",
      pictures: [{ label: "reply", path: "playwright/reply.png" }],
    });
  });

  it("does not start in CI", () => {
    expect(liveRunRefusal({ CI: "true" }, "codex", harnesses)).toContain("does not run in CI");
  });

  it("does not start for a Harness that it does not know", () => {
    expect(liveRunRefusal({}, "gemini", harnesses)).toContain("claude | codex | cursor");
  });

  it("starts for a known Harness outside CI", () => {
    expect(liveRunRefusal({}, "codex", harnesses)).toBeUndefined();
  });
});

describe("a host that a live run reaches", () => {
  it.each([
    { host: "api.openai.com", hostname: "api.openai.com", reached: true },
    { host: "api.openai.com", hostname: "evil.api.openai.com", reached: false },
    { host: ".cursor.sh", hostname: "agentn.us.api5.cursor.sh", reached: true },
    { host: ".cursor.sh", hostname: "evilcursor.sh", reached: false },
    { host: ".cursor.sh", hostname: "cursor.sh.evil.example", reached: false },
  ])("$host and $hostname: $reached", ({ host, hostname, reached }) => {
    expect(reachesHost(host, hostname)).toBe(reached);
  });
});

const rows = [
  { id: "JO-01", kind: "journey" },
  { id: "TH-27", kind: "feature" },
];

const entryOf = (outcome: LiveOutcome, candidate: Partial<typeof run> = {}) =>
  resultEntryOf({ ...run, ...candidate }, outcome, rows);

describe("the entry of a live run in the results of the decisions", () => {
  it("holds the journey row, the Harness, the commit, the date and the CLI version of a pass", () => {
    expect(entryOf(played([{ status: "passed" }]))).toEqual({
      kind: "live-run",
      journey: "JO-01",
      harness: "codex",
      passed: true,
      commit: run.commit,
      date: run.date,
      cliVersion: run.cliVersion,
    });
  });

  it("holds a failure as a result that did not pass", () => {
    expect(entryOf(played([failedStep]))?.passed).toBe(false);
  });

  it.each([
    { name: "a usage limit", outcome: played([failedStep], "You've hit your usage limit") },
    { name: "a missing sign-in", outcome: { notRun: "Codex has no sign-in on this machine." } },
  ])("writes no entry for $name", ({ outcome }) => {
    expect(entryOf(outcome)).toBeUndefined();
  });

  it("writes no entry from a checkout with a change", () => {
    expect(entryOf(played([{ status: "passed" }]), { uncommittedChanges: true })).toBeUndefined();
  });

  it("writes no entry for a Scenario with no tag of a journey row", () => {
    expect(entryOf(played([{ status: "passed", tags: ["@TH-27"] }]))).toBeUndefined();
  });

  it("marks a Ramp Router pass as Ramp Router, and writes it for Claude Code", () => {
    const entry = entryOf(played([{ status: "passed" }]), { harness: "claude-ramp-router" });

    expect(entry).toMatchObject({ harness: "claude-code", passed: true, authentication: "ramp-router" });
  });

  it("writes the Claude Code entry for the Claude sign-in", () => {
    const entry = entryOf(played([{ status: "passed" }]), { harness: "claude" });

    expect(entry?.harness).toBe("claude-code");
    expect(entry?.authentication).toBeUndefined();
  });
});

describe("the entries of one journey", () => {
  const entryFor = (
    harness: ResultEntry["harness"],
    passed: boolean,
    authentication?: ResultEntry["authentication"],
  ): ResultEntry => ({
    kind: "live-run",
    journey: "JO-01",
    harness,
    passed,
    commit: run.commit,
    date: run.date,
    cliVersion: run.cliVersion,
    authentication,
  });

  it("keeps a sign-in pass when a Ramp Router pass of the same Harness is written", () => {
    const signIn = entryFor("claude-code", true);
    const rampRouter = entryFor("claude-code", false, "ramp-router");

    expect(withResultEntry([signIn], rampRouter)).toEqual([signIn, rampRouter]);
  });

  it("replaces the entry of the same Harness in its place, and adds the entry of a new Harness", () => {
    const entries = [entryFor("cursor", true), entryFor("codex", true)];

    expect(withResultEntry(entries, entryFor("cursor", false))).toEqual([
      entryFor("cursor", false),
      entryFor("codex", true),
    ]);
    expect(withResultEntry(entries, entryFor("claude-code", true))).toEqual([
      ...entries,
      entryFor("claude-code", true),
    ]);
  });
});
