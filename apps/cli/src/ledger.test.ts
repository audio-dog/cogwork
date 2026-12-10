import { DatabaseSync } from "node:sqlite";

import { SessionId, WorkItemId } from "@cogwork/contracts";
import { RunLedger } from "@cogwork/engine";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, layer } from "@effect/vitest";
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Logger from "effect/Logger";
import * as Metric from "effect/Metric";
import * as Path from "effect/Path";
import * as References from "effect/References";
import * as SqlClient from "effect/sql/SqlClient";
import * as Stream from "effect/Stream";

import { runLedgerAppendDuration } from "./ledger";
import {
  bareResolveItem,
  bootedLedgerLayer,
  branchName,
  insertRunsBulk,
  LedgerLogProbe,
  missingResolveItem,
  replacementSession,
  record,
  resolveItem,
  resolveOther,
  runId,
  runPlan,
  session,
  sessionRecord,
  TestStorePath,
  triageWorkflow,
  workspace,
} from "./ledger-fixtures";

const writeStore = (storePath: string, write: (sqlite: DatabaseSync) => void) =>
  Effect.sync(() => new DatabaseSync(storePath)).pipe(
    Effect.acquireDisposable,
    Effect.flatMap((sqlite) =>
      Effect.try({
        try: () => write(sqlite),
        catch: (cause) => new Cause.UnknownError(cause, "the ledger store statement failed"),
      }),
    ),
  );

