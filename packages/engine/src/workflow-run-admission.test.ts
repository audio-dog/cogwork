import { keyOf, ParkReason, WorkflowActionPlan, WorkflowDocument } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";

import { HarnessError } from "./harness";
import { RunLedger } from "./run-ledger";
import type { TriggerAdmission } from "./trigger-observation-admission";
import { Recheck, TriggerEventPayload } from "./trigger-source";
import type { WorkflowsService } from "./workflow";
import { WorkflowActionPlanStore } from "./workflow-action-plan-store";
import { admission, granolaAdmission } from "./workflow-run-admissions-fixtures";
import {
  decodeRun,
  document,
  operation,
  siblingWorkflow,
  workflow,
  workflowRecord,
  workflowService,
} from "./workflow-run-documents-fixtures";
import { requirements, testProgram } from "./workflow-run-fixtures";

const waitingRecheck = Recheck.Waiting({ reason: "#1 fails Issue is not blocked" });
const completed = {
  summary: "Complete",
  stuck: false,
  answers: { done: "yes" },
  inputs: { notification: "Complete" },
};
const pendingPlan = WorkflowActionPlan.make({
  item: keyOf(admission.event.key),
  workflow,
  attempt: decodeRun("pending-plan"),
  operation,
  revision: admission.event.revision,
  createdAtMillis: 1,
  consumedHandbackAtMillis: 0,
  digest: "pending-plan",
  summary: "Pending plan",
  answers: {},
  lineage: admission.lineage,
  handOff: null,
  steps: [],
});

