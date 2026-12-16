import {
  type Cause,
  type Claim,
  keyOf,
  ParkReason,
  WorkflowCatalogKey,
  WorkflowDocument,
  WorkflowWorkspaceSelection,
  WorkItemId,
  type WorkItemKey,
  WorkItemRef,
} from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";
import * as Ref from "effect/Ref";
import * as Struct from "effect/Struct";
import * as TestClock from "effect/testing/TestClock";

import {
  type ActiveClaim,
  Coordination,
  type CoordinationLedger,
  CoordinationError,
  coordinationFromAuthority,
  type CoordinationService,
} from "./coordination";
import { layer as coordinationWritesLayer, withWriteSignals } from "./coordination-writes";
import { sweepUnheldClaims } from "./crash-recovery";
import { make as makeDaemonEventBus } from "./daemon-event-bus";
import { GitHubClient } from "./github/client";
import { githubPullRequestTriggerSourceOf } from "./github/pull-request-trigger-source";
import {
  pullClientLayer,
  pullDetail,
  registryState,
  trustedPull,
  workspaceId,
} from "./github/trigger-source-fixtures";
import { emptyLayer as emptyIssueTrackerLayer, IssueTracker } from "./issue-tracker";
import { providerPollInterval } from "./provider-trigger-source";
import { readOnlyRegistry, WorkspaceRegistry } from "./registry-service";
import { layerMemory as runLedgerLayer } from "./run-ledger-fixtures";
import { make as makeScheduler, Scheduler } from "./scheduler";
import { TriggerObservation } from "./trigger-observation";
import { admissionKey, type TriggerAdmission } from "./trigger-observation-admission";
import {
  observationWith,
  processedRevisions,
  record,
  selectedDocument,
  subscription,
  triggerId,
  workflowService,
} from "./trigger-observation-fixtures";
import { memoryTriggerObservationStoreLayer, TriggerObservationStore } from "./trigger-observation-store";
import {
  factsAfter,
  type History,
  initialFacts,
  inputOf,
  type Owner,
  type ProviderFacts,
  type PullFacts,
  type PullNumber,
  pullNumbers,
  type RunStart,
  type Step,
  type StepObservation,
} from "./trigger-to-run-rules";
import { WorkflowRun } from "./workflow-run";
import { operationKeyOf } from "./workflow-run-admission";

const checksFailedKey = WorkflowCatalogKey.make("github.pull-request-checks-failed");
const startMillis = 10_000_000;
const runDuration = Duration.seconds(7);
const settleRounds = 200;

const refOf = (pull: PullNumber) =>
  WorkItemRef.cases.PullRequest.make({ workspace: workspaceId, number: pull });
const itemOf = (pull: PullNumber) => keyOf(refOf(pull));
const queueItemOf = (pull: PullNumber) => WorkItemId.make(itemOf(pull));
const pullOfItem = (item: WorkItemKey) => pullNumbers.find((pull) => itemOf(pull) === item);

const headShaOf = (pull: PullNumber, { head }: PullFacts) => `head-${pull}-${head}`;
const pullOfHeadSha = (headSha: string) =>
  pullNumbers.find((pull) => pull === Number(headSha.split("-")[1])) ?? 1;

const checkRunsOf = ({ check }: PullFacts) =>
  check === null
    ? []
    : [
        {
          name: "test",
          status: "completed",
          conclusion: check.failed ? "failure" : "success",
          startedAtMillis: startMillis + check.job,
          completedAtMillis: startMillis + check.job,
          actionsJobId: check.job,
        },
      ];

class Provider extends Context.Service<Provider, Ref.Ref<ProviderFacts>>()(
  "@cogwork/engine/trigger-to-run-harness/Provider",
) {
  static readonly layer = Layer.effect(Provider, Ref.make(initialFacts));
}

const githubLayer = Layer.unwrap(
  Effect.gen(function* () {
    const facts = yield* Provider;
    return pullClientLayer({
      listPulls: () =>
        Effect.map(Ref.get(facts), ({ pulls }) =>
          pullNumbers.map((pull) => ({
            ...trustedPull,
            number: pull,
            url: `https://github.com/acme/example/pull/${pull}`,
            headSha: headShaOf(pull, pulls[pull]),
            headRef: `${pull}-work`,
            closingIssueNumbers: [],
          })),
        ),
      listCheckRuns: (_target, headSha) =>
        Effect.map(Ref.get(facts), ({ pulls }) => checkRunsOf(pulls[pullOfHeadSha(headSha)])),
      getPull: (_target, number) => Effect.succeed(pullDetail(number, "clean")),
    });
  }),
);

