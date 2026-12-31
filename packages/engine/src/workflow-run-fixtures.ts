import {
  AttemptRecord,
  Claim,
  HandbackRecord,
  localOwnerId,
  type ParkReason,
  ParkRecord,
  type PluginContribution,
  Principal,
  type StructuredOutputCompleteValue,
  type WorkItemRef,
} from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import * as CredentialStore from "./connections/credential-store";
import { ContextAssembler } from "./context-assembler";
import { Coordination, type CoordinationService, fold } from "./coordination";
import * as BranchLease from "./git/branch-lease";
import { fullHarnessExecution, Harness, type HarnessRunner, make as makeHarness } from "./harness";
import {
  emptyLayer as emptyIssueTrackerLayer,
  IssueTracker,
  type IssueTrackerService,
} from "./issue-tracker/issue-tracker";
import { PluginManager } from "./plugin";
import { emptyRegistry, type RegistryState } from "./projector";
import { readOnlyRegistry, WorkspaceRegistry, type WorkspaceRegistryService } from "./registry-service";
import { layer as runControlLayer } from "./run-control";
import { RunLedger } from "./run-ledger";
import { SlackWrite } from "./slack-write";
import {
  emptyService as emptySourceControl,
  SourceControlProvider,
  type SourceControlProviderService,
} from "./source-control";
import type { StackSelection } from "./stack-selection";
import { engineTestLayer } from "./testing/engine-test-layer";
import { LogProbe } from "./testing/log-probe";
import { toolGateTestLayer } from "./tool-gate-fixtures";
import { TriggerObservation } from "./triggers/trigger-observation";
import type { TriggerAdmissionWithoutProse } from "./triggers/trigger-observation-admission";
import { processedRevisions } from "./triggers/trigger-observation-fixtures";
import {
  memoryTriggerObservationStoreLayer,
  TriggerObservationStore,
  type TriggerObservationStoreService,
} from "./triggers/trigger-observation-store";
import { Recheck } from "./triggers/trigger-source";
import { Workflows, type WorkflowsService } from "./workflow";
import {
  WorkflowActionPlanStore,
  type WorkflowActionPlanStoreService,
  memoryLayer as workflowActionPlanStoreLayer,
} from "./workflow-action-plan-store";
import { memoryLayer as workflowArtifactStoreLayer } from "./workflow-artifact-store";
import { make as makeNotifications, WorkflowNotifications } from "./workflow-notification";
import { make as makeWorkflowRun } from "./workflow-run";
import { harnessName, workflowService } from "./workflow-run-documents-fixtures";

const makeCoordination = (processedAdmissions: Effect.Effect<ReadonlyArray<TriggerAdmissionWithoutProse>>) =>
  Effect.gen(function* () {
    const attempts = yield* Ref.make<ReadonlyArray<AttemptRecord>>([]);
    const parks = yield* Ref.make<ReadonlyArray<ParkRecord>>([]);
    const handbacks = yield* Ref.make<ReadonlyArray<HandbackRecord>>([]);
    const observed = yield* Ref.make("1000");
    const claims = yield* Ref.make(0);
    const claimedStacks = yield* Ref.make<ReadonlyArray<StackSelection | undefined>>([]);
    const activeClaim = yield* Ref.make<Claim | null>(null);
    const read = (_ref?: WorkItemRef) =>
      Effect.all(
        [
          Ref.get(attempts),
          Ref.get(parks),
          processedAdmissions,
          Ref.get(handbacks),
          Ref.get(observed),
          Ref.get(activeClaim),
          Clock.currentTimeMillis,
        ],
        { concurrency: 1 },
      ).pipe(
        Effect.map(
          ([
            currentAttempts,
            currentParks,
            currentProcessed,
            currentHandbacks,
            currentObserved,
            currentClaim,
            nowMillis,
          ]) =>
            fold(
              {
                claim: currentClaim,
                attempts: currentAttempts,
                handbacks: currentHandbacks,
                parks: currentParks,
                revision: { observed: currentObserved, processed: processedRevisions(currentProcessed) },
              },
              "cogwork",
              nowMillis,
            ),
        ),
      );
    return {
      service: {
        fold,
        read,
        stackedOnIn: () => Effect.die("unused"),
        activeClaimsByUs: Effect.die("unused"),
        claim: (_ref, { stackSelection, ...input }) =>
          Ref.update(claims, (current) => current + 1).pipe(
            Effect.andThen(Ref.update(claimedStacks, (current) => [...current, stackSelection])),
            Effect.map(() => Claim.make({ ...input, by: "cogwork", claimedAtMillis: 1 })),
            Effect.tap((claim) => Ref.set(activeClaim, claim)),
          ),
        release: () => Ref.set(activeClaim, null),
        recordAttempt: (_ref, input) =>
          Ref.update(attempts, (current) => [
            ...current,
            AttemptRecord.make({ ...input, atMillis: input.atMillis ?? current.length + 1 }),
          ]).pipe(Effect.andThen(read())),
        park: (_ref, reason: ParkReason, operation) =>
          Ref.update(parks, (current) => [
            ...current,
            ParkRecord.make({
              reason,
              operation,
              atMillis: current.length + 1,
            }),
          ]).pipe(Effect.andThen(read())),
        handBack: (_ref, input) =>
          Ref.update(handbacks, (current) => [
            ...current,
            HandbackRecord.make({ by: input.by, atMillis: 2_000, note: input.note ?? null }),
          ]).pipe(Effect.andThen(read())),
        observe: () => Effect.succeed("moved"),
        startOver: () => Effect.die("unused"),
        recordStackedOnClosed: () => Effect.die("unused"),
        clearStackedOnClosed: () => Effect.die("unused"),
        recordStackedOnMerged: () => Effect.die("unused"),
      } satisfies CoordinationService,
      attempts,
      parks,
      processed: Effect.map(processedAdmissions, (admissions) => admissions.at(-1)?.event.revision ?? null),
      observed,
      claims,
      claimedStacks,
      handbacks,
    };
  });

