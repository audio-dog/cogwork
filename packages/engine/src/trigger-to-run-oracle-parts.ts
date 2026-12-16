import type { Observation, OraclePropertyOptions, Verdict } from "@tanstack/oracles";
import { pass, violation } from "@tanstack/oracles";
import * as Effect from "effect/Effect";
import * as TestClock from "effect/testing/TestClock";
import fc from "fast-check";

import { observeHistory } from "./trigger-to-run-harness";
import {
  conditionHolds,
  type Contract,
  factsByStep,
  type History,
  ownerViolation,
  type ProviderFacts,
  type PullNumber,
  pullNumbers,
  type RuleViolation,
  runViolation,
  type Step,
  type StepObservation,
  type Trace,
} from "./trigger-to-run-rules";

const stepCheckpoint = "step";

const pull = fc.constantFrom<PullNumber>(...pullNumbers);

const step: fc.Arbitrary<Step> = fc.oneof(
  { weight: 4, arbitrary: fc.record({ kind: fc.constant("fail" as const), pull }) },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant("pass" as const), pull }) },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant("push" as const), pull }) },
  {
    weight: 4,
    arbitrary: fc.record({
      kind: fc.constant("end" as const),
      pull,
      outcome: fc.constantFrom("done" as const, "failed" as const),
      releaseFails: fc.boolean(),
    }),
  },
  { weight: 2, arbitrary: fc.record({ kind: fc.constant("heartbeat" as const) }) },
  {
    weight: 2,
    arbitrary: fc.record({ kind: fc.constant("wait" as const), minutes: fc.integer({ min: 1, max: 3 }) }),
  },
);

const generatedSteps = 8;
export const histories = fc.array(step, { maxLength: generatedSteps + 6 });

const fail1: Step = { kind: "fail", pull: 1 };
const end1 = (outcome: "done" | "failed", releaseFails = false): Step => ({
  kind: "end",
  pull: 1,
  outcome,
  releaseFails,
});
const heartbeat: Step = { kind: "heartbeat" };
const wait = (minutes: number): Step => ({ kind: "wait", minutes });

export const states = {
  queued: "a Work item waits in the queue behind a Run",
  retry: "a Work item waits for its retry time",
  quiet: "a Run ended as done, and the check is still failed",
  rerun: "the check fails again on the same commit after a Run ended as done",
  claimLeft: "a Run ended, and its Claim stays",
  claimFreed: "a heartbeat freed a Claim that no job held",
  parked: "three Runs failed, and the Work item is parked",
} as const;

const before =
  (prefix: History) =>
  (generated: History): History => [...prefix, ...generated.slice(0, generatedSteps)];

export const constructed = [
  { name: "queued", enters: [states.queued], build: before([fail1, { kind: "fail", pull: 2 }]) },
  { name: "retry", enters: [states.retry], build: before([fail1, end1("failed")]) },
  { name: "quiet", enters: [states.quiet], build: before([fail1, end1("done")]) },
  { name: "rerun", enters: [states.rerun], build: before([fail1, end1("done"), fail1]) },
  {
    name: "claim left",
    enters: [states.claimLeft, states.claimFreed],
    build: before([fail1, end1("failed", true), heartbeat, heartbeat]),
  },
  {
    name: "parked",
    enters: [states.parked],
    build: before([fail1, end1("failed"), wait(1), end1("failed"), wait(2), end1("failed")]),
  },
];

// SAFETY: the driver records only values of `StepObservation` at the step checkpoint, and a calibration
// changes them with `withStep`, which keeps that type.
const stepObservationOf = ({ value }: Observation) => value as StepObservation;

const stepObservationsOf = (observation: Observation) =>
  observation.checkpoint === stepCheckpoint ? [stepObservationOf(observation)] : [];

export const traceOf = (observations: ReadonlyArray<Observation>): Trace =>
  observations.flatMap(stepObservationsOf);

const claimLeftAt = (trace: Trace, index: number, pullNumber: PullNumber) => {
  const observation = trace[index];
  return (
    observation !== undefined &&
    observation.claimed.includes(pullNumber) &&
    !observation.active.includes(pullNumber)
  );
};

