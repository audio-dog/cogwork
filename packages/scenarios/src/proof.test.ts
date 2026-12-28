import { describe, expect, it } from "vitest";

import { buildProof, type Report, readSide } from "./proof.ts";
import ProveReporter from "./prove-reporter.mjs";

const reportOf = (
  ...tests: ReadonlyArray<{ status: string; failedExpectation?: boolean; message?: string }>
): Report => ({
  tests: tests.map(({ status, failedExpectation = false, message }) => ({
    title: "The thread shows the reply",
    tags: [],
    status,
    failedExpectation,
    message,
    captures: [{ label: "reply", path: "/results/reply.png" }],
  })),
});

const passed = reportOf({ status: "passed" });
const failedExpectation = reportOf({
  status: "failed",
  failedExpectation: true,
  message: "Error: expect(locator).toBeVisible() failed",
});
const stoppedOnControl = reportOf({
  status: "failed",
  message: "TimeoutError: locator.click: Timeout 1000ms exceeded.",
});
const twoTests = reportOf({ status: "passed" }, { status: "passed" });

const proofOf = (base: Report | undefined, head: Report | undefined) =>
  buildProof(readSide("base000000000", base), readSide("head000000000", head), (path) => path);

describe("a proof", () => {
  it.each([
    { name: "fails on base, passes on head", base: failedExpectation, head: passed, exitCode: 0 },
    { name: "passes on both", base: passed, head: passed, exitCode: 1 },
    { name: "fails on both", base: failedExpectation, head: failedExpectation, exitCode: 1 },
    { name: "passes on base, fails on head", base: passed, head: failedExpectation, exitCode: 1 },
    { name: "wrote no report on base", base: undefined, head: passed, exitCode: 2 },
    { name: "ran two tests", base: twoTests, head: passed, exitCode: 2 },
    { name: "stopped on a control on base", base: stoppedOnControl, head: passed, exitCode: 3 },
    { name: "stopped on a control on head", base: failedExpectation, head: stoppedOnControl, exitCode: 3 },
  ])("[SN-01] exits with $exitCode when the scenario $name", ({ base, head, exitCode }) => {
    const proof = proofOf(base, head);

    expect(proof.exitCode).toBe(exitCode);
    expect(proof.proven).toBe(exitCode === 0);
  });

  it("shows the captures of the two sides in one row", () => {
    const proof = proofOf(failedExpectation, passed);

    expect(proof.markdown).toContain(
      "| reply | ![Base base000000: reply](/results/reply.png) | ![Head head000000: reply](/results/reply.png) |",
    );
  });
});

const error = { message: "It failed" };

const reportedExpectation = (steps: ReadonlyArray<object>) => {
  const reporter = new ProveReporter();
  const test = { id: "thread", title: "The thread shows the reply", tags: [] };
  reporter.onTestEnd(test, { status: "failed", error, steps, attachments: [] });
  return reporter.tests.get("thread").failedExpectation;
};

describe("the report of a failed Scenario", () => {
  it.each([
    { name: "a failed `expect`", steps: [{ category: "expect", error, steps: [] }], expected: true },
    {
      name: "a failed `expect` in a different step",
      steps: [{ category: "test.step", error, steps: [{ category: "expect", error, steps: [] }] }],
      expected: true,
    },
    {
      name: "a control that is not there, after an `expect` that passed",
      steps: [
        { category: "expect", steps: [] },
        { category: "pw:api", error, steps: [] },
      ],
      expected: false,
    },
  ])("[SN-06] has `failedExpectation: $expected` for $name", ({ steps, expected }) => {
    expect(reportedExpectation(steps)).toBe(expected);
  });
});
