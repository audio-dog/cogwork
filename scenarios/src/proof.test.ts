import { describe, expect, it } from "vitest";

import { buildProof, type Report, readSide } from "./proof.ts";

const reportOf = (...results: ReadonlyArray<{ status: string; message?: string }>): Report => ({
  suites: [
    {
      specs: results.map(({ status, message }) => ({
        title: "The thread shows the reply",
        tests: [
          {
            results: [
              {
                status,
                error: message === undefined ? undefined : { message },
                attachments: [
                  { name: "reply", contentType: "image/png", path: "/results/reply.png" },
                  { name: "desktop log", contentType: "text/plain", path: "/results/main.log" },
                ],
              },
            ],
          },
        ],
      })),
    },
  ],
});

const passed = reportOf({ status: "passed" });
const failedExpectation = reportOf({
  status: "failed",
  message: "Error: \u001B[2mexpect(\u001B[22mlocator\u001B[2m).\u001B[22mtoBeVisible() failed",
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
  ])("exits with $exitCode when the scenario $name", ({ base, head, exitCode }) => {
    const proof = proofOf(base, head);

    expect(proof.exitCode).toBe(exitCode);
    expect(proof.proven).toBe(exitCode === 0);
  });

  it("shows the captures of the two sides in one row, and no other attachment", () => {
    const proof = proofOf(failedExpectation, passed);

    expect(proof.markdown).toContain(
      "| reply | ![Base base000000: reply](/results/reply.png) | ![Head head000000: reply](/results/reply.png) |",
    );
    expect(proof.markdown).not.toContain("main.log");
  });
});