describe("sqlite RunLedger", () => {
  layer(
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const dir = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-ledger-" });
      const storePath = path.join(dir, "control.db");
      return Layer.mergeAll(
        bootedLedgerLayer(storePath),
        Layer.succeed(TestStorePath, storePath),
        LedgerLogProbe.captureLayer,
      );
    }).pipe(Layer.unwrap, Layer.provide(NodeServices.layer)),
  )((it) => {
    it.effect("persists one immutable Plan when accepting a Run", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger.CoreRunLedger;
        const accepted = yield* runPlan("accepted");
        yield* ledger.acceptRun(record("accepted", 1000), accepted);

        assert.deepStrictEqual(yield* ledger.getRunPlan(accepted.id), accepted);
        const error = yield* Effect.flip(
          ledger.acceptRun(record("accepted", 2000), yield* runPlan("accepted", "Changed")),
        );
        assert.strictEqual(error._tag, "RunLedgerError");
        assert.isFalse(error.retryable);
        assert.deepStrictEqual(yield* ledger.getRunPlan(accepted.id), accepted);
      }),
    );

    it.effect("logs successful Run persistence transitions once", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger.CoreRunLedger;
        const logs = yield* LedgerLogProbe;
        const before = (yield* logs.entries).length;
        const id = runId("logged-sqlite-transitions");
        yield* ledger.acceptRun(record(id, 1000), yield* runPlan(id));
        yield* ledger.appendEvent(id, {
          seq: 0,
          type: "RUN_STARTED",
          name: null,
          data: "{}",
          atMillis: 1001,
        });
        yield* ledger.updateRun(id, {
          status: "succeeded",
          usage: null,
          endedAtMillis: 2000,
        });

        assert.deepStrictEqual((yield* logs.entries).slice(before), [
          ["accepted Run", { harness: "cursor", branch: null }],
          ["appended Run event", { seq: 0 }],
          ["settled Run", { status: "succeeded" }],
        ]);
      }),
    );

    it.effect("marks store write failures retryable", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger.CoreRunLedger;
        const storePath = yield* TestStorePath;
        const plan = yield* runPlan("locked");

        const error = yield* writeStore(storePath, (sqlite) => sqlite.exec("BEGIN EXCLUSIVE")).pipe(
          Effect.andThen(() => Effect.flip(ledger.acceptRun(record("locked", 1000), plan))),
          Effect.scoped,
        );

        assert.strictEqual(error._tag, "RunLedgerError");
        assert.isTrue(error.retryable);
      }),
    );

    it.effect("persists a run and reports its event count and history state", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger.CoreRunLedger;
        const id = runId("happy-1");
        yield* ledger.insertRun(record("happy-1", 1000, { session }));
        assert.isNull(yield* ledger.latestSeq(id));
        const before = (yield* Metric.value(runLedgerAppendDuration)).count;
        yield* ledger.appendEvent(id, {
          seq: 1,
          type: "TEXT_MESSAGE_CONTENT",
          name: null,
          data: '{"delta":"hi"}',
          atMillis: 1002,
        });
        yield* ledger.appendEvent(id, {
          seq: 0,
          type: "RUN_STARTED",
          name: null,
          data: "{}",
          atMillis: 1001,
        });
        assert.strictEqual((yield* Metric.value(runLedgerAppendDuration)).count, before + 2);
        yield* ledger.setRunSession(id, replacementSession);
        yield* ledger.updateRun(id, {
          status: "succeeded",
          usage: { inputTokens: 5, outputTokens: 2, totalTokens: 7 },
          endedAtMillis: 2000,
        });

        assert.strictEqual(yield* ledger.latestSeq(id), 1);

        const summaries = yield* ledger.listRuns(10);
        const storedSummary = yield* ledger.getRunSummary(id);
        const summary = summaries.find((row) => row.id === id);
        assert.isDefined(summary);
        assert.strictEqual(storedSummary?.eventCount, 2);
        assert.isNull(storedSummary?.eventsPrunedAtMillis);
        assert.strictEqual(summary?.status, "succeeded");
        assert.strictEqual(summary?.eventCount, 2);
        assert.strictEqual(summary?.session, "sess-replaced");
        assert.deepStrictEqual(summary?.usage, {
          inputTokens: 5,
          outputTokens: 2,
          totalTokens: 7,
        });

        const events = yield* ledger.events(id).pipe(Stream.runCollect);
        assert.deepStrictEqual(
          events.map((event) => event.seq),
          [0, 1],
        );
        assert.deepStrictEqual(
          events.map((event) => event.type),
          ["RUN_STARTED", "TEXT_MESSAGE_CONTENT"],
        );

        const storePath = yield* TestStorePath;
        yield* writeStore(storePath, (sqlite) =>
          sqlite.prepare("UPDATE runs SET events_pruned_at = 3000 WHERE id = ?").run(id),
        ).pipe(Effect.scoped);
        assert.strictEqual((yield* ledger.getRunSummary(id))?.eventsPrunedAtMillis, 3000);
      }),
    );

    it.effect("pages event reads by UTF-8 payload bytes", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger.CoreRunLedger;
        const id = runId("byte-pages");
        const data = "é".repeat(300_000);
        yield* ledger.insertRun(record(id, 1000));
        yield* Effect.forEach(
          [0, 1],
          (seq) =>
            ledger.appendEvent(id, {
              seq,
              type: "CUSTOM",
              name: null,
              data,
              atMillis: 1001 + seq,
            }),
          { concurrency: 1 },
        );

        const chunks = yield* ledger.events(id).pipe(Stream.chunks, Stream.runCollect);

        assert.deepStrictEqual(
          chunks.map((chunk) => chunk.length),
          [1, 1],
        );
      }),
    );

    it.effect("warns with the operation and row id before ignoring corrupt stored values", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger.CoreRunLedger;
        const storePath = yield* TestStorePath;
        const run = runId("corrupt-run");
        const plan = runId("corrupt-plan");
        const sessionReference = runId("corrupt-session-reference");
        yield* ledger.insertRun(record(run, 1000));
        yield* ledger.acceptRun(record(plan, 2000), yield* runPlan(plan));
        yield* ledger.insertRun(
          record(sessionReference, 3000, { branch: branchName("corrupt-session-branch"), session }),
        );
        yield* writeStore(storePath, (sqlite) => {
          sqlite.prepare("UPDATE runs SET status = 'unknown' WHERE id = ?").run(run);
          sqlite.prepare("UPDATE run_plans SET plan = '' WHERE run_id = ?").run(plan);
          sqlite.prepare("UPDATE runs SET session = '' WHERE id = ?").run(sessionReference);
        }).pipe(Effect.scoped);
        const logs: Array<{
          readonly message: unknown;
          readonly annotations: (typeof References.CurrentLogAnnotations)["Service"];
        }> = [];
        const logger = Logger.make<unknown, void>(({ fiber, message }) => {
          logs.push({ message, annotations: fiber.getRef(References.CurrentLogAnnotations) });
        });

        const [storedRun, storedPlan, storedSession] = yield* Effect.all(
          [
            ledger.getRun(run),
            ledger.getRunPlan(plan),
            ledger.sessionForBranch(workspace, branchName("corrupt-session-branch")),
          ],
          { concurrency: 1 },
        ).pipe(Effect.withLogger(logger));
        assert.isNull(storedRun);
        assert.isNull(storedPlan);
        assert.isNull(storedSession);

        const warnings = logs.flatMap(({ message, annotations }) =>
          String(message).includes("stored row decode failed") ? [annotations] : [],
        );
        assert.deepStrictEqual(warnings, [
          { operation: "getRun", rowId: run },
          { operation: "getRunPlan", rowId: plan },
          { operation: "sessionForBranch", rowId: sessionReference },
        ]);
      }),
    );

    it.effect("orders runs newest first", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger.CoreRunLedger;
        yield* ledger.insertRun(record("order-older", 1000));
        yield* ledger.insertRun(record("order-newer", 5000));
        const summaries = yield* ledger.listRuns(10);
        const ids = summaries
          .map((summary) => summary.id)
          .filter((id) => id === "order-older" || id === "order-newer");
        assert.deepStrictEqual(ids, ["order-newer", "order-older"]);
      }),
    );

    it.effect("counts the Runs that launched at or after a time, and no declined launch", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger.CoreRunLedger;
        const since = 9_000_000_000_000;
        yield* ledger.insertRun(record("launched-before", since - 1));
        yield* ledger.insertRun(record("launched-at", since));
        yield* ledger.insertRun(record("launched-failed", since + 500, { status: "failed" }));
        yield* ledger.insertRun(record("pull-request-declined", since + 800, { status: "declined" }));
        yield* ledger.insertRun(
          record("launch-declined", since + 1000, { status: "declined", usage: { totalTokens: 0 } }),
        );

        assert.strictEqual(yield* ledger.launchedRunsSince(since), 3);
      }),
    );

    it.effect("reports only running runs, newest first, with their event counts", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger.CoreRunLedger;
        yield* ledger.insertRun(record("run-older", 1000));
        yield* ledger.insertRun(record("run-newer", 3000));
        yield* ledger.insertRun(record("run-done", 2000));
        yield* ledger.updateRun(runId("run-done"), {
          status: "succeeded",
          usage: null,
          endedAtMillis: 2500,
        });
        yield* ledger.appendEvent(runId("run-newer"), {
          seq: 0,
          type: "RUN_STARTED",
          name: null,
          data: "{}",
          atMillis: 3001,
        });

        const running = yield* ledger.runningRuns;
        const ids = running
          .map((run) => run.id)
          .filter((id) => id === "run-older" || id === "run-newer" || id === "run-done");
        assert.deepStrictEqual(ids, ["run-newer", "run-older"]);
        assert.strictEqual(running.find((run) => run.id === "run-newer")?.eventCount, 1);
      }),
    );

    it.effect("collapses absent token usage fields to omitted keys", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger.CoreRunLedger;
        const id = runId("usage-partial");
        yield* ledger.insertRun(record("usage-partial", 9000));
        yield* ledger.updateRun(id, {
          status: "succeeded",
          usage: { inputTokens: 5 },
          endedAtMillis: 9100,
        });

        const summaries = yield* ledger.listRuns(10);
        const summary = summaries.find((row) => row.id === id);
        assert.isDefined(summary);
        assert.deepStrictEqual(summary?.usage, { inputTokens: 5 });
      }),
    );

    it.effect("round-trips a Run's subject and Workflow and keeps them absent when none was given", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger.CoreRunLedger;
        const subject = { title: "Fix login", url: "https://github.com/acme/web/issues/7" };
        yield* ledger.insertRun(record("subject-titled", 9200, { subject, workflow: triageWorkflow }));
        yield* ledger.insertRun(record("subject-absent", 9300));

        const summaries = yield* ledger.listRuns(10);
        const titled = summaries.find((row) => row.id === runId("subject-titled"));
        const absent = summaries.find((row) => row.id === runId("subject-absent")) ?? {};
        assert.deepStrictEqual(titled?.subject, subject);
        assert.strictEqual(titled?.workflow, triageWorkflow);
        assert.isFalse("subject" in absent);
        assert.isFalse("workflow" in absent);
      }),
    );

    it.effect("round-trips the estimated flag on a best-guess usage", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger.CoreRunLedger;
        const id = runId("usage-estimated");
        yield* ledger.insertRun(record("usage-estimated", 9500));
        yield* ledger.updateRun(id, {
          status: "succeeded",
          usage: { inputTokens: 12, outputTokens: 3, totalTokens: 15, estimated: true },
          endedAtMillis: 9600,
        });

        const summaries = yield* ledger.listRuns(10);
        const summary = summaries.find((row) => row.id === id);
        assert.isDefined(summary);
        assert.deepStrictEqual(summary?.usage, {
          inputTokens: 12,
          outputTokens: 3,
          totalTokens: 15,
          estimated: true,
        });
      }),
    );

    it.effect("resolves a watch target by work item, running-first, past the recent-runs window", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger.CoreRunLedger;
        const storePath = yield* TestStorePath;
        yield* ledger.insertRun(
          record("resolve-old-done", 1000, {
            workItem: resolveItem,
            status: "succeeded",
            endedAtMillis: 1500,
          }),
        );
        yield* ledger.insertRun(record("resolve-running", 2000, { workItem: resolveItem }));
        yield* insertRunsBulk(
          storePath,
          Array.from({ length: 60 }, (_, index) =>
            record(`resolve-other-${index}`, 3000 + index, {
              workItem: resolveOther,
              status: "succeeded",
              endedAtMillis: 3001 + index,
            }),
          ),
        );

        const byHash = yield* ledger.resolveWatchTarget(resolveItem);
        const byBare = yield* ledger.resolveWatchTarget(bareResolveItem);
        assert.strictEqual(byHash?.id, "resolve-running");
        assert.strictEqual(byBare?.id, "resolve-running");
      }),
    );

    it.effect("resolves nothing for a work item that has never run", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger.CoreRunLedger;
        assert.isNull(yield* ledger.resolveWatchTarget(missingResolveItem));
      }),
    );

    it.effect(
      "deletes an item's Runs, Run plans, Run events, and unshared Sessions and keeps other items",
      () =>
        Effect.gen(function* () {
          const ledger = yield* RunLedger.CoreRunLedger;
          const startedOver = WorkItemId.make("#505");
          const kept = WorkItemId.make("#606");
          const ownSession = SessionId.make("sess-start-over-own");
          const sharedSession = SessionId.make("sess-start-over-shared");
          const event = { seq: 0, type: "RUN_STARTED", name: null, data: "{}", atMillis: 1001 };
          yield* ledger.insertSession(sessionRecord({ id: ownSession }));
          yield* ledger.insertSession(sessionRecord({ id: sharedSession }));
          yield* ledger.acceptRun(
            record("start-over-own", 1000, { workItem: startedOver, session: ownSession }),
            yield* runPlan("start-over-own"),
          );
          yield* ledger.acceptRun(
            record("start-over-shared", 1100, { workItem: startedOver, session: sharedSession }),
            yield* runPlan("start-over-shared"),
          );
          yield* ledger.appendEvent(runId("start-over-own"), event);
          yield* ledger.acceptRun(
            record("start-over-kept", 1200, { workItem: kept, session: sharedSession }),
            yield* runPlan("start-over-kept"),
          );
          yield* ledger.appendEvent(runId("start-over-kept"), event);

          assert.strictEqual((yield* ledger.runsForItem(workspace, startedOver)).length, 2);
          yield* ledger.deleteRunsForItem(workspace, startedOver);

          assert.deepStrictEqual(yield* ledger.runsForItem(workspace, startedOver), []);
          assert.isNull(yield* ledger.getRunPlan(runId("start-over-own")));
          assert.deepStrictEqual(yield* ledger.events(runId("start-over-own")).pipe(Stream.runCollect), []);
          assert.isNull(yield* ledger.getSession(ownSession));
          assert.deepStrictEqual(
            (yield* ledger.runsForItem(workspace, kept)).map((run) => run.id),
            [runId("start-over-kept")],
          );
          assert.isNotNull(yield* ledger.getRunPlan(runId("start-over-kept")));
          assert.strictEqual(
            (yield* ledger.events(runId("start-over-kept")).pipe(Stream.runCollect)).length,
            1,
          );
          assert.isNotNull(yield* ledger.getSession(sharedSession));
        }),
    );
  });
});

describe("sqlite RunLedger on a read-only Control store connection", () => {
  layer(
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const dir = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-ledger-" });
      return bootedLedgerLayer(path.join(dir, "control.db"));
    }).pipe(Layer.unwrap, Layer.provide(NodeServices.layer)),
  )((it) => {
    it.effect("settles no Run, this daemon's or a newer daemon's", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger.CoreRunLedger;
        yield* ledger.insertRun(record("this-daemon", 4000));
        yield* ledger.insertRun(record("new-daemon", 6000));
        yield* (yield* SqlClient.SqlClient)`PRAGMA query_only = ON`;

        const settled = yield* ledger.interruptRunning(4000, 7000);

        const statuses = yield* Effect.forEach(
          ["this-daemon", "new-daemon"],
          (id) => Effect.map(ledger.getRun(runId(id)), (run) => [run?.status, run?.endedAtMillis]),
          { concurrency: 1 },
        );
        assert.deepStrictEqual(
          { settled, statuses },
          {
            settled: [],
            statuses: [
              ["running", null],
              ["running", null],
            ],
          },
        );
      }),
    );
  });
});
