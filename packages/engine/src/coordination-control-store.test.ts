import {
  BranchName,
  Cause,
  keyOf,
  LineageId,
  ParkReason,
  StackedOn,
  WorkflowId,
  WorkItemId,
  WorkItemRef,
  WorkspaceId,
} from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Result from "effect/Result";
import * as TestClock from "effect/testing/TestClock";

import { bootControlStoreLayer, controlStoreClientLayer } from "./control-store";
import { CoordinationGate } from "./coordination";
import { verifyCoordinationContract } from "./coordination-contract";
import { makeControlStoreCoordination } from "./coordination-control-store";
import { StackSelection } from "./stack-selection";
import { event, subscription } from "./triggers/trigger-observation-fixtures";
import { makeControlStoreTriggerObservationStore } from "./triggers/trigger-observation-store";

const item = WorkItemRef.cases.SlackMessage.make({ team: "T1", channel: "C1", ts: "1234.5" });
const issue = WorkItemRef.cases.Issue.make({
  workspace: WorkspaceId.make("workspace"),
  id: WorkItemId.make("#1"),
});
const operation = { workflow: "workflow", operation: "operate" };
const lineage = { root: LineageId.make(keyOf(item)), parent: null, hop: 0 };
const actedAdmission = {
  event: { ...event, key: item, revision: "message:1" },
  subscription: { ...subscription, workflow: WorkflowId.make(operation.workflow) },
  lineage,
};

const otherWorkspaceIssue = WorkItemRef.cases.Issue.make({
  workspace: WorkspaceId.make("other"),
  id: WorkItemId.make("#2"),
});
const lineageOf = (ref: WorkItemRef) => ({ root: LineageId.make(keyOf(ref)), parent: null, hop: 0 });
const stackedOn = (pullRequest: number) =>
  StackedOn.make({ pullRequest, headBranch: BranchName.make(`${pullRequest}-below`), stack: 9 });
const top = (pullRequest: number) =>
  StackSelection.cases.StackedOn.make({ pullRequest, headBranch: `${pullRequest}-below`, stack: 9 });

type StoreCoordination = Effect.Success<typeof makeControlStoreCoordination>;

const temporaryStorePath = Effect.fn("coordination-control-store.test.temporaryStorePath")(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-stacked-on-" });
  return path.join(directory, "control.db");
});

const observeAndClaim = (coordination: StoreCoordination, ref: WorkItemRef, below?: StackSelection) =>
  coordination
    .observe(ref, "issue:1", Cause.cases.Unknown.make({}))
    .pipe(
      Effect.andThen(coordination.claim(ref, { operation, lineage: lineageOf(ref), stackSelection: below })),
    );

const claimAfterObserving = Effect.fn("coordination-control-store.test.claimAfterObserving")(function* (
  coordination: StoreCoordination,
  below: StackSelection,
) {
  yield* coordination.observe(issue, "issue:1", Cause.cases.Unknown.make({}));
  const claimed = yield* coordination
    .claim(issue, { operation, lineage: lineageOf(issue), stackSelection: below })
    .pipe(Effect.result);
  return { claimed, view: yield* coordination.read(issue) };
});

const recordAfterLaterClaims = Effect.fn("coordination-control-store.test.recordAfterLaterClaims")(function* (
  coordination: StoreCoordination,
) {
  const afterRestart = yield* coordination.read(issue);
  if (afterRestart.claim === null) return yield* Effect.die("expected the Claim");
  yield* coordination.release(issue, afterRestart.claim);
  yield* TestClock.setTime(1);
  yield* coordination.recordStackedOnClosed(issue, 4);
  yield* coordination.recordStackedOnMerged(issue, 4, 7);
  const afterClose = yield* coordination.stackedOnIn(WorkspaceId.make("workspace"));
  yield* TestClock.setTime(2);
  const same = yield* coordination.claim(issue, {
    operation,
    lineage: lineageOf(issue),
    stackSelection: top(4),
  });
  const afterSame = yield* coordination.stackedOnIn(WorkspaceId.make("workspace"));
  yield* coordination.release(issue, same);
  const different = yield* coordination.claim(issue, {
    operation,
    lineage: lineageOf(issue),
    stackSelection: top(5),
  });
  const afterDifferent = yield* coordination.stackedOnIn(WorkspaceId.make("workspace"));
  yield* coordination.release(issue, different);
  yield* TestClock.setTime(3);
  const none = yield* coordination.claim(issue, { operation, lineage: lineageOf(issue) });
  const afterNone = yield* coordination.stackedOnIn(WorkspaceId.make("workspace"));
  yield* coordination.release(issue, none);
  const waiting = yield* coordination.claim(issue, {
    operation,
    lineage: lineageOf(issue),
    stackSelection: StackSelection.cases.Wait.make({ reason: "blockers unread" }),
  });
  const afterWait = yield* coordination.stackedOnIn(WorkspaceId.make("workspace"));
  yield* coordination.release(issue, waiting);
  yield* coordination.claim(issue, {
    operation,
    lineage: lineageOf(issue),
    stackSelection: StackSelection.cases.BaseBranch.make({ branch: "main" }),
  });
  const afterBaseBranch = yield* coordination.stackedOnIn(WorkspaceId.make("workspace"));
  return [afterClose, afterSame, afterDifferent, afterNone, afterWait, afterBaseBranch];
});