describe("WorkflowRun", () => {
  it.effect("processes a rejected revision for its Workflow without a Run", () =>
    Effect.gen(function* () {
      const rejected: TriggerAdmission = {
        ...granolaAdmission,
        event: {
          ...granolaAdmission.event,
          payload: TriggerEventPayload.cases.GranolaNoteRejected.make({
            reason: "Granola note has no transcript",
          }),
        },
      };
      const { runner, coordination, observationStore } = yield* testProgram([]);
      yield* observationStore.putAll([rejected]);
      yield* runner.execute(rejected);

      assert.deepStrictEqual(yield* (yield* RunLedger).listRuns(10), []);
      assert.deepStrictEqual(
        (yield* Ref.get(coordination.parks)).at(-1)?.reason,
        ParkReason.cases.PlanRejected.make({
          reason: "Granola note has no transcript",
          entry: granolaAdmission.event.entry,
        }),
      );
      assert.strictEqual(yield* coordination.processed, rejected.event.revision);
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect("reports a rejected Granola note as skipped", () =>
    Effect.gen(function* () {
      const rejected: TriggerAdmission = {
        ...granolaAdmission,
        event: {
          ...granolaAdmission.event,
          payload: TriggerEventPayload.cases.GranolaNoteRejected.make({
            reason: "Granola note has no transcript",
          }),
        },
      };
      const { runner } = yield* testProgram([]);

      assert.strictEqual(yield* runner.execute(rejected), "skipped");
      assert.deepStrictEqual(yield* (yield* RunLedger).listRuns(10), []);
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect("skips an admission whose item no longer matches its Trigger, with no attempt", () =>
    Effect.gen(function* () {
      const { runner, coordination, observationStore } = yield* testProgram([{}], {
        recheck: Recheck.Ended({ reason: "Issue #1 is closed" }),
      });
      yield* observationStore.putAll([admission]);

      assert.strictEqual(yield* runner.execute(admission), "skipped");
      assert.deepStrictEqual(yield* (yield* RunLedger).listRuns(10), []);
      assert.strictEqual(yield* coordination.processed, admission.event.revision);
      assert.deepStrictEqual(
        (yield* observationStore.processed).map(({ event }) => event.payload),
        [TriggerEventPayload.cases.NoLongerMatches.make({ reason: "Issue #1 is closed" })],
      );
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect("runs a withdrawn revision after the Workflow publishes its Trigger again", () =>
    Effect.gen(function* () {
      const published = yield* Ref.make(WorkflowDocument.make({ ...document, triggers: [] }));
      const workflows = {
        ...workflowService,
        get: () =>
          Effect.map(Ref.get(published), (copy) => ({
            ...workflowRecord,
            workingCopy: copy,
            publishedCopy: copy,
          })),
      } satisfies WorkflowsService;
      const { runner, coordination, observationStore } = yield* testProgram([completed], {}, workflows);
      yield* observationStore.putAll([admission]);

      assert.strictEqual(yield* runner.execute(admission), "skipped");
      assert.isNull(yield* coordination.processed);

      yield* Ref.set(published, document);
      yield* observationStore.putAll([admission]);
      assert.deepStrictEqual(yield* observationStore.admissions, [admission]);
      assert.strictEqual(yield* runner.execute(admission), "completed");
      assert.lengthOf(yield* (yield* RunLedger).listRuns(10), 1);
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect("keeps an admission waiting while its item fails a Trigger filter", () =>
    Effect.gen(function* () {
      const { runner, coordination, observationStore } = yield* testProgram([{}], {
        recheck: waitingRecheck,
      });
      const starts = yield* Ref.make(0);
      yield* observationStore.putAll([admission]);

      assert.strictEqual(
        yield* runner.execute(
          admission,
          Ref.update(starts, (n) => n + 1),
        ),
        "waiting",
      );
      assert.strictEqual(yield* Ref.get(starts), 0);
      assert.deepStrictEqual(yield* (yield* RunLedger).listRuns(10), []);
      assert.isNull(yield* coordination.processed);
      assert.lengthOf(yield* observationStore.admissions, 1);
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect("signals the Run start once, after the Run ledger accepts the Run", () =>
    Effect.gen(function* () {
      const { runner } = yield* testProgram([{}]);
      const ledger = yield* RunLedger;
      const acceptedRunsAtStart = yield* Ref.make<ReadonlyArray<number>>([]);

      yield* runner.execute(
        admission,
        ledger.listRuns(10).pipe(
          Effect.orDie,
          Effect.flatMap((runs) => Ref.update(acceptedRunsAtStart, (counts) => [...counts, runs.length])),
        ),
      );

      assert.deepStrictEqual(yield* Ref.get(acceptedRunsAtStart), [1]);
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  const readinessCases = [
    {
      name: "waiting while its item fails a Trigger filter",
      recheck: waitingRecheck,
      pendingPlans: [],
      waiting: true,
    },
    {
      name: "ready when its item matches its Trigger",
      recheck: Recheck.Matches(),
      pendingPlans: [],
      waiting: false,
    },
    {
      name: "ready when it resumes a pending action plan",
      recheck: waitingRecheck,
      pendingPlans: [pendingPlan],
      waiting: false,
    },
  ] as const;

  readinessCases.forEach(({ name, recheck, pendingPlans, waiting }) => {
    it.effect(`reports an admission as ${name}`, () =>
      Effect.gen(function* () {
        const actionPlans = yield* WorkflowActionPlanStore;
        yield* Effect.forEach(pendingPlans, (plan) => actionPlans.create(plan), {
          concurrency: 1,
          discard: true,
        });
        const { runner } = yield* testProgram([], { recheck });

        assert.strictEqual(yield* runner.isWaiting(admission), waiting);
      }).pipe(Effect.provide(requirements), Effect.scoped),
    );
  });

  it.effect("records a revision processed for each Workflow when its own Run settles", () =>
    Effect.gen(function* () {
      const siblingAdmission = {
        ...admission,
        subscription: { ...admission.subscription, workflow: siblingWorkflow },
      } satisfies TriggerAdmission;
      const { runner, coordination, observationStore } = yield* testProgram([completed, completed]);
      yield* observationStore.putAll([admission, siblingAdmission]);

      yield* runner.execute(admission);
      assert.deepStrictEqual((yield* coordination.service.read(admission.event.key)).revision?.processed, {
        [workflow]: admission.event.revision,
      });

      yield* runner.execute(siblingAdmission);
      assert.deepStrictEqual((yield* coordination.service.read(admission.event.key)).revision?.processed, {
        [workflow]: admission.event.revision,
        [siblingWorkflow]: admission.event.revision,
      });
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect("keeps a source revision pending after a non-exhausted Workflow failure", () =>
    Effect.gen(function* () {
      const { runner, coordination, observationStore } = yield* testProgram([], {
        run: () =>
          Stream.fail(
            new HarnessError({
              reason: "turn",
              retryable: true,
              message: "Harness failed",
            }),
          ),
      });
      yield* observationStore.putAll([admission]);

      const outcome = yield* runner.execute(admission);

      assert.strictEqual(outcome, "retry");
      assert.isNull(yield* coordination.processed);
      assert.deepStrictEqual(yield* observationStore.admissions, [admission]);
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect("writes the admission row when it claims a match that no row holds", () =>
    Effect.gen(function* () {
      const { runner, observationStore } = yield* testProgram([], {
        run: () =>
          Stream.fail(
            new HarnessError({
              reason: "turn",
              retryable: true,
              message: "Harness failed",
            }),
          ),
      });

      yield* runner.execute(admission);

      assert.deepStrictEqual(yield* observationStore.admissions, [admission]);
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect("runs a stored row with the latest read of its event", () =>
    Effect.gen(function* () {
      const { runner, observationStore } = yield* testProgram([], {
        run: () =>
          Stream.fail(
            new HarnessError({
              reason: "turn",
              retryable: true,
              message: "Harness failed",
            }),
          ),
      });
      const subject = { title: "Retitled after the Claim", url: null };
      yield* observationStore.putAll([admission]);

      yield* runner.execute({ ...admission, event: { ...admission.event, subject } });

      const [run] = yield* (yield* RunLedger).listRuns(1);
      assert.deepStrictEqual(run?.subject, subject);
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect("declines without a park when Harness preflight fails", () =>
    Effect.gen(function* () {
      const { runner, coordination } = yield* testProgram([], {
        preflight: () =>
          Effect.fail(
            new HarnessError({
              reason: "credential",
              retryable: true,
              message: "Harness unavailable",
            }),
          ),
        run: () => Stream.die("unexpected Harness run"),
      });

      assert.strictEqual(yield* runner.execute(admission), "waiting");
      assert.deepStrictEqual(yield* Ref.get(coordination.parks), []);
      assert.isNull(yield* coordination.processed);
      assert.strictEqual(
        (yield* coordination.service.read(admission.event.key)).gate({ workflow, operation })._tag,
        "Open",
      );
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );
});