const rerunAt = (plan: History, trace: Trace, index: number) => {
  const current = plan[index];
  if (current?.kind !== "fail") return false;
  const earlier = plan.slice(0, index);
  const lastPush = earlier.findLastIndex((past) => past.kind === "push" && past.pull === current.pull);
  return earlier.some(
    (past, at) =>
      at > lastPush &&
      past.kind === "end" &&
      past.outcome === "done" &&
      trace[at]?.ended.some((run) => run.pull === current.pull),
  );
};

export const reached = (
  plan: History,
  observations: ReadonlyArray<Observation>,
  facts: ReadonlyArray<ProviderFacts>,
) => {
  const trace = traceOf(observations);
  const ownersAt = (index: number) =>
    pullNumbers.map((number) => ({ number, owner: trace[index]?.owners[number] }));
  const some = (holds: (index: number) => boolean) => trace.some((_, index) => holds(index));
  const entered: ReadonlyArray<readonly [string, boolean]> = [
    [
      states.queued,
      some((index) =>
        ownersAt(index).some(({ owner }) => owner?.by === "cogwork" && owner.reason === "queued"),
      ),
    ],
    [
      states.retry,
      some((index) =>
        ownersAt(index).some(({ owner }) => owner?.by === "cogwork" && owner.reason === "retry"),
      ),
    ],
    [
      states.quiet,
      some((index) =>
        ownersAt(index).some(
          ({ number, owner }) =>
            owner?.by === "none" &&
            owner.detail === "Quiet" &&
            facts[index] !== undefined &&
            conditionHolds(facts[index].pulls[number]),
        ),
      ),
    ],
    [states.rerun, some((index) => rerunAt(plan, trace, index))],
    [states.claimLeft, some((index) => pullNumbers.some((number) => claimLeftAt(trace, index, number)))],
    [
      states.claimFreed,
      some(
        (index) =>
          plan[index]?.kind === "heartbeat" &&
          pullNumbers.some(
            (number) => claimLeftAt(trace, index - 1, number) && !claimLeftAt(trace, index, number),
          ),
      ),
    ],
    [states.parked, some((index) => ownersAt(index).some(({ owner }) => owner?.by === "person"))],
  ];
  return entered.flatMap(([state, holds]) => (holds ? [state] : []));
};

export const model = (plan: History) => factsByStep(plan);

export const driver: OraclePropertyOptions<History, ReadonlyArray<ProviderFacts>>["driver"] = (
  plan,
  observe,
) =>
  Effect.runPromise(
    observeHistory(plan).pipe(
      Effect.scoped,
      Effect.provide(TestClock.layer()),
      Effect.map((trace) => {
        trace.forEach((observation) => {
          observe(stepCheckpoint, observation);
        });
      }),
    ),
  );

export const laws = { owner: "owner", oneRun: "one Run for one input" } as const;

const verdictOf = (found: RuleViolation | null, law: string, trace: Trace): Verdict =>
  found === null
    ? pass
    : violation(`step ${found.step}, pull request ${found.pull}`, found.difference, law, {
        actual: trace[found.step],
        expected: "an owner and a reason for each pull request with a failed check",
      });

export const ownerCheck =
  (contract: Contract) =>
  (plan: History, observations: ReadonlyArray<Observation>, facts: ReadonlyArray<ProviderFacts>) => {
    const trace = traceOf(observations);
    return verdictOf(ownerViolation(plan, facts, trace, contract), laws.owner, trace);
  };

export const runCheck = (plan: History, observations: ReadonlyArray<Observation>) => {
  const trace = traceOf(observations);
  return verdictOf(runViolation(plan, trace), laws.oneRun, trace);
};

const withStep = (
  observations: ReadonlyArray<Observation>,
  index: number,
  change: (observation: StepObservation) => StepObservation,
) => {
  const steps = observations.filter(({ checkpoint }) => checkpoint === stepCheckpoint);
  const target = steps[index];
  return observations.map((observation) =>
    observation === target ? { ...observation, value: change(stepObservationOf(observation)) } : observation,
  );
};

export const withoutOwner =
  (index: number, pullNumber: PullNumber) => (observations: ReadonlyArray<Observation>) =>
    withStep(observations, index, (observation) => ({
      ...observation,
      owners: { ...observation.owners, [pullNumber]: { by: "none", detail: "Open" } },
    }));

export const withSecondStart = (index: number) => (observations: ReadonlyArray<Observation>) =>
  withStep(observations, index, (observation) => ({
    ...observation,
    started: [...observation.started, ...observation.started],
  }));
