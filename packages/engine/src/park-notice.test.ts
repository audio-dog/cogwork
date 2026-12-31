import { Cause, ParkReason, WorkItemId, WorkItemRef, WorkspaceConfig, WorkspaceId } from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { TestClock } from "effect/testing";

import { makeControlStoreCoordination } from "./coordination-control-store";
import { IssueTracker, makeEmpty } from "./issue-tracker/issue-tracker";
import { withParkNotices } from "./park-notice";
import { readOnlyRegistry, WorkspaceRegistry } from "./registry-service";
import { temporaryControlStoreLayer } from "./testing/temporary-control-store";

interface PostedComment {
  readonly workspace: string;
  readonly item: string;
  readonly body: string;
}

class TrackerWrite extends Context.Service<TrackerWrite, Deferred.Deferred<PostedComment>>()(
  "@cogwork/engine/park-notice.test/TrackerWrite",
) {}

const workspace = WorkspaceId.make("cogwork");
const issue = WorkItemRef.cases.Issue.make({ workspace, id: WorkItemId.make("#901") });
const operation = { workflow: "implement", operation: "operation" };

const registry = Layer.effect(
  WorkspaceRegistry,
  Schema.decodeEffect(WorkspaceConfig)({
    id: workspace,
    displayName: "Test workspace",
    checkoutPath: "/cogwork",
    issueTracker: { type: "github" },
  }).pipe(
    Effect.map((config) =>
      readOnlyRegistry({
        workspaces: [{ source: "test", contributions: [], config }],
        failures: [],
      }),
    ),
  ),
);

const tracker = (write: Effect.Effect<void>) =>
  Layer.effect(
    IssueTracker,
    Effect.gen(function* () {
      const empty = yield* makeEmpty;
      const posted = yield* TrackerWrite;
      return {
        ...empty,
        commentIssue: (binding, item, body) =>
          Deferred.succeed(posted, { workspace: binding.config.id, item, body }).pipe(Effect.andThen(write)),
      };
    }),
  ).pipe(Layer.provideMerge(Layer.effect(TrackerWrite, Deferred.make<PostedComment>())));

const openTrackerWrite = () => Deferred.make<void>().pipe(Effect.flatMap(Deferred.await));

const environment = (write: Effect.Effect<void>) =>
  Layer.mergeAll(tracker(write), registry, temporaryControlStoreLayer).pipe(
    Layer.provideMerge(NodeServices.layer),
  );

const park = (reason: ParkReason) =>
  Effect.gen(function* () {
    yield* TestClock.setTime(1);
    const coordination = yield* withParkNotices(makeControlStoreCoordination);
    yield* coordination.observe(issue, "issue:901", Cause.cases.Unknown.make({}));
    const view = yield* coordination.park(issue, reason, operation);
    return { gate: view.gate(operation)._tag, posted: yield* Deferred.await(yield* TrackerWrite) };
  });

it.effect("posts the park reason and the way to continue on the parked issue", () =>
  Effect.gen(function* () {
    const { gate, posted } = yield* park(
      ParkReason.cases.Stuck.make({ summary: "The gate commands were refused." }),
    );

    assert.strictEqual(gate, "Parked");
    assert.deepStrictEqual({ workspace: posted.workspace, item: posted.item }, { workspace, item: "#901" });
    assert.include(posted.body, "The gate commands were refused.");
    assert.include(posted.body, "select **Hand back**");
  }).pipe(Effect.provide(environment(Effect.void))),
);

it.effect("returns the park while the issue tracker write is still open", () =>
  Effect.gen(function* () {
    const { gate } = yield* park(ParkReason.cases.Stuck.make({ summary: "The gate commands were refused." }));

    assert.strictEqual(gate, "Parked");
  }).pipe(Effect.provide(environment(openTrackerWrite()))),
);

const rawFailure = "fatal: unable to access /Users/someone/.local/bin/agent";

const parksWithRawFailure: ReadonlyArray<ParkReason> = [
  ParkReason.cases.Exhausted.make({ reason: `Cause(HarnessError: ${rawFailure})` }),
  ParkReason.cases.WriteFailed.make({ step: "github.open-pull-request", error: rawFailure }),
  ParkReason.cases.Cancelled.make({ note: rawFailure }),
];

parksWithRawFailure.map((reason) =>
  it.effect(`keeps the raw failure off the issue for the ${reason._tag} park`, () =>
    Effect.gen(function* () {
      const { posted } = yield* park(reason);

      assert.notInclude(posted.body, "/Users/someone");
      assert.include(posted.body, "under **Attention**");
    }).pipe(Effect.provide(environment(Effect.void))),
  ),
);

it.effect(
  "names the branch and the operation but keeps the worktree path off the issue for a WorktreeBlocked park",
  () =>
    Effect.gen(function* () {
      const { posted } = yield* park(
        ParkReason.cases.WorktreeBlocked.make({
          reason: "operation-in-progress",
          branch: "947",
          path: "/Users/someone/worktrees/947",
          operation: "merge",
          unmergedPaths: ["src/a.ts"],
        }),
      );

      assert.include(posted.body, "Branch 947 has a merge in progress in its worktree. Finish or abort it.");
      assert.notInclude(posted.body, "/Users/someone");
    }).pipe(Effect.provide(environment(Effect.void))),
);
