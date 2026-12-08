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
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Metric from "effect/Metric";
import type { PlatformError } from "effect/PlatformError";
import * as SqlClient from "effect/sql/SqlClient";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { Coordination } from "./coordination";
import * as Daemon from "./daemon";
import {
  enableGithubCodingPipeline,
  Fixture,
  harnessName,
  runner,
  startHeartbeats,
  testLayer,
} from "./daemon-composition-fixtures";
import * as RunLedger from "./run-ledger";
import { Scheduler } from "./scheduler";
import { LogProbe } from "./testing/log-probe";

const crashedIssue = WorkItemRef.cases.Issue.make({
  workspace: WorkspaceId.make("github"),
  id: WorkItemId.make("#1"),
});

const triage = { workflow: "coding", operation: "triage" };
const freedClaimLog = "freed a Claim that no job held";
const claimsFreed = Metric.counter("cogwork_crash_recovery_claims_freed_total", {
  description:
    "Claims of this daemon's claimant that no in-flight job held, freed at boot or on a heartbeat.",
});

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

const blockedRun = () => {
  const started = Deferred.makeUnsafe<void>();
  const stopped = Deferred.makeUnsafe<void>();
  const harnessRunner = {
    ...runner,
    run: () =>
      Stream.fromEffect(
        Deferred.succeed(started, undefined).pipe(
          Effect.andThen(Deferred.await(Deferred.makeUnsafe<never>())),
          Effect.onInterrupt(() => Deferred.succeed(stopped, undefined)),
        ),
      ),
  };
  return { started, stopped, layer: testLayer({ harnessRunner }) };
};

const keepsJobClaim = (scenario: ReturnType<typeof blockedRun>) =>
  Effect.gen(function* () {
    const { rpc, workspace } = yield* enableGithubCodingPipeline();
    yield* rpc.SetScheduling({ desired: "running" });
    yield* startHeartbeats();
    yield* Deferred.await(scenario.started);

    yield* TestClock.adjust("5 minutes");

    const issue = WorkItemRef.cases.Issue.make({ workspace, id: WorkItemId.make("#1") });
    assert.isTrue((yield* (yield* Coordination).read(issue)).claimedByUs);
  }).pipe(Effect.provide(scenario.layer), Effect.scoped);

const stopWithJobInFlight = (
  scenario: ReturnType<typeof blockedRun>,
  stop: (
    daemon: Fiber.Fiber<unknown, unknown>,
  ) => Effect.Effect<unknown, PlatformError, FileSystem.FileSystem | Fixture>,
) =>
  Effect.gen(function* () {
    const { rpc, workspace } = yield* enableGithubCodingPipeline();
    const coordination = yield* Coordination;
    const issue = WorkItemRef.cases.Issue.make({ workspace, id: WorkItemId.make("#1") });
    yield* rpc.SetScheduling({ desired: "running" });
    const daemon = yield* Daemon.heartbeats({
      pollIntervalMillis: 60_000,
      drain: { graceMillis: 0, abort: Deferred.await(Deferred.makeUnsafe<void>()) },
    }).pipe(Effect.forkScoped);
    yield* TestClock.adjust("1 second");
    yield* Deferred.await(scenario.started);
    const claimBefore = (yield* coordination.read(issue)).claim;

    yield* stop(daemon);
    yield* Fiber.await(daemon);

    return {
      jobStopped: yield* Deferred.isDone(scenario.stopped),
      claimBefore,
      claimAfter: (yield* coordination.read(issue)).claim,
    };
  }).pipe(Effect.provide(scenario.layer), Effect.scoped);

const takeOverDaemonLock = Effect.fn("DaemonCompositionTest.takeOverDaemonLock")(function* () {
  const fs = yield* FileSystem.FileSystem;
  const { controlStorePath } = yield* Fixture;
  yield* fs.remove(`${controlStorePath}.daemon.lock`, { recursive: true });
});

describe("daemon composition", () => {
  it.effect("stops its job and keeps its Claim in the store when the Daemon lock is lost", () =>
    Effect.gen(function* () {
      const { jobStopped, claimBefore, claimAfter } = yield* stopWithJobInFlight(
        blockedRun(),
        takeOverDaemonLock,
      );

      assert.isTrue(jobStopped);
      assert.isNotNull(claimBefore);
      assert.deepStrictEqual(claimAfter, claimBefore);
    }),
  );

  it.effect("stops its job and releases its Claim when the daemon stops with its lock", () =>
    Effect.gen(function* () {
      const { jobStopped, claimAfter } = yield* stopWithJobInFlight(blockedRun(), Fiber.interrupt);

      assert.isTrue(jobStopped);
      assert.isNull(claimAfter);
    }),
  );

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
        assert.deepStrictEqual(yield* freedClaimLines(), [
          { item: keyOf(crashedIssue), operation: triage, claimedAtMillis: 0, found: "boot" },
        ]);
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

  it.effect("frees and reports a Claim that no job holds on the second heartbeat that finds it", () =>
    Effect.gen(function* () {
      const coordination = yield* Coordination;
      yield* startHeartbeats();
      yield* claimCrashedIssue();
      const afterOneTick = (yield* coordination.read(crashedIssue)).claim;

      yield* TestClock.adjust("1 minute");

      const view = yield* coordination.read(crashedIssue);
      assert.deepStrictEqual(
        {
          afterOneTick: afterOneTick?.claimedAtMillis,
          claim: view.claim,
          gate: view.gate(triage)._tag,
          lines: yield* freedClaimLines(),
          freed: (yield* Metric.value(Metric.withAttributes(claimsFreed, { found: "heartbeat" }))).count,
        },
        {
          afterOneTick: 1000,
          claim: null,
          gate: "Open",
          lines: [
            { item: keyOf(crashedIssue), operation: triage, claimedAtMillis: 1000, found: "heartbeat" },
          ],
          freed: 1,
        },
      );
    }).pipe(
      Effect.provide(Layer.merge(testLayer(), LogProbe.captureLayer)),
      Effect.scoped,
      Effect.provideService(Metric.MetricRegistry, new Map()),
    ),
  );

  it.effect("keeps the Claim of a job in flight across heartbeats", () => keepsJobClaim(blockedRun()));

  it.effect("keeps a Claim of a different claimant across heartbeats", () =>
    Effect.gen(function* () {
      yield* startHeartbeats();
      yield* claimCrashedIssueAs("someone-else");

      yield* TestClock.adjust("3 minutes");

      assert.strictEqual((yield* (yield* Coordination).read(crashedIssue)).claim?.by, "someone-else");
    }).pipe(Effect.provide(testLayer()), Effect.scoped),
  );

  it.effect("frees no Claim on a heartbeat while the Scheduler drains", () =>
    Effect.gen(function* () {
      yield* startHeartbeats();
      yield* (yield* Scheduler).drain({ graceMillis: 0, abort: Deferred.await(Deferred.makeUnsafe<void>()) });
      yield* claimCrashedIssue();

      yield* TestClock.adjust("3 minutes");

      assert.isTrue((yield* (yield* Coordination).read(crashedIssue)).claimedByUs);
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
