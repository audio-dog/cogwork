import {
  WorkflowEdit,
  WorkflowEditRefused,
  WorkflowNodeId,
  WorkflowNotFound,
  WorkflowPublishRefused,
  WorkflowSwitchRefused,
  WorkflowUnreadable,
} from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Cause from "effect/Cause";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Ref from "effect/Ref";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import * as DaemonEventBus from "./daemon-event-bus";
import { Workflows } from "./workflow";
import {
  corruptStoredRow,
  document,
  incompleteDocument,
  temporaryStore,
  testLayer,
  withWorkflows,
} from "./workflow-fixtures";
import * as MachineReadinessSource from "./workflow-machine-readiness";

const trigger = document.triggers[0];
if (!trigger) throw new Error("missing test Trigger");
const operation = document.operations[0];
if (!operation) throw new Error("missing test Operation");

interface DisconnectedPublish {
  readonly storePath: string;
  readonly started: Deferred.Deferred<void>;
  readonly release: Deferred.Deferred<void>;
  readonly published: Ref.Ref<number>;
}

const heldPublish = ({ started, release, published }: DisconnectedPublish) =>
  Deferred.succeed(started, undefined).pipe(
    Effect.andThen(Deferred.await(release)),
    Effect.andThen(Ref.update(published, (count) => count + 1)),
    Effect.as(true),
  );

const heldPublishBusLayer = (input: DisconnectedPublish) =>
  Layer.effect(
    DaemonEventBus.DaemonEventBus,
    Effect.map(DaemonEventBus.make, (bus) => ({
      ...bus,
      publish: () => heldPublish(input),
    })),
  );

const publishesAfterDisconnect = (input: DisconnectedPublish) =>
  Effect.gen(function* () {
    const workflows = yield* Workflows;
    const creating = yield* Effect.forkChild(workflows.create({ document }));
    yield* Deferred.await(input.started);
    const interrupting = yield* Effect.forkChild(Fiber.interrupt(creating));
    yield* Effect.yieldNow;
    yield* Deferred.succeed(input.release, undefined);
    yield* Fiber.join(interrupting);

    assert.strictEqual(yield* Ref.get(input.published), 1);
  }).pipe(Effect.provide(testLayer(input.storePath, heldPublishBusLayer(input))));

