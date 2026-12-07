import { BranchName, LineageId, ParkReason } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";

import { CoordinationGate, fold, maxLineageHops } from "./coordination";

const operationOf = (operation: string) => ({ workflow: "workflow", operation });
const operation = operationOf("operate");
const root = LineageId.make("issue:1");
const lineage = (hop = 0) => ({ root, parent: null, hop });
const attempt = (outcome: "succeeded" | "failed" | "abandoned", atMillis: number, hop = 0) => ({
  operation,
  outcome,
  atMillis,
  lineage: lineage(hop),
});
const ledger = (
  attempts: ReadonlyArray<ReturnType<typeof attempt>>,
  handbacks: ReadonlyArray<{ by: string; atMillis: number; note: string | null }> = [],
) => ({ claim: null, attempts, handbacks, parks: [], revision: null });

describe("coordination fold", () => {
  const counterCases = [
    {
      name: "counts failures and caps the lineage after the barrier",
      attempts: [
        attempt("failed", 1),
        attempt("failed", 3),
        attempt("failed", 4),
        attempt("failed", 5, maxLineageHops),
      ],
      handbacks: [{ by: "person", atMillis: 2, note: null }],
      expected: {
        consecutiveFailures: 3,
        exhausted: true,
        hop: maxLineageHops,
        hopCapped: true,
      },
    },
    {
      name: "does not count or reset from another Operation",
      attempts: [
        attempt("failed", 1),
        { operation: operationOf("verify"), outcome: "succeeded", atMillis: 2, lineage: lineage() },
        attempt("failed", 3),
      ],
      handbacks: [],
      expected: { consecutiveFailures: 2, exhausted: false, hop: 0, hopCapped: false },
    },
    {
      name: "resets failures after a non-failure in the same Operation",
      attempts: [attempt("failed", 1), attempt("abandoned", 2), attempt("failed", 3)],
      handbacks: [],
      expected: { consecutiveFailures: 1, exhausted: false, hop: 0, hopCapped: false },
    },
    {
      name: "resets every counter at the handback barrier",
      attempts: [attempt("failed", 1, maxLineageHops)],
      handbacks: [{ by: "person", atMillis: 2, note: null }],
      expected: { consecutiveFailures: 0, exhausted: false, hop: 0, hopCapped: false },
    },
  ] as const;

  it.each(counterCases)("$name", ({ attempts, handbacks, expected }) => {
    assert.deepStrictEqual(fold(ledger(attempts, handbacks), "cogwork", 0).counters(operation), expected);
  });

  it("prioritizes claimed, quiet, parked, then open gates", () => {
    const claim = { by: "cogwork", claimedAtMillis: 4, operation, lineage: lineage() };
    const reason = ParkReason.cases.Stuck.make({ summary: "needs a person" });
    const parked = {
      claim: null,
      attempts: [],
      handbacks: [],
      parks: [{ reason, atMillis: 3 }],
      revision: null,
    };

    assert.strictEqual(fold({ ...parked, claim }, "cogwork", 0).gate(operation)._tag, "Claimed");
    assert.strictEqual(
      fold(
        { ...parked, revision: { observed: "2", processed: { [operation.workflow]: "2" } } },
        "cogwork",
        0,
      ).gate(operation)._tag,
      "Quiet",
    );
    assert.strictEqual(
      fold({ ...parked, revision: { observed: "2", processed: { other: "2" } } }, "cogwork", 0).gate(
        operation,
      )._tag,
      "Parked",
    );
    assert.strictEqual(fold(parked, "cogwork", 0).gate(operation)._tag, "Parked");
    assert.strictEqual(fold(parked, "cogwork", 0).gate(operation, "2")._tag, "Parked");
    assert.deepStrictEqual(
      fold(ledger([attempt("failed", 1, maxLineageHops)]), "cogwork", 0).gate(operation),
      CoordinationGate.Parked({ reason: ParkReason.cases.HopCap.make({}) }),
    );
    assert.strictEqual(
      fold(ledger([attempt("failed", 1), attempt("failed", 2), attempt("failed", 3)]), "cogwork", 0).gate(
        operation,
      )._tag,
      "Open",
    );
    assert.strictEqual(fold(ledger([]), "cogwork", 0).gate(operation)._tag, "Open");
  });

  it("parks an item whose stacked-on pull request closed, even when its revision is processed", () => {
    const quiet = {
      claim: null,
      attempts: [],
      handbacks: [],
      parks: [],
      revision: { observed: "2", processed: { [operation.workflow]: "2" } },
      stackedOn: { pullRequest: 1450, headBranch: BranchName.make("1450"), stack: null },
    };

    assert.strictEqual(fold(quiet, "cogwork", 0).gate(operation)._tag, "Quiet");
    assert.deepStrictEqual(
      fold({ ...quiet, stackedOnClosedAtMillis: 5 }, "cogwork", 0).gate(operation),
      CoordinationGate.Parked({ reason: ParkReason.cases.StackedOnClosed.make({ pullRequest: 1450 }) }),
    );
  });

  const retryDelayCases = [
    {
      name: "waits one minute after the first failure",
      attempts: [attempt("failed", 1)],
      handbacks: [],
      cases: [
        { nowMillis: 1, gate: CoordinationGate.AwaitingRetry({ retryAtMillis: 60_001 }) },
        { nowMillis: 60_000, gate: CoordinationGate.AwaitingRetry({ retryAtMillis: 60_001 }) },
        { nowMillis: 60_001, gate: CoordinationGate.Open() },
      ],
    },
    {
      name: "waits two minutes after the second failure",
      attempts: [attempt("failed", 1), attempt("failed", 2)],
      handbacks: [],
      cases: [
        { nowMillis: 60_001, gate: CoordinationGate.AwaitingRetry({ retryAtMillis: 120_002 }) },
        { nowMillis: 120_002, gate: CoordinationGate.Open() },
      ],
    },
    {
      name: "clears the delay after a later success",
      attempts: [attempt("failed", 1), attempt("succeeded", 2)],
      handbacks: [],
      cases: [{ nowMillis: 2, gate: CoordinationGate.Open() }],
    },
    {
      name: "clears the delay at a handback",
      attempts: [attempt("failed", 1)],
      handbacks: [{ by: "person", atMillis: 2, note: null }],
      cases: [{ nowMillis: 2, gate: CoordinationGate.Open() }],
    },
  ] as const;

  it.each(retryDelayCases)("$name", ({ attempts, handbacks, cases }) => {
    cases.forEach(({ nowMillis, gate }) => {
      assert.deepStrictEqual(fold(ledger(attempts, handbacks), "cogwork", nowMillis).gate(operation), gate);
    });
  });

  it("delays the failed revision after an earlier revision was processed", () => {
    const view = fold(
      {
        claim: null,
        attempts: [attempt("failed", 1)],
        handbacks: [],
        parks: [],
        revision: { observed: "2", processed: { [operation.workflow]: "1" } },
      },
      "cogwork",
      1,
    );

    assert.deepStrictEqual(
      view.gate(operation, "2"),
      CoordinationGate.AwaitingRetry({ retryAtMillis: 60_001 }),
    );
  });

  const revisionRetryCases = [
    {
      name: "plan rejection",
      reason: ParkReason.cases.PlanRejected.make({ reason: "Granola note has no transcript" }),
    },
    { name: "missing operation", reason: ParkReason.cases.MissingOperation.make({}) },
  ] as const;

  revisionRetryCases.forEach(({ name, reason }) => {
    it(`does not block a later revision after ${name}`, () => {
      const view = fold(
        {
          claim: null,
          attempts: [],
          handbacks: [],
          parks: [{ reason, atMillis: 1 }],
          revision: { observed: "2", processed: { [operation.workflow]: "1" } },
        },
        "cogwork",
        0,
      );

      assert.strictEqual(view.gate(operation, "1")._tag, "Parked");
      assert.strictEqual(view.gate(operation, "2")._tag, "Open");
    });
  });

  it("keeps the parked Operation blocked until the tracker source revision changes", () => {
    const judge = operationOf("judge");
    const view = fold(
      {
        claim: null,
        attempts: [],
        handbacks: [],
        parks: [
          {
            reason: ParkReason.cases.AwaitingApproval.make({ plan: "plan", digest: "digest", revision: "1" }),
            operation,
            atMillis: 1,
          },
        ],
        revision: null,
      },
      "cogwork",
      0,
    );

    assert.strictEqual(view.gate(operation, "1")._tag, "Parked");
    assert.strictEqual(view.gate(judge, "sweep-revision")._tag, "Open");
    assert.strictEqual(view.gate(operation, "tracker-revision")._tag, "Open");
  });

  const failureParkCases = [
    {
      name: "a stuck park holds it from the newest failed attempt",
      reason: ParkReason.cases.Stuck.make({ summary: "needs a person" }),
      handbacks: [],
      otherParks: [],
      key: operation,
      expected: 3,
    },
    {
      name: "an exhausted park holds it from the newest failed attempt",
      reason: ParkReason.cases.Exhausted.make({ reason: "failure limit" }),
      handbacks: [],
      otherParks: [],
      key: operation,
      expected: 3,
    },
    {
      name: "a park that is not a failure does not hold it",
      reason: ParkReason.cases.HandedToYou.make({}),
      handbacks: [],
      otherParks: [],
      key: operation,
      expected: null,
    },
    {
      name: "a handback after the park releases it",
      reason: ParkReason.cases.Stuck.make({ summary: "needs a person" }),
      handbacks: [{ by: "person", atMillis: 5, note: null }],
      otherParks: [],
      key: operation,
      expected: null,
    },
    {
      name: "a park on another Operation does not hold it",
      reason: ParkReason.cases.Stuck.make({ summary: "needs a person" }),
      handbacks: [],
      otherParks: [],
      key: operationOf("verify"),
      expected: null,
    },
    {
      name: "another Operation's park on the item keeps a hand-back from releasing it",
      reason: ParkReason.cases.Stuck.make({ summary: "needs a person" }),
      handbacks: [],
      otherParks: [
        { reason: ParkReason.cases.HandedToYou.make({}), operation: operationOf("verify"), atMillis: 2 },
      ],
      key: operation,
      expected: null,
    },
  ] as const;

  failureParkCases.forEach(({ name, reason, handbacks, otherParks, key, expected }) => {
    it(`reports the failed attempt behind a failure park: ${name}`, () => {
      const view = fold(
        {
          claim: null,
          attempts: [attempt("failed", 1), attempt("succeeded", 2), attempt("failed", 3)],
          handbacks,
          parks: [{ reason, operation, atMillis: 4 }, ...otherParks],
          revision: null,
        },
        "cogwork",
        0,
      );

      assert.strictEqual(view.failedAttemptAtMillis(key), expected);
    });
  });
});