const encodeJson = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

export const resultEvent = (object: StructuredOutputCompleteValue["object"]) =>
  Effect.map(encodeJson(object).pipe(Effect.orDie), (raw) => ({
    type: "CUSTOM" as const,
    name: "structured-output.complete" as const,
    value: { object, raw },
  }));

export const requirements = Layer.mergeAll(
  engineTestLayer(),
  BranchLease.layer,
  Layer.succeed(Principal, { id: localOwnerId }),
  emptyIssueTrackerLayer,
  Layer.succeed(WorkspaceRegistry, readOnlyRegistry(emptyRegistry)),
  workflowActionPlanStoreLayer,
  workflowArtifactStoreLayer,
  runControlLayer,
  CredentialStore.layerEnv,
  toolGateTestLayer,
  NodeServices.layer,
  FetchHttpClient.layer,
  Layer.mock(SlackWrite, {
    sendMessage: () => Effect.die("unused"),
    replyInThread: () => Effect.die("unused"),
    addReaction: () => Effect.die("unused"),
    draftReply: () => Effect.die("unused"),
  }),
  Layer.mock(ContextAssembler, {
    assemble: ({ operatingInstructions }) =>
      Effect.succeed({
        layers: [
          {
            kind: "operating-instructions",
            source: "workflow-operation",
            content: Predicate.isString(operatingInstructions)
              ? operatingInstructions
              : `${operatingInstructions.instructionPackage}:${operatingInstructions.instruction}`,
          },
        ],
        operatingInstructionsName: "workflow-operation",
        operatingInstructionsPath: "/tmp/workflow-operation",
        operatingInstructionResources: [],
        sources: [],
      }),
    cleanup: () => Effect.void,
  }),
);

export interface HarnessBehavior {
  readonly sessionKind?: HarnessRunner["sessionKind"];
  readonly projectedMembers?: HarnessRunner["projectedMembers"];
  readonly preflight?: HarnessRunner["preflight"];
  readonly run?: HarnessRunner["run"];
  readonly coordination?: (service: CoordinationService) => CoordinationService;
  readonly observationStore?: (service: TriggerObservationStoreService) => TriggerObservationStoreService;
  readonly actionPlans?: (service: WorkflowActionPlanStoreService) => WorkflowActionPlanStoreService;
  readonly issueTracker?: IssueTrackerService;
  readonly registry?: RegistryState;
  readonly workspaceRegistry?: WorkspaceRegistryService;
  readonly pluginContributions?: Effect.Effect<ReadonlyArray<PluginContribution>>;
  readonly sourceControl?: SourceControlProviderService;
  readonly recheck?: Recheck;
  readonly openReason?: string;
}

export const probedRequirements = Layer.merge(requirements, LogProbe.captureLayer);

export const refusedRunUpdates = Effect.fn("WorkflowRunTest.refusedRunUpdates")(function* () {
  const entries = yield* (yield* LogProbe).entries;
  return yield* Effect.filter(entries, ({ message }) =>
    Effect.map(encodeJson(message).pipe(Effect.orDie), (text) => text.includes("refused a status change")),
  );
});

