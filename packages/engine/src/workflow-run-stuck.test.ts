import { ParkReason } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";

import type { TriggerAdmission } from "./triggers/trigger-observation-admission";
import { admission } from "./workflow-run-admissions-fixtures";
import {
  documentWithProfile,
  operation,
  siblingWorkflow,
  workflowServiceWith,
} from "./workflow-run-documents-fixtures";
import { requirements, runSessions, testProgram } from "./workflow-run-fixtures";

const workRequest = "Run Workflow Operation: Summarize";
const acceptedResult = {
  summary: "Done",
  stuck: false,
  answers: { done: "yes" },
  inputs: { notification: "Done" },
};

describe("WorkflowRun after a stuck result", () => {
  const stuckResult = {
    summary: "Electron does not start here",
    stuck: true,
    answers: { done: "yes" },
    inputs: { notification: "Stuck" },
  };
  const parkedStuck = ParkReason.cases.Stuck.make({ summary: stuckResult.summary });
  const afterFirstStuck = [
    {
      name: "accepts the work of a writable Run that continues after its first stuck result",
      profile: "full",
      next: acceptedResult,
      expected: { outcomes: ["retry", "completed"], parks: [], requests: 2 },
    },
    {
      name: "parks a writable Run that reports stuck again",
      profile: "full",
      next: stuckResult,
      expected: { outcomes: ["retry", "completed"], parks: [parkedStuck], requests: 2 },
    },
    {
      name: "parks a read-only Run at its first stuck result",
      profile: "read-only",
      next: acceptedResult,
      expected: { outcomes: ["completed"], parks: [parkedStuck], requests: 1 },
    },
  ] satisfies ReadonlyArray<{
    readonly name: string;
    readonly profile: "full" | "read-only";
    readonly next: unknown;
    readonly expected: {
      readonly outcomes: ReadonlyArray<string>;
      readonly parks: ReadonlyArray<ParkReason>;
      readonly requests: number;
    };
  }>;

  afterFirstStuck.map(({ name, profile, next, expected }) =>
    it.effect(name, () =>
      Effect.gen(function* () {
        const { runner, coordination } = yield* testProgram(
          [stuckResult, next],
          {},
          workflowServiceWith(documentWithProfile(profile)),
        );
        const outcomes = yield* Effect.forEach(expected.outcomes, () => runner.execute(admission), {
          concurrency: 1,
        });
        const { sessions, requests } = yield* runSessions();
        const continued = requests.filter((request) => request !== workRequest);
        const parks: ReadonlyArray<ParkReason> = (yield* Ref.get(coordination.parks)).map(
          ({ reason }) => reason,
        );

        assert.deepStrictEqual<object>({ outcomes, parks, requests: requests.length }, expected);
        assert.strictEqual(sessions, 1);
        assert.isTrue(continued.every((request) => request.includes(stuckResult.summary)));
        assert.isFalse(continued.some((request) => request.includes("Do no other work")));
      }).pipe(Effect.provide(requirements), Effect.scoped),
    ),
  );

  const nextRevision = {
    ...admission,
    event: { ...admission.event, revision: `${admission.event.revision}-next` },
  } satisfies TriggerAdmission;
  const siblingAdmission = {
    ...admission,
    subscription: { ...admission.subscription, workflow: siblingWorkflow },
  } satisfies TriggerAdmission;
  const secondStuckResults = [
    { name: "refuses the first stuck result of each source revision", second: nextRevision },
    { name: "refuses the first stuck result of each Workflow on one item", second: siblingAdmission },
  ];

  secondStuckResults.map(({ name, second }) =>
    it.effect(name, () =>
      Effect.gen(function* () {
        const { runner, coordination } = yield* testProgram(
          [stuckResult, stuckResult],
          {},
          workflowServiceWith(documentWithProfile("full")),
        );

        const outcomes = [yield* runner.execute(admission), yield* runner.execute(second)];

        assert.deepStrictEqual(
          { outcomes, parks: yield* Ref.get(coordination.parks), runs: yield* runSessions() },
          {
            outcomes: ["retry", "retry"],
            parks: [],
            runs: { sessions: 2, requests: [workRequest, workRequest] },
          },
        );
      }).pipe(Effect.provide(requirements), Effect.scoped),
    ),
  );

  it.effect("tells a new Session to continue when the stuck Session cannot resume", () =>
    Effect.gen(function* () {
      const { runner, coordination } = yield* testProgram(
        [stuckResult, stuckResult],
        { sessionKind: "opaque-handle" },
        workflowServiceWith(documentWithProfile("full")),
      );

      yield* runner.execute(admission);
      yield* runner.execute(admission);

      const { sessions, requests } = yield* runSessions();
      assert.strictEqual(sessions, 2);
      assert.lengthOf(
        requests.filter(
          (request) => request.startsWith(workRequest) && request.includes(stuckResult.summary),
        ),
        1,
      );
      assert.deepStrictEqual(
        (yield* Ref.get(coordination.parks)).map(({ reason }) => reason._tag),
        ["Stuck"],
      );
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect("parks a stuck result without blocking a sibling Workflow", () =>
    Effect.gen(function* () {
      const siblingAdmission = {
        ...admission,
        subscription: { ...admission.subscription, workflow: siblingWorkflow },
      } satisfies TriggerAdmission;
      const { runner, coordination, observationStore } = yield* testProgram([
        {
          summary: "Needs a decision",
          stuck: true,
          answers: { done: "yes" },
          inputs: { notification: "Needs a decision" },
        },
      ]);
      yield* observationStore.putAll([admission, siblingAdmission]);
      yield* runner.execute(admission);

      assert.lengthOf(yield* Ref.get(coordination.attempts), 1);
      assert.strictEqual((yield* Ref.get(coordination.parks)).at(-1)?.reason._tag, "Stuck");
      assert.isNull(yield* coordination.processed);
      assert.strictEqual(
        (yield* coordination.service.read(admission.event.key)).gate({ workflow: siblingWorkflow, operation })
          ._tag,
        "Open",
      );
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );
});
