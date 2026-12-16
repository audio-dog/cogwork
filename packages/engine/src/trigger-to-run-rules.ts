export const pullNumbers = [1, 2] as const;
export type PullNumber = (typeof pullNumbers)[number];

export type Step =
  | { readonly kind: "fail"; readonly pull: PullNumber }
  | { readonly kind: "pass"; readonly pull: PullNumber }
  | { readonly kind: "push"; readonly pull: PullNumber }
  | {
      readonly kind: "end";
      readonly pull: PullNumber;
      readonly outcome: "done" | "failed";
      readonly releaseFails: boolean;
    }
  | { readonly kind: "heartbeat" }
  | { readonly kind: "wait"; readonly minutes: number };

export type History = ReadonlyArray<Step>;

interface CheckRunFacts {
  readonly job: number;
  readonly failed: boolean;
}

export interface PullFacts {
  readonly head: number;
  readonly check: CheckRunFacts | null;
}

export interface ProviderFacts {
  readonly jobs: number;
  readonly pulls: Readonly<Record<PullNumber, PullFacts>>;
}

export const initialFacts: ProviderFacts = {
  jobs: 0,
  pulls: { 1: { head: 1, check: null }, 2: { head: 1, check: null } },
};

const withPull = (facts: ProviderFacts, pull: PullNumber, next: PullFacts, jobs = facts.jobs) => ({
  jobs,
  pulls: { ...facts.pulls, [pull]: next },
});

const checkRan = (facts: ProviderFacts, pull: PullNumber, failed: boolean) =>
  withPull(
    facts,
    pull,
    { head: facts.pulls[pull].head, check: { job: facts.jobs + 1, failed } },
    facts.jobs + 1,
  );

export const factsAfter = (facts: ProviderFacts, step: Step): ProviderFacts => {
  if (step.kind === "fail") return checkRan(facts, step.pull, true);
  if (step.kind === "pass") return checkRan(facts, step.pull, false);
  if (step.kind === "push")
    return withPull(facts, step.pull, { head: facts.pulls[step.pull].head + 1, check: null });
  return facts;
};

export const conditionHolds = ({ check }: PullFacts) => check?.failed === true;

export const inputOf = ({ head, check }: PullFacts) => `head ${head}, job ${check?.job ?? "none"}`;

export type Owner =
  | { readonly by: "agent" }
  | { readonly by: "cogwork"; readonly reason: string }
  | { readonly by: "person"; readonly reason: string }
  | { readonly by: "none"; readonly detail: string };

export interface RunStart {
  readonly pull: PullNumber;
  readonly admission: string;
  readonly input: string;
}

export interface StepObservation {
  readonly owners: Readonly<Record<PullNumber, Owner>>;
  readonly started: ReadonlyArray<RunStart>;
  readonly ended: ReadonlyArray<RunStart>;
  readonly active: ReadonlyArray<PullNumber>;
  readonly claimed: ReadonlyArray<PullNumber>;
}

export type Trace = ReadonlyArray<StepObservation>;

export type Contract = "owner-and-reason" | "processed-revision";

export interface RuleViolation {
  readonly rule: "owner" | "one-run-per-input";
  readonly step: number;
  readonly pull: PullNumber;
  readonly difference: string;
}

const heartbeatsToFreeAClaim = 2;

interface PullProgress {
  readonly doneInput: string | null;
  readonly claimLeftAt: number | null;
  readonly heartbeatsSinceClaimLeft: number;
}

const startProgress: PullProgress = { doneInput: null, claimLeftAt: null, heartbeatsSinceClaimLeft: 0 };

const endedRunOf = (observation: StepObservation, pull: PullNumber) =>
  observation.ended.find((run) => run.pull === pull);

const progressAfter = (
  progress: PullProgress,
  step: Step,
  pull: PullNumber,
  index: number,
  observation: StepObservation,
): PullProgress => {
  const ended = step.kind === "end" && step.pull === pull ? endedRunOf(observation, pull) : undefined;
  const withHeartbeat =
    step.kind === "heartbeat" && progress.claimLeftAt !== null
      ? { ...progress, heartbeatsSinceClaimLeft: progress.heartbeatsSinceClaimLeft + 1 }
      : progress;
  if (ended === undefined || step.kind !== "end") return withHeartbeat;
  return {
    doneInput: step.outcome === "done" ? ended.input : progress.doneInput,
    claimLeftAt: step.releaseFails ? index : progress.claimLeftAt,
    heartbeatsSinceClaimLeft: step.releaseFails ? 0 : progress.heartbeatsSinceClaimLeft,
  };
};