export const testProgram = (
  objects: ReadonlyArray<unknown>,
  behavior: HarnessBehavior = {},
  service: WorkflowsService = workflowService,
) =>
  Effect.gen(function* () {
    const output = yield* Ref.make(objects);
    const baseObservationStore = yield* TriggerObservationStore;
    const coordination = yield* makeCoordination(Effect.orDie(baseObservationStore.processed));
    const observationStore = behavior.observationStore?.(baseObservationStore) ?? baseObservationStore;
    const baseActionPlans = yield* WorkflowActionPlanStore;
    const notifications = yield* makeNotifications;
    const observation = yield* TriggerObservation;
    const issueTracker = behavior.issueTracker ?? (yield* IssueTracker);
    const registry = behavior.workspaceRegistry ?? readOnlyRegistry(behavior.registry ?? emptyRegistry);
    const harness = makeHarness([
      {
        name: harnessName,
        sessionKind: behavior.sessionKind ?? "owned-transcript",
        projectedMembers: behavior.projectedMembers ?? ["Tools"],
        planMiddleware: ["sandbox", "persistence", "instruction-context"],
        execution: fullHarnessExecution,
        capabilities: {
          authenticationModes: ["host"],
          session: { affinity: "portable", fork: false, humanAttach: false },
          structuredOutput: "native",
          policyFidelity: { commands: "exact", network: "exact" },
          fileEventFidelity: "absent",
          usageQuality: "none",
          readinessDiagnostics: false,
          journal: false,
          takeover: false,
        },
        authentication: { mode: "host", reference: "test" },
        catalog: { models: [] },
        readiness: () =>
          Effect.succeed({
            operational: { status: "ready", retryable: false, diagnostic: "ready" },
            installation: { status: "installed", version: "1" },
            compatibility: { status: "compatible", requirement: null },
            authentication: { mode: "host", status: "available", diagnostic: "ready" },
            diagnostics: [],
          }),
        preflight: behavior.preflight ?? (() => Effect.void),
        run:
          behavior.run ??
          (() =>
            Stream.fromEffect(
              Ref.modify(output, ([next, ...rest]) => [next, rest]).pipe(Effect.flatMap(resultEvent)),
            )),
      },
    ]);
    const runner = yield* makeWorkflowRun.pipe(
      Effect.provideService(Workflows, service),
      Effect.provideService(
        Coordination,
        behavior.coordination?.(coordination.service) ?? coordination.service,
      ),
      Effect.provideService(TriggerObservationStore, observationStore),
      Effect.provideService(
        WorkflowActionPlanStore,
        behavior.actionPlans?.(baseActionPlans) ?? baseActionPlans,
      ),
      Effect.provideService(Harness, harness),
      Effect.provideService(PluginManager, {
        overview: Effect.die("unused"),
        install: () => Effect.die("unused"),
        uninstall: () => Effect.die("unused"),
        contributions: () => behavior.pluginContributions ?? Effect.succeed([]),
      }),
      Effect.provideService(IssueTracker, issueTracker),
      Effect.provideService(WorkspaceRegistry, registry),
      Effect.provideService(WorkflowNotifications, notifications),
      Effect.provideService(SourceControlProvider, behavior.sourceControl ?? emptySourceControl),
      Effect.provideService(TriggerObservation, {
        ...observation,
        recheck: () =>
          Effect.succeed(
            behavior.recheck ?? Recheck.Matches({ workContext: undefined, stackSelection: undefined }),
          ),
        openReason: () => Effect.succeed(Option.fromNullishOr(behavior.openReason)),
      }),
    );
    return { runner, coordination, notifications, observationStore };
  }).pipe(Effect.provide(memoryTriggerObservationStoreLayer));

export const previousResultIssues = Effect.fn("WorkflowRunTest.previousResultIssues")(function* () {
  const ledger = yield* RunLedger;
  const plans = yield* Effect.forEach(yield* ledger.listRuns(10), ({ id }) => ledger.getRunPlan(id), {
    concurrency: 1,
  });
  return plans
    .flatMap((plan) => plan?.operatingInstructions.resources ?? [])
    .filter(({ source }) => source === "previous-result-issues")
    .map(({ content }) => content);
});

export const runSessions = Effect.fn("WorkflowRunTest.runSessions")(function* () {
  const ledger = yield* RunLedger;
  const runs = yield* ledger.listRuns(10);
  const plans = yield* Effect.forEach(runs, ({ id }) => ledger.getRunPlan(id), { concurrency: 1 });
  return {
    sessions: new Set(runs.map(({ session }) => session)).size,
    requests: plans.map((plan) => plan?.messages[0]?.content ?? "").sort(),
  };
});