const withCoordination = <A, E, R>(
  storePath: string,
  use: (coordination: StoreCoordination) => Effect.Effect<A, E, R>,
) =>
  Effect.flatMap(makeControlStoreCoordination, use).pipe(
    Effect.provide(bootControlStoreLayer(storePath, { backupDirectory: `${storePath}.backups` })),
  );

const duplicateAndStaleClaims = Effect.fn("coordination-control-store.test.duplicateAndStaleClaims")(
  function* (coordination: StoreCoordination) {
    yield* coordination.observe(item, "message:1", Cause.cases.Unknown.make({}));
    const claim = yield* coordination.claim(item, { operation, lineage });
    const duplicate = yield* Effect.result(coordination.claim(item, { operation, lineage }));
    yield* coordination.release(item, claim);
    yield* TestClock.setTime(1);
    yield* coordination.claim(item, { operation, lineage });
    const stale = yield* Effect.result(coordination.release(item, claim));
    return { duplicate, stale };
  },
);

layer(NodeServices.layer)((it) => {
  it.effect("coordinates tracker issues in the Control store", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-issue-coordination-" });
      yield* withCoordination(path.join(directory, "control.db"), (coordination) =>
        coordination.observe(issue, "issue:1", Cause.cases.Unknown.make({})).pipe(
          Effect.andThen(coordination.read(issue)),
          Effect.tap((view) =>
            Effect.sync(() => {
              assert.deepStrictEqual(view.revision, { observed: "issue:1", processed: {} });
            }),
          ),
        ),
      );
    }),
  );

  it.effect("satisfies the shared coordination contract", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-coordination-" });
      yield* withCoordination(path.join(directory, "control.db"), (coordination) =>
        coordination
          .observe(item, "message:1", Cause.cases.Unknown.make({}))
          .pipe(Effect.andThen(verifyCoordinationContract(coordination, item))),
      );
    }),
  );

  it.effect("persists the coordination contract across a Control store restart", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-coordination-" });
      const storePath = path.join(directory, "control.db");

      const claim = yield* withCoordination(storePath, (coordination) =>
        coordination.observe(item, "message:1", Cause.cases.Unknown.make({})).pipe(
          Effect.andThen(TestClock.setTime(10)),
          Effect.andThen(coordination.claim(item, { operation, lineage })),
          Effect.tap(() => TestClock.setTime(20)),
          Effect.tap(() => coordination.recordAttempt(item, { operation, outcome: "failed", lineage })),
          Effect.tap(() => TestClock.setTime(30)),
          Effect.tap(() => coordination.handBack(item, { by: "person", note: "try again" })),
        ),
      );

      yield* withCoordination(storePath, (coordination) =>
        coordination.read(item).pipe(
          Effect.tap((view) =>
            Effect.sync(() => {
              assert.deepStrictEqual(view.claim, claim);
              assert.strictEqual(view.barrierAtMillis, 30);
              assert.strictEqual(view.counters(operation).consecutiveFailures, 0);
            }),
          ),
          Effect.andThen(coordination.release(item, claim)),
          Effect.andThen(makeControlStoreTriggerObservationStore),
          Effect.tap((store) => store.putAll([actedAdmission])),
          Effect.flatMap((store) => store.complete(actedAdmission, "acted")),
          Effect.andThen(coordination.read(item)),
          Effect.tap((view) =>
            Effect.sync(() => {
              assert.isNull(view.claim);
              assert.deepStrictEqual(view.revision, {
                observed: "message:1",
                processed: { [operation.workflow]: "message:1" },
              });
              assert.strictEqual(view.gate(operation)._tag, "Quiet");
            }),
          ),
        ),
      );
    }),
  );

  it.effect("decodes a stored WorktreeBlocked park after a Control store restart", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-coordination-" });
      const storePath = path.join(directory, "control.db");
      const reason = ParkReason.cases.WorktreeBlocked.make({
        reason: "operation-in-progress",
        branch: "947",
        path: "/worktrees/947",
        operation: "merge",
        unmergedPaths: ["src/a.ts", "src/b.ts"],
      });

      yield* withCoordination(storePath, (coordination) =>
        coordination
          .observe(item, "message:1", Cause.cases.Unknown.make({}))
          .pipe(Effect.andThen(coordination.park(item, reason, operation))),
      );

      const gate = yield* withCoordination(storePath, (coordination) =>
        coordination.read(item).pipe(Effect.map((view) => view.gate(operation))),
      );
      assert.deepStrictEqual(gate, CoordinationGate.Parked({ reason }));
    }),
  );

  it.effect("rejects duplicate claims and stale releases", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-coordination-" });

      const { duplicate, stale } = yield* withCoordination(
        path.join(directory, "control.db"),
        duplicateAndStaleClaims,
      );
      assert.isTrue(Result.isFailure(duplicate) && duplicate.failure.reason === "claim-held");
      assert.isTrue(Result.isFailure(stale) && stale.failure.reason === "stale-claim");
    }),
  );

  it.effect(
    "replaces the stackedOn of an item with a later Claim's top, keeps it without a top, and removes it for the base branch",
    () =>
      Effect.gen(function* () {
        const storePath = yield* temporaryStorePath();
        yield* withCoordination(storePath, (coordination) => observeAndClaim(coordination, issue, top(4)));
        const later = yield* withCoordination(storePath, recordAfterLaterClaims);

        assert.deepStrictEqual(later, [
          [{ item: issue, stackedOn: stackedOn(4), closedAtMillis: 1, mergedAtMillis: 7 }],
          [{ item: issue, stackedOn: stackedOn(4), closedAtMillis: 1, mergedAtMillis: 7 }],
          [{ item: issue, stackedOn: stackedOn(5), closedAtMillis: null, mergedAtMillis: null }],
          [{ item: issue, stackedOn: stackedOn(5), closedAtMillis: null, mergedAtMillis: null }],
          [{ item: issue, stackedOn: stackedOn(5), closedAtMillis: null, mergedAtMillis: null }],
          [],
        ]);
      }),
  );

  it.effect("reads no stackedOn after a Claim without one, while another item has one", () =>
    Effect.gen(function* () {
      const view = yield* withCoordination(yield* temporaryStorePath(), (coordination) =>
        observeAndClaim(coordination, otherWorkspaceIssue, top(5)).pipe(
          Effect.andThen(observeAndClaim(coordination, issue)),
          Effect.andThen(coordination.read(issue)),
        ),
      );
      assert.isNull(view.stackedOn);
    }),
  );

  it.effect("reads the stackedOn records of one Workspace", () =>
    Effect.gen(function* () {
      const records = yield* withCoordination(yield* temporaryStorePath(), (coordination) =>
        observeAndClaim(coordination, issue, top(4)).pipe(
          Effect.andThen(observeAndClaim(coordination, otherWorkspaceIssue, top(5))),
          Effect.andThen(coordination.stackedOnIn(WorkspaceId.make("workspace"))),
        ),
      );
      assert.deepStrictEqual(records, [
        { item: issue, stackedOn: stackedOn(4), closedAtMillis: null, mergedAtMillis: null },
      ]);
    }),
  );

  it.effect("records neither the Claim nor its stackedOn when the stackedOn cannot be stored", () =>
    Effect.gen(function* () {
      const invalid = StackSelection.cases.StackedOn.make(
        { pullRequest: 0, headBranch: "0-below", stack: null },
        { disableChecks: true },
      );
      const { claimed, view } = yield* withCoordination(yield* temporaryStorePath(), (coordination) =>
        claimAfterObserving(coordination, invalid),
      );
      assert.isTrue(Result.isFailure(claimed) && claimed.failure.reason === "unavailable");
      assert.isNull(view.claim);
    }),
  );

  it.effect("fails closed when the Control store is unavailable", () =>
    Effect.gen(function* () {
      const coordination = yield* makeControlStoreCoordination;
      const result = yield* Effect.result(coordination.read(item));
      assert.isTrue(Result.isFailure(result) && result.failure.reason === "unavailable");
    }).pipe(Effect.provide(controlStoreClientLayer(":memory:")), Effect.scoped),
  );
});