const ownerExcuse = (contract: Contract, progress: PullProgress, facts: PullFacts, claimed: boolean) => {
  const claimLeft = progress.claimLeftAt !== null && claimed;
  if (claimLeft && progress.heartbeatsSinceClaimLeft < heartbeatsToFreeAClaim)
    return "a Claim that no job holds stays for two heartbeats";
  if (contract === "processed-revision" && progress.doneInput === inputOf(facts))
    return "a Run ended as done on this input";
  return null;
};

const ownerDifference = (owner: Owner, othersActive: boolean) => {
  if (owner.by === "none") return `the item matches its Trigger and has no owner (${owner.detail})`;
  if (owner.by === "cogwork" && owner.reason === "queued" && !othersActive)
    return "the item is in the queue, and the one slot is free";
  return null;
};

export const factsByStep = (history: History) =>
  history.map((_, index) => history.slice(0, index + 1).reduce(factsAfter, initialFacts));

type Progress = Readonly<Record<PullNumber, PullProgress>>;

const startProgresses: Progress = { 1: startProgress, 2: startProgress };

const progressStep =
  (trace: Trace) =>
  (progress: Progress, step: Step, index: number): Progress => {
    const observation = trace[index];
    if (observation === undefined) return progress;
    return {
      1: progressAfter(progress[1], step, 1, index, observation),
      2: progressAfter(progress[2], step, 2, index, observation),
    };
  };

const pullViolations =
  (
    contract: Contract,
    progress: Progress,
    facts: ProviderFacts,
    observation: StepObservation,
    step: number,
  ) =>
  (pull: PullNumber): ReadonlyArray<RuleViolation> => {
    if (!conditionHolds(facts.pulls[pull])) return [];
    const claimed = observation.claimed.includes(pull);
    if (ownerExcuse(contract, progress[pull], facts.pulls[pull], claimed) !== null) return [];
    const difference = ownerDifference(observation.owners[pull], observation.active.length > 0);
    return difference === null ? [] : [{ rule: "owner", step, pull, difference }];
  };

const stepViolations =
  (history: History, facts: ReadonlyArray<ProviderFacts>, trace: Trace, contract: Contract) =>
  (index: number): ReadonlyArray<RuleViolation> => {
    const observation = trace[index];
    const stepFacts = facts[index];
    if (observation === undefined || stepFacts === undefined) return [];
    const progress = history.slice(0, index + 1).reduce(progressStep(trace), startProgresses);
    return pullNumbers.flatMap(pullViolations(contract, progress, stepFacts, observation, index));
  };

export const ownerViolation = (
  history: History,
  facts: ReadonlyArray<ProviderFacts>,
  trace: Trace,
  contract: Contract,
): RuleViolation | null =>
  [...history.keys()].flatMap(stepViolations(history, facts, trace, contract)).at(0) ?? null;

const failedEnd = (trace: Trace, admission: string) => (step: Step, index: number) =>
  step.kind === "end" &&
  step.outcome === "failed" &&
  trace[index]?.ended.some((run) => run.admission === admission) === true;

interface StartAt {
  readonly run: RunStart;
  readonly step: number;
}

const startsAt = (observation: StepObservation, step: number): ReadonlyArray<StartAt> =>
  observation.started.map((run) => ({ run, step }));

const twoActive = (observation: StepObservation, step: number): ReadonlyArray<RuleViolation> =>
  pullNumbers.flatMap((pull) =>
    observation.active.filter((active) => active === pull).length > 1
      ? [{ rule: "one-run-per-input", step, pull, difference: "two Runs are active for one Work item" }]
      : [],
  );

const startViolations =
  (history: History, trace: Trace, starts: ReadonlyArray<StartAt>) =>
  ({ run, step }: StartAt, position: number): ReadonlyArray<RuleViolation> => {
    const count = starts
      .slice(0, position + 1)
      .filter((start) => start.run.admission === run.admission).length;
    const failedRuns = history.slice(0, step + 1).filter(failedEnd(trace, run.admission)).length;
    if (count <= 1 + failedRuns) return [];
    return [
      {
        rule: "one-run-per-input",
        step,
        pull: run.pull,
        difference: `Run ${count} started for one input (${run.input}) after ${failedRuns} failed Runs`,
      },
    ];
  };

const earlierStep = (left: RuleViolation, right: RuleViolation) => left.step - right.step;

export const runViolation = (history: History, trace: Trace): RuleViolation | null => {
  const starts = trace.flatMap(startsAt);
  return (
    [...trace.flatMap(twoActive), ...starts.flatMap(startViolations(history, trace, starts))]
      .toSorted(earlierStep)
      .at(0) ?? null
  );
};