layer(NodeServices.layer)((it) => {
  it.effect("keeps an incomplete working copy and refuses to publish it", () =>
    Effect.gen(function* () {
      const storePath = yield* temporaryStore();
      const record = yield* withWorkflows(storePath, ({ create }) =>
        create({ document: incompleteDocument }),
      );

      assert.include(
        record.diagnostics.map(({ code }) => code),
        "no-trigger",
      );
      const failure = yield* Effect.flip(
        withWorkflows(storePath, ({ publish }) =>
          publish({ id: record.id, revision: record.workingRevision }),
        ),
      );
      assert.isTrue(Schema.is(WorkflowPublishRefused)(failure));
      if (!Schema.is(WorkflowPublishRefused)(failure)) return;
      assert.strictEqual(failure.reason, "incomplete");
    }),
  );

  it.effect("refuses a malformed edit batch without changing the working copy", () =>
    Effect.gen(function* () {
      const storePath = yield* temporaryStore();
      const created = yield* withWorkflows(storePath, ({ create }) => create({ document }));
      const result = yield* Effect.result(
        withWorkflows(storePath, ({ edit }) =>
          edit({
            id: created.id,
            edits: [
              WorkflowEdit.cases.Rename.make({ name: "Changed" }),
              WorkflowEdit.cases.SetTriggerStart.make({
                trigger: trigger.id,
                start: WorkflowNodeId.make("missing"),
              }),
            ],
          }),
        ),
      );

      assert.isTrue(Result.isFailure(result));
      if (!Result.isFailure(result)) return;
      assert.isTrue(Schema.is(WorkflowEditRefused)(result.failure));
      const unchanged = yield* withWorkflows(storePath, ({ get }) => get({ id: created.id }));
      assert.strictEqual(unchanged.workingRevision, 1);
      assert.deepStrictEqual(unchanged.workingCopy, document);
    }),
  );

  it.effect("refuses an unknown instruction package", () =>
    Effect.gen(function* () {
      const storePath = yield* temporaryStore();
      const created = yield* withWorkflows(storePath, ({ create }) => create({ document }));
      const refused = yield* Effect.flip(
        withWorkflows(storePath, ({ edit }) =>
          edit({
            id: created.id,
            edits: [
              WorkflowEdit.cases.SetInstructionPackage.make({
                operation: operation.id,
                package: "missing-agent",
              }),
            ],
          }),
        ),
      );

      assert.isTrue(Schema.is(WorkflowEditRefused)(refused));
      if (!Schema.is(WorkflowEditRefused)(refused)) return;
      assert.deepStrictEqual(
        refused.diagnostics.map(({ code }) => code),
        ["unknown-catalog-entry"],
      );
    }),
  );

  it.effect("publishes a listed instruction package without inline text", () =>
    Effect.gen(function* () {
      const storePath = yield* temporaryStore();
      const created = yield* withWorkflows(storePath, ({ create }) => create({ document }));
      const edited = yield* withWorkflows(storePath, ({ edit }) =>
        edit({
          id: created.id,
          edits: [
            WorkflowEdit.cases.SetInstructionPackage.make({
              operation: operation.id,
              package: "implement-agent",
            }),
            WorkflowEdit.cases.SetInstruction.make({ operation: operation.id, instruction: "" }),
          ],
        }),
      );
      const published = yield* withWorkflows(storePath, ({ publish }) =>
        publish({ id: created.id, revision: edited.workingRevision }),
      );

      assert.strictEqual(published.publishedCopy?.operations[0]?.instructionPackage, "implement-agent");
      assert.strictEqual(published.publishedCopy?.operations[0]?.instruction, "");
    }),
  );

  it.effect("publishes, switches, deletes, and emits whole records", () =>
    Effect.flatMap(temporaryStore(), (storePath) =>
      Effect.gen(function* () {
        const workflows = yield* Workflows;
        const bus = yield* DaemonEventBus.DaemonEventBus;
        const events = yield* Effect.forkChild(Stream.runCollect(Stream.take(bus.events, 5)), {
          startImmediately: true,
        });
        yield* Effect.yieldNow;

        const created = yield* workflows.create({ document });
        const edited = yield* workflows.edit({
          id: created.id,
          edits: [WorkflowEdit.cases.Rename.make({ name: "Edited" })],
        });
        const published = yield* workflows.publish({ id: created.id, revision: edited.workingRevision });
        const switched = yield* workflows.switch({ id: created.id, enabled: true });
        yield* workflows.delete({ id: created.id });
        const received = [...(yield* Fiber.join(events))];

        assert.strictEqual(published.publishedRevision, edited.workingRevision);
        assert.isTrue(switched.workflow.enabled);
        assert.deepStrictEqual(
          received
            .slice(0, 3)
            .map((event) => (Predicate.isTagged(event, "WorkflowChanged") ? event.workflow : null)),
          [created, edited, published],
        );
        assert.deepStrictEqual(
          Predicate.isTagged(received[3], "WorkflowChanged") ? received[3].workflow : null,
          switched.workflow,
        );
        assert.strictEqual(received[4]?._tag, "WorkflowDeleted");
        if (Predicate.isTagged(received[4], "WorkflowDeleted")) {
          assert.strictEqual(received[4].id, created.id);
        }
      }).pipe(Effect.provide(testLayer(storePath))),
    ),
  );

  it.effect("publishes a committed Workflow after the caller disconnects", () =>
    Effect.all(
      {
        storePath: temporaryStore(),
        started: Deferred.make<void>(),
        release: Deferred.make<void>(),
        published: Ref.make(0),
      },
      { concurrency: 1 },
    ).pipe(Effect.flatMap(publishesAfterDisconnect)),
  );

  it.effect("refuses stale publish and switch-on before publish", () =>
    Effect.gen(function* () {
      const storePath = yield* temporaryStore();
      const created = yield* withWorkflows(storePath, ({ create }) => create({ document }));
      const edited = yield* withWorkflows(storePath, ({ edit }) =>
        edit({ id: created.id, edits: [WorkflowEdit.cases.Rename.make({ name: "Edited" })] }),
      );
      const stale = yield* Effect.flip(
        withWorkflows(storePath, ({ publish }) => publish({ id: created.id, revision: 1 })),
      );
      const switchFailure = yield* Effect.flip(
        withWorkflows(storePath, ({ switch: switchWorkflow }) =>
          switchWorkflow({ id: created.id, enabled: true }),
        ),
      );

      assert.isTrue(Schema.is(WorkflowPublishRefused)(stale));
      if (Schema.is(WorkflowPublishRefused)(stale)) {
        assert.strictEqual(stale.reason, "stale-revision");
        assert.strictEqual(stale.actualRevision, edited.workingRevision);
      }
      assert.isTrue(Schema.is(WorkflowSwitchRefused)(switchFailure));
    }),
  );

  it.effect("reports one unreadable row while other Workflows load", () =>
    Effect.gen(function* () {
      const storePath = yield* temporaryStore();
      const first = yield* withWorkflows(storePath, ({ create }) => create({ document }));
      const second = yield* withWorkflows(storePath, ({ create }) => create({ document }));
      yield* corruptStoredRow(storePath, first.id);

      const listed = yield* withWorkflows(storePath, ({ list }) => list);
      assert.deepStrictEqual(
        listed.workflows.map(({ id }) => id),
        [second.id],
      );
      assert.deepStrictEqual(
        listed.unreadable.map(({ id }) => id),
        [first.id],
      );
      const failure = yield* Effect.flip(withWorkflows(storePath, ({ get }) => get({ id: first.id })));
      assert.isTrue(Schema.is(WorkflowUnreadable)(failure));
    }),
  );

  it.effect("refreshes readiness without blocking publish", () =>
    Effect.flatMap(temporaryStore(), (storePath) =>
      Effect.gen(function* () {
        const workflows = yield* Workflows;
        const readiness = yield* MachineReadinessSource.MachineReadinessTestState;
        const created = yield* workflows.create({ document });
        yield* Ref.update(readiness, (current) => ({ ...current, connections: [] }));
        const fetched = yield* workflows.get({ id: created.id });
        const published = yield* workflows.publish({ id: created.id, revision: created.workingRevision });

        assert.include(
          fetched.readiness.map(({ code }) => code),
          "connection-not-ready",
        );
        assert.strictEqual(published.publishedRevision, created.workingRevision);
      }).pipe(Effect.provide(testLayer(storePath))),
    ),
  );

  it.effect("reports a deleted Workflow as missing", () =>
    Effect.gen(function* () {
      const storePath = yield* temporaryStore();
      const created = yield* withWorkflows(storePath, ({ create }) => create({ document }));
      yield* withWorkflows(storePath, ({ delete: deleteWorkflow }) => deleteWorkflow({ id: created.id }));
      const missing = yield* Effect.exit(withWorkflows(storePath, ({ get }) => get({ id: created.id })));

      if (Exit.isSuccess(missing)) return assert.fail("expected the deleted Workflow to be missing");
      const failure = Option.getOrNull(Cause.findErrorOption(missing.cause));
      assert.isTrue(Schema.is(WorkflowNotFound)(failure));
    }),
  );
});