const document = WorkflowDocument.make({
  ...selectedDocument,
  workspaces: WorkflowWorkspaceSelection.cases.Listed.make({ workspaces: [workspaceId] }),
  triggers: [
    { id: triggerId, entry: checksFailedKey, parameters: [], filters: [], start: subscription.operation },
  ],
});

const emptyLedger: CoordinationLedger = {
  claim: null,
  attempts: [],
  handbacks: [],
  parks: [],
  revision: null,
};

type Ledgers = ReadonlyMap<WorkItemKey, CoordinationLedger>;
type Authority = Effect.Success<Parameters<typeof coordinationFromAuthority>[0]>;

const coordinationError = (reason: CoordinationError["reason"], message: string) =>
  new CoordinationError({ reason, retryable: false, message });

const sameClaim = (left: Claim | null, right: Claim) =>
  left !== null && left.claimedAtMillis === right.claimedAtMillis && left.by === right.by;

const activeClaimOf =
  (claimant: string) =>
  ([item, { claim }]: readonly [WorkItemKey, CoordinationLedger]): ReadonlyArray<ActiveClaim> => {
    const pull = pullOfItem(item);
    return claim?.by === claimant && pull !== undefined ? [{ item: refOf(pull), claim }] : [];
  };

const memoryAuthority = Effect.fn("TriggerToRunHarness.memoryAuthority")(function* (
  processed: Effect.Effect<ReadonlyArray<TriggerAdmission>>,
  failingReleases: Ref.Ref<ReadonlySet<WorkItemKey>>,
) {
  const ledgers = yield* Ref.make<Ledgers>(new Map());
  const ledgerOf = (ref: WorkItemRef) =>
    Effect.map(Ref.get(ledgers), (all) => all.get(keyOf(ref)) ?? emptyLedger);
  const change = (ref: WorkItemRef, next: (ledger: CoordinationLedger) => CoordinationLedger) =>
    Ref.update(ledgers, (all) => new Map(all).set(keyOf(ref), next(all.get(keyOf(ref)) ?? emptyLedger)));
  const processedOf = (ref: WorkItemRef) =>
    Effect.map(processed, (admissions) =>
      processedRevisions(admissions.filter(({ event }) => keyOf(event.key) === keyOf(ref))),
    );
  const takeFailingRelease = (ref: WorkItemRef) =>
    Ref.modify(failingReleases, (failing) => [
      failing.has(keyOf(ref)),
      new Set([...failing].filter((item) => item !== keyOf(ref))),
    ]);
  return {
    read: (ref) =>
      Effect.all([ledgerOf(ref), processedOf(ref)], { concurrency: 1 }).pipe(
        Effect.map(([ledger, processedRevisions]) =>
          ledger.revision === null
            ? ledger
            : { ...ledger, revision: { ...ledger.revision, processed: processedRevisions } },
        ),
      ),
    stackedOnIn: () => Effect.succeed([]),
    activeClaimsBy: (claimant) =>
      Effect.map(Ref.get(ledgers), (all) => [...all].flatMap(activeClaimOf(claimant))),
    claim: (ref, claim) =>
      Effect.flatMap(ledgerOf(ref), (ledger) =>
        ledger.claim === null
          ? change(ref, (current) => ({ ...current, claim }))
          : Effect.fail(coordinationError("claim-held", "item already has an active Claim")),
      ),
    release: Effect.fn("TriggerToRunHarness.release")(function* (ref: WorkItemRef, claim: Claim) {
      if (yield* takeFailingRelease(ref))
        return yield* coordinationError("unavailable", "the store did not take the release");
      if (!sameClaim((yield* ledgerOf(ref)).claim, claim))
        return yield* coordinationError("stale-claim", "active Claim does not match expected Claim");
      yield* change(ref, (current) => ({ ...current, claim: null }));
    }),
    recordAttempt: (ref, attempt) =>
      change(ref, (current) => ({ ...current, attempts: [...current.attempts, attempt] })),
    park: (ref, park) => change(ref, (current) => ({ ...current, parks: [...current.parks, park] })),
    handBack: (ref, handback) =>
      change(ref, (current) => ({ ...current, handbacks: [...current.handbacks, handback] })),
    observe: (ref, revision: string, _cause: Cause) =>
      Effect.flatMap(ledgerOf(ref), (ledger) =>
        change(ref, (current) => ({
          ...current,
          revision: { observed: revision, processed: current.revision?.processed ?? {} },
        })).pipe(Effect.as(ledger.revision?.observed === revision ? "redelivered" : "moved")),
      ),
    startOver: (ref) => change(ref, () => emptyLedger),
    recordStackedOnClosed: () => Effect.succeed("unchanged"),
    clearStackedOnClosed: () => Effect.succeed("unchanged"),
  } satisfies Authority;
});

