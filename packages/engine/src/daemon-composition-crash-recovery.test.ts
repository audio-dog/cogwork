import {
  Cause,
  keyOf,
  LineageId,
  RunId,
  type RunRecord,
  WorkItemId,
  WorkItemRef,
  WorkspaceId,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as SqlClient from "effect/sql/SqlClient";
import * as TestClock from "effect/testing/TestClock";

import { Coordination } from "./coordination";
import { harnessName, startHeartbeats, testLayer } from "./daemon-composition-fixtures";
import * as RunLedger from "./run-ledger";
import { LogProbe } from "./testing/log-probe";

const crashedIssue = WorkItemRef.cases.Issue.make({
  workspace: WorkspaceId.make("github"),
  id: WorkItemId.make("#1"),
});

const triage = { workflow: "coding", operation: "triage" };
const freedClaimLog = "freed a Claim an earlier daemon process held";

const claimCrashedIssue = Effect.fn("DaemonCompositionTest.claimCrashedIssue")(function* () {
  const coordination = yield* Coordination;
  yield* coordination.observe(crashedIssue, "label:needs-triage:1", Cause.cases.Unknown.make({}));
  yield* coordination.claim(crashedIssue, {
    operation: triage,
    lineage: { root: LineageId.make(keyOf(crashedIssue)), parent: null, hop: 0 },
  });
  yield* TestClock.adjust("1 minute");
});

const claimCrashedIssueAs = Effect.fn("DaemonCompositionTest.claimCrashedIssueAs")(function* (by: string) {
  const sql = yield* SqlClient.SqlClient;
  const workItem = keyOf(crashedIssue);
  yield* (yield* Coordination).observe(crashedIssue, "label:needs-triage:1", Cause.cases.Unknown.make({}));
  yield* sql`
    INSERT INTO coordination_claim_events (
      work_item, action, by, claimed_at_millis, workflow, operation,
      lineage_root, lineage_parent, lineage_hop
    ) VALUES (${workItem}, 'claim', ${by}, 0, ${triage.workflow}, ${triage.operation}, ${workItem}, NULL, 0)
  `;
});

const freedClaimLines = Effect.fn("DaemonCompositionTest.freedClaimLines")(function* () {
  const entries = yield* (yield* LogProbe).entries;
  return entries.flatMap(({ annotations, message }) =>
    Array.isArray(message) && message[0] === freedClaimLog ? [{ ...annotations, ...message[1] }] : [],
  );
});

const issueRun = (id: string, status: RunRecord["status"], startedAtMillis: number) =>
  ({
    id: RunId.make(id),
    workspace: crashedIssue.workspace,
    workItem: WorkItemId.make(keyOf(crashedIssue)),
    operation: "triage",
    harness: harnessName,
    branch: null,
    session: null,
    usage: null,
    status,
    startedAtMillis,
    endedAtMillis: status === "running" ? null : startedAtMillis,
  }) satisfies RunRecord;

describe("daemon composition", () => {
  it.effect("marks a Run the stopped daemon left running as crashed", () =>
    Effect.gen(function* () {
      const ledger = yield* RunLedger.RunLedger;
      const coordination = yield* Coordination;
      yield* claimCrashedIssue();
      yield* ledger.insertRun(issueRun("left-running", "running", 1));

      yield* startHeartbeats();

      assert.strictEqual((yield* ledger.getRun(RunId.make("left-running")))?.status, "crashed");
      assert.isNull((yield* coordination.read(crashedIssue)).park);
    }).pipe(Effect.provide(testLayer()), Effect.scoped),
  );

  it.effect.each([
    { latest: "running", runs: ["running"] },
    { latest: "interrupted", runs: ["interrupted", "interrupted", "interrupted"] },
    { latest: "crashed", runs: ["crashed"] },
    { latest: "succeeded", runs: ["succeeded"] },
    { latest: "failed", runs: ["failed"] },
    { latest: "absent", runs: [] },
  ] satisfies ReadonlyArray<{ latest: string; runs: ReadonlyArray<RunRecord["status"]> }>)(
    "frees the Claim an earlier daemon process held when the latest Run is $latest",
    ({ runs }) =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger.RunLedger;
        yield* claimCrashedIssue();
        yield* Effect.forEach(
          runs,
          (status, index) => ledger.insertRun(issueRun(`run-${index}`, status, index)),
          {
            concurrency: 1,
            discard: true,
          },
        );

        yield* startHeartbeats();

        const view = yield* (yield* Coordination).read(crashedIssue);
        assert.isNull(view.claim);
        assert.isNull(view.park);
        assert.strictEqual(view.gate(triage)._tag, "Open");
        assert.deepStrictEqual(yield* freedClaimLines(), [{ item: keyOf(crashedIssue), claimedAtMillis: 0 }]);
      }).pipe(Effect.provide(Layer.merge(testLayer(), LogProbe.captureLayer)), Effect.scoped),
  );

  it.effect("keeps a Claim that a different claimant holds", () =>
    Effect.gen(function* () {
      yield* claimCrashedIssueAs("someone-else");

      yield* startHeartbeats();

      const view = yield* (yield* Coordination).read(crashedIssue);
      assert.strictEqual(view.claim?.by, "someone-else");
    }).pipe(Effect.provide(testLayer()), Effect.scoped),
  );

  it.effect("parks an item exhausted after its third Run in a row dies with the daemon", () =>
    Effect.gen(function* () {
      const ledger = yield* RunLedger.RunLedger;
      yield* claimCrashedIssue();
      yield* ledger.insertRun(issueRun("first-crash", "crashed", 1));
      yield* ledger.insertRun(issueRun("second-crash", "crashed", 2));
      yield* ledger.insertRun(issueRun("left-running", "running", 3));

      yield* startHeartbeats();

      const view = yield* (yield* Coordination).read(crashedIssue);
      assert.strictEqual(view.park?.reason._tag, "Exhausted");
    }).pipe(Effect.provide(testLayer()), Effect.scoped),
  );
});
