import { ParkReason, RunPlanWorkContextProse, WorkflowDocument } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";

import { HarnessError } from "./harness";
import { RunLedger } from "./run-ledger";
import type { TriggerAdmission } from "./trigger-observation-admission";
import { Recheck, TriggerEventPayload } from "./trigger-source";
import type { WorkflowsService } from "./workflow";
import { admission, granolaAdmission } from "./workflow-run-admissions-fixtures";
import {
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
      assert.deepStrictEqual(
        {
          starts: yield* Ref.get(starts),
          claims: yield* Ref.get(coordination.claims),
          attempts: yield* Ref.get(coordination.attempts),
          parks: yield* Ref.get(coordination.parks),
        },
        { starts: 0, claims: 0, attempts: [], parks: [] },
      );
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

  it.effect("freezes the Run Plan's Work context from the read of the item before the Claim", () =>
    Effect.gen(function* () {
      const read = RunPlanWorkContextProse.make({ body: "Body read before the Claim", comments: [] });
      const { runner } = yield* testProgram([completed], {
        recheck: Recheck.Matches({ workContext: read, stackedOn: undefined }),
      });

      yield* runner.execute(admission);
      const ledger = yield* RunLedger;
      const [run] = yield* ledger.listRuns(10);
      const plan = run ? yield* ledger.getRunPlan(run.id) : null;

      assert.deepStrictEqual(plan?.workContext.prose, read);
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect(
    "keeps the Work context frozen at the Claim when a later execution of the admission carries none",
    () =>
      Effect.gen(function* () {
        const frozen = RunPlanWorkContextProse.make({ body: "Frozen at the Claim", comments: [] });
        const { runner, observationStore } = yield* testProgram([completed]);
        yield* observationStore.putAll([
          { ...admission, event: { ...admission.event, workContext: frozen } },
        ]);

        yield* runner.execute({ ...admission, event: { ...admission.event, workContext: undefined } });
        const ledger = yield* RunLedger;
        const [run] = yield* ledger.listRuns(10);
        const plan = run ? yield* ledger.getRunPlan(run.id) : null;

        assert.deepStrictEqual(plan?.workContext.prose, frozen);
      }).pipe(Effect.provide(requirements), Effect.scoped),
  );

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