type EndStep = Extract<Step, { readonly kind: "end" }>;

interface ActiveRun extends RunStart {
  readonly end: Deferred.Deferred<EndStep>;
}

interface AgentState {
  readonly active: ReadonlyArray<ActiveRun>;
  readonly started: ReadonlyArray<RunStart>;
  readonly ended: ReadonlyArray<RunStart>;
}

const runStartOf = ({ pull, admission, input }: RunStart): RunStart => ({ pull, admission, input });

const fakeAgent = Effect.fn("TriggerToRunHarness.fakeAgent")(function* (
  coordination: CoordinationService,
  failingReleases: Ref.Ref<ReadonlySet<WorkItemKey>>,
) {
  const facts = yield* Provider;
  const store = yield* TriggerObservationStore;
  const state = yield* Ref.make<AgentState>({ active: [], started: [], ended: [] });

  const work = Effect.fn("TriggerToRunHarness.work")(function* (
    admission: TriggerAdmission,
    pull: PullNumber,
    runStarted: Effect.Effect<void>,
  ) {
    const item = admission.event.key;
    const operation = operationKeyOf(admission, admission.subscription.operation);
    yield* store.putAll([admission]);
    const claim = yield* coordination.claim(item, { operation, lineage: admission.lineage });
    yield* runStarted;
    const run: ActiveRun = {
      pull,
      admission: admissionKey(admission),
      input: inputOf((yield* Ref.get(facts)).pulls[pull]),
      end: yield* Deferred.make<EndStep>(),
    };
    yield* Ref.update(state, (current) => ({
      ...current,
      active: [...current.active, run],
      started: [...current.started, runStartOf(run)],
    }));
    const { outcome, releaseFails } = yield* Deferred.await(run.end);
    yield* TestClock.adjust(runDuration);
    const view = yield* coordination.recordAttempt(item, {
      operation,
      outcome: outcome === "done" ? "succeeded" : "failed",
      lineage: admission.lineage,
    });
    const exhausted = outcome === "failed" && view.counters(operation).exhausted;
    if (exhausted)
      yield* coordination.park(
        item,
        ParkReason.cases.Exhausted.make({ reason: "the agent failed three times" }),
        operation,
      );
    if (outcome === "done") yield* store.complete(admission, "acted");
    if (releaseFails) yield* Ref.update(failingReleases, (failing) => new Set([...failing, keyOf(item)]));
    yield* coordination.release(item, claim).pipe(Effect.ignore);
    yield* Ref.update(state, (current) => ({
      ...current,
      active: current.active.filter((active) => active !== run),
      ended: [...current.ended, runStartOf(run)],
    }));
    return outcome === "done" || exhausted ? ("completed" as const) : ("retry" as const);
  });

  return {
    state,
    service: Struct.assign(WorkflowRun.defaultValue(), {
      execute: (admission: TriggerAdmission, runStarted: Effect.Effect<void> = Effect.void) => {
        const pull = pullOfItem(keyOf(admission.event.key));
        return pull === undefined
          ? Effect.die("the Scheduler offered a Work item that the provider does not have")
          : work(admission, pull, runStarted).pipe(Effect.orDie);
      },
      itemsInFlight: Effect.map(
        Ref.get(state),
        ({ active }): ReadonlySet<WorkItemKey> => new Set(active.map(({ pull }) => itemOf(pull))),
      ),
    }),
  };
});

const settle = Effect.fn("TriggerToRunHarness.settle")(function* () {
  yield* Effect.forEach(Array.from({ length: settleRounds }), () => Effect.yieldNow, {
    concurrency: 1,
    discard: true,
  });
});

const noOwner = (detail: string): Owner => ({ by: "none", detail });

export const observeHistory = Effect.fn("TriggerToRunHarness.observeHistory")(
  function* (history: History) {
    yield* TestClock.setTime(startMillis);
    const facts = yield* Provider;
    const store = yield* TriggerObservationStore;
    const failingReleases = yield* Ref.make<ReadonlySet<WorkItemKey>>(new Set());
    const coordination = yield* withWriteSignals(
      coordinationFromAuthority(memoryAuthority(Effect.orDie(store.processed), failingReleases)),
    );
    const registry = readOnlyRegistry(registryState);
    const observation = yield* observationWith({
      workflows: workflowService(yield* Ref.make(record(true, document))),
      coordination,
      sources: [githubPullRequestTriggerSourceOf(yield* GitHubClient, registry.state)],
      store,
      bus: yield* makeDaemonEventBus,
      tracker: yield* IssueTracker,
      registry,
    });
    yield* Effect.yieldNow;
    yield* observation.refresh;
    const agent = yield* fakeAgent(coordination, failingReleases);
    const scheduler = yield* makeScheduler({
      globalLimit: 1,
      perWorkspaceLimit: 1,
      dailyBudget: 10_000,
    }).pipe(
      Effect.provideService(TriggerObservation, observation),
      Effect.provideService(WorkspaceRegistry, registry),
      Effect.provideService(WorkflowRun, agent.service),
    );
    yield* scheduler.dispatchOnChange(Effect.void).pipe(Effect.forkScoped);
    yield* settle();
    const unheldClaims = yield* Ref.make<ReadonlyArray<ActiveClaim>>([]);

    const ownerOf = Effect.fn("TriggerToRunHarness.ownerOf")(function* (pull: PullNumber) {
      const { active } = yield* Ref.get(agent.state);
      if (active.some((run) => run.pull === pull)) return { by: "agent" } satisfies Owner;
      const queue = yield* observation.queue.pipe(Effect.orDie);
      if (queue.queued.some(({ workItem }) => workItem === queueItemOf(pull)))
        return { by: "cogwork", reason: "queued" } satisfies Owner;
      const waiting = queue.waiting.find(({ workItem }) => workItem === queueItemOf(pull));
      if (waiting !== undefined) return { by: "cogwork", reason: waiting.reason } satisfies Owner;
      const view = yield* coordination.read(refOf(pull)).pipe(Effect.orDie);
      if (view.park !== null) return { by: "person", reason: view.park.reason._tag } satisfies Owner;
      const gate = view.gate({ workflow: subscription.workflow, operation: subscription.operation });
      return Predicate.isTagged(gate, "AwaitingRetry")
        ? ({ by: "cogwork", reason: "retry" } satisfies Owner)
        : noOwner(gate._tag);
    });

    const endRun = Effect.fn("TriggerToRunHarness.endRun")(function* (step: EndStep) {
      const run = (yield* Ref.get(agent.state)).active.find((active) => active.pull === step.pull);
      if (run !== undefined) yield* Deferred.succeed(run.end, step);
    });

    const apply = (step: Step) => {
      if (step.kind === "end") return endRun(step);
      if (step.kind === "wait") return TestClock.adjust(Duration.minutes(step.minutes));
      if (step.kind === "heartbeat")
        return sweepUnheldClaims(unheldClaims).pipe(
          Effect.provideService(Scheduler, Scheduler.of(scheduler)),
          Effect.provideService(Coordination, coordination),
          Effect.provideService(WorkflowRun, agent.service),
          Effect.orDie,
        );
      return Ref.update(facts, (current) => factsAfter(current, step)).pipe(
        Effect.andThen(TestClock.adjust(providerPollInterval)),
      );
    };

    const observeStep = Effect.fn("TriggerToRunHarness.observeStep")(function* (step: Step) {
      const before = yield* Ref.get(agent.state);
      yield* apply(step);
      yield* settle();
      const after = yield* Ref.get(agent.state);
      const claims = yield* coordination.activeClaimsByUs.pipe(Effect.orDie);
      return {
        owners: { 1: yield* ownerOf(1), 2: yield* ownerOf(2) },
        started: after.started.slice(before.started.length),
        ended: after.ended.slice(before.ended.length),
        active: after.active.map(({ pull }) => pull),
        claimed: pullNumbers.filter((pull) => claims.some(({ item }) => keyOf(item) === itemOf(pull))),
      } satisfies StepObservation;
    });

    return yield* Effect.forEach(history, observeStep, { concurrency: 1 });
  },
  Effect.provide(
    Layer.mergeAll(
      githubLayer,
      memoryTriggerObservationStoreLayer,
      emptyIssueTrackerLayer,
      runLedgerLayer,
      coordinationWritesLayer,
    ).pipe(Layer.provideMerge(Provider.layer)),
  ),
);
