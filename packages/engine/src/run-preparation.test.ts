import {
  BranchName,
  Cause,
  type HandbackRecord,
  HarnessName,
  NeedIdentity,
  type PluginContribution,
  PluginContributionLoad,
  RunId,
  SessionId,
  StackedOn,
  WorkflowOperation,
  WorkItemId,
  WorkItemRef,
  WorkspaceConfig,
  WorkspaceId,
} from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import * as CredentialStore from "./connections/credential-store";
import { ContextAssembler } from "./context-assembler";
import { Coordination, fold } from "./coordination";
import * as BranchLease from "./git/branch-lease";
import { type EnsureOptions, WorktreeManager } from "./git/worktree";
import {
  fullHarnessExecution,
  Harness,
  HarnessError,
  type HarnessRunner,
  make as makeHarness,
} from "./harness";
import { PluginManager } from "./plugin";
import type { RegisteredWorkspace } from "./projector";
import { RequestCaller } from "./request-budget";
import { RunLedger } from "./run-ledger";
import { HarnessPreflight } from "./run-plan-resolution";
import { catalog, publishingCatalog, publishingTransitions } from "./run-plan-resolution-fixtures";
import { make as makeRunPreparation, type RunPreparationInput } from "./run-preparation";
import { engineTestLayer } from "./testing/engine-test-layer";
import {
  linearConnection,
  linearGatedServer,
  noInitializeEndpoint,
  toolGateTestLayer,
} from "./tool-gate-fixtures";
import { TriggerAdmission } from "./triggers/trigger-observation-admission";
import { memoryLayer as workflowArtifactStoreLayer } from "./workflow-artifact-store";

const harnessName = HarnessName.make("scripted");
const signedOutHarness = HarnessName.make("signed-out");
const priorAttempt = RunId.make("run-prior");
const priorSession = SessionId.make("session-prior");
const priorWorkItem = WorkItemId.make("issue:cogwork:%2342");
const runWorkspace = WorkspaceId.make("cogwork");

const operation = Schema.decodeEffect(WorkflowOperation)({
  id: "implement",
  name: "Implement",
  instructionPackage: "implement-agent",
  instruction: "Build it.",
  permissionProfile: "full",
  commands: { allow: [], deny: [] },
  connections: [],
  requires: [],
  model: { harness: "scripted", model: null, options: [] },
  forEach: null,
  questions: [],
  transitions: [],
  hints: [],
});

const admission = Schema.decodeEffect(TriggerAdmission)({
  event: {
    key: WorkItemRef.cases.Issue.make({ workspace: WorkspaceId.make("cogwork"), id: WorkItemId.make("#42") }),
    revision: "r1",
    cause: Cause.cases.Unknown.make({}),
    atMillis: 5_000,
    entry: "github.issue-labeled",
    workspace: "cogwork",
  },
  subscription: {
    workflow: "coding",
    trigger: "labeled",
    operation: "implement",
    entry: "github.issue-labeled",
    parameters: [],
    workspaces: [],
    catchUp: null,
  },
  lineage: { root: "issue:cogwork:%2342", parent: priorAttempt, hop: 1 },
});

const workspaceConfig = Schema.decodeEffect(WorkspaceConfig)({
  id: "cogwork",
  displayName: "cogwork",
  checkoutPath: "/cogwork",
  issueTracker: { type: "github" },
});

const scriptedRunner = (name: HarnessName, preflight: HarnessRunner["preflight"]): HarnessRunner => ({
  name,
  sessionKind: "owned-transcript",
  projectedMembers: ["Tools"],
  planMiddleware: ["sandbox"],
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
  preflight,
  run: () => Stream.die("unexpected Harness run"),
});

class EnsuredCheckouts extends Context.Service<
  EnsuredCheckouts,
  Ref.Ref<ReadonlyArray<EnsureOptions | undefined>>
>()("@cogwork/engine/run-preparation.test/EnsuredCheckouts") {
  static readonly layer = Layer.effect(
    EnsuredCheckouts,
    Ref.make<ReadonlyArray<EnsureOptions | undefined>>([]),
  );
}

const testLayer = (
  handbacks: ReadonlyArray<HandbackRecord>,
  {
    stackedOn = null,
    pluginContributions,
  }: {
    readonly stackedOn?: StackedOn | null;
    readonly pluginContributions?: ReadonlyArray<PluginContribution>;
  } = {},
) =>
  Layer.mergeAll(
    engineTestLayer(),
    BranchLease.layer,
    Layer.unwrap(
      Effect.gen(function* () {
        const ensured = yield* EnsuredCheckouts;
        return Layer.mock(WorktreeManager, {
          ensure: (_workspace, _item, options) =>
            Ref.update(ensured, (calls) => [...calls, options]).pipe(
              Effect.map(() => ({
                branch: BranchName.make("42"),
                path: "/worktrees/42",
                created: false,
                shared: false,
                operationInProgress: null,
              })),
            ),
        });
      }),
    ).pipe(Layer.provideMerge(EnsuredCheckouts.layer)),
    workflowArtifactStoreLayer,
    CredentialStore.layerEnv,
    NodeServices.layer,
    FetchHttpClient.layer,
    Layer.succeed(
      Harness,
      makeHarness([
        scriptedRunner(harnessName, () => Effect.void),
        scriptedRunner(signedOutHarness, () =>
          Effect.fail(
            new HarnessError({ reason: "credential", retryable: true, message: "Harness signed out" }),
          ),
        ),
      ]),
    ),
    Layer.mock(Coordination, {
      fold,
      read: () =>
        Effect.succeed(
          fold(
            {
              claim: null,
              attempts: [],
              handbacks,
              parks: [],
              revision: { observed: "r1", processed: {} },
              stackedOn,
            },
            "cogwork",
            0,
          ),
        ),
    }),
    Layer.mock(PluginManager, { contributions: () => Effect.succeed(pluginContributions ?? []) }),
    toolGateTestLayer,
    Layer.mock(ContextAssembler, {
      assemble: () =>
        Effect.succeed({
          layers: [],
          operatingInstructionsName: "implement-agent",
          operatingInstructionsPath: "/instructions/implement-agent",
          operatingInstructionResources: [],
          sources: [],
        }),
      cleanup: () => Effect.void,
    }),
  );

const seedPriorAttempt = Effect.fn("RunPreparationTest.seedPriorAttempt")(function* () {
  const ledger = yield* RunLedger;
  yield* ledger.insertSession({
    kind: "owned-transcript",
    id: priorSession,
    workspace: runWorkspace,
    harness: harnessName,
    createdAtMillis: 1,
  });
  yield* ledger.insertRun({
    id: priorAttempt,
    workspace: runWorkspace,
    workItem: priorWorkItem,
    operation: "implement",
    harness: harnessName,
    branch: null,
    session: priorSession,
    usage: null,
    status: "failed",
    startedAtMillis: 1,
    endedAtMillis: 2,
  });
});

const input = Effect.fn("RunPreparationTest.input")(function* (pendingPlanAttempt: RunId | null) {
  return {
    admission: yield* admission,
    workspace: {
      source: "test",
      repository: "owner/cogwork",
      contributions: [],
      config: yield* workspaceConfig,
    } satisfies RegisteredWorkspace,
    branch: BranchName.make("42"),
    operation: yield* operation,
    harness: harnessName,
    catalog: yield* catalog,
    run: { id: RunId.make("run-next"), workspace: runWorkspace, startedAtMillis: 6_000 },
    pendingPlanAttempt,
    resend: null,
  } satisfies RunPreparationInput;
});

const handback: HandbackRecord = { by: "taylor", atMillis: 7_000, note: "Use the smaller fix." };

describe("Run preparation", () => {
  it.effect.each([
    { name: "mints a Session when nothing resumes", handbacks: [], pending: null, resumes: false },
    { name: "resumes the Session of a pending plan", handbacks: [], pending: priorAttempt, resumes: true },
    {
      name: "resumes the Session of a handed-back attempt",
      handbacks: [handback],
      pending: null,
      resumes: true,
    },
  ])("$name", ({ handbacks, pending, resumes }) =>
    Effect.gen(function* () {
      yield* seedPriorAttempt();
      const preparation = yield* makeRunPreparation;

      const prepared = yield* preparation.prepare(yield* input(pending));

      assert.deepStrictEqual(
        {
          resumedSession: prepared.session === priorSession,
          ensured: (yield* Ref.get(yield* EnsuredCheckouts)).map((options) => ({
            resume: options?.resume,
            startPoint: options?.startPoint,
          })),
          handback: prepared.handback,
        },
        {
          resumedSession: resumes,
          ensured: [{ resume: resumes, startPoint: undefined }],
          handback: handbacks[0] ?? null,
        },
      );
    }).pipe(
      Effect.provideService(RequestCaller, "run-critical"),
      Effect.provide(testLayer(handbacks)),
      Effect.scoped,
    ),
  );

  const stackedOn = StackedOn.make({ pullRequest: 41, headBranch: BranchName.make("41-below"), stack: 7 });

  it.effect("cuts a stacked item from the head branch it is stacked on", () =>
    Effect.gen(function* () {
      const preparation = yield* makeRunPreparation;

      yield* preparation.prepare(yield* input(null));

      const ensured = yield* Ref.get(yield* EnsuredCheckouts);
      assert.deepStrictEqual(
        ensured.map((options) => options?.startPoint),
        [stackedOn.headBranch],
      );
    }).pipe(
      Effect.provideService(RequestCaller, "run-critical"),
      Effect.provide(testLayer([], { stackedOn })),
      Effect.scoped,
    ),
  );

  it.effect.each([
    { name: "gives the push to the Engine for an Operation without the stack Tools", publishes: false },
    { name: "gives the push to the agent for an Operation with the stack Tools", publishes: true },
  ])("$name", ({ publishes }) =>
    Effect.gen(function* () {
      const preparation = yield* makeRunPreparation;
      const base = yield* input(null);
      const publishing = {
        ...base,
        operation: { ...base.operation, transitions: publishingTransitions },
        catalog: publishingCatalog(base.catalog),
      };

      const prepared = yield* preparation.prepare(publishes ? publishing : base);

      const owner = publishes ? "agent" : "engine";
      const ensured = yield* Ref.get(yield* EnsuredCheckouts);
      assert.deepStrictEqual(
        { ensured: ensured.map((options) => options?.pushOwner), push: prepared.push },
        { ensured: [owner], push: { owner, workspaceBaseBranch: "main" } },
      );
    }).pipe(
      Effect.provideService(RequestCaller, "run-critical"),
      Effect.provide(testLayer([])),
      Effect.scoped,
    ),
  );

  const githubNeed = NeedIdentity.make("connection:github");
  const linearNeed = NeedIdentity.make(linearGatedServer.identity);
  const linearServer = (endpoint: string): PluginContribution => ({
    id: linearNeed,
    authority: "plugin:linear",
    kind: "mcp-server",
    localName: "linear",
    summary: "Linear MCP server",
    file: "/plugins/linear/mcp/linear.json",
    load: PluginContributionLoad.cases.Loaded.make({
      mcpServer: {
        endpoint,
        secretEnv: null,
        tools: linearGatedServer.tools,
        reads: [],
        credentialAvailable: true,
        connectionId: linearConnection,
      },
    }),
  });
  const passed = HarnessPreflight.Passed({
    name: harnessName,
    projectedMembers: ["Tools"],
    middleware: ["sandbox"],
    sessionKind: "owned-transcript",
  });
  const requiringOperation = (harness: HarnessName | null, requires: ReadonlyArray<NeedIdentity>) =>
    Effect.map(operation, (decoded) => ({
      ...decoded,
      requires,
      model: { ...decoded.model, harness },
    }));

  it.effect.each([
    {
      name: "no Harness is selected",
      harness: null,
      requires: [githubNeed],
      readyNeeds: [githubNeed],
      servers: [],
      preflight: HarnessPreflight.Unselected(),
    },
    {
      name: "a required need is not ready, without probing the Harness",
      harness: signedOutHarness,
      requires: [githubNeed],
      readyNeeds: [],
      servers: [],
      preflight: HarnessPreflight.NeedMissing({ need: githubNeed }),
    },
    {
      name: "the Harness preflight fails",
      harness: signedOutHarness,
      requires: [githubNeed],
      readyNeeds: [githubNeed],
      servers: [],
      preflight: HarnessPreflight.Failed({ name: signedOutHarness, message: "Harness signed out" }),
    },
    {
      name: "the Harness preflight passes",
      harness: harnessName,
      requires: [githubNeed],
      readyNeeds: [githubNeed],
      servers: [],
      preflight: passed,
    },
    {
      name: "a required MCP server fails initialize",
      harness: harnessName,
      requires: [linearNeed],
      readyNeeds: [linearNeed],
      servers: [linearServer(noInitializeEndpoint)],
      preflight: HarnessPreflight.McpServerUnready({
        need: linearNeed,
        reason: "initialize returned HTTP 503",
      }),
    },
    {
      name: "a required MCP server answers initialize and tools/list",
      harness: harnessName,
      requires: [linearNeed],
      readyNeeds: [linearNeed],
      servers: [linearServer(linearGatedServer.endpoint)],
      preflight: passed,
    },
  ])("reports $name", ({ harness, requires, readyNeeds, servers, preflight }) =>
    Effect.gen(function* () {
      const preparation = yield* makeRunPreparation;

      assert.deepStrictEqual(
        yield* preparation.preflight(
          yield* requiringOperation(harness, requires),
          { defaultHarness: null, readyNeeds },
          yield* admission,
        ),
        preflight,
      );
    }).pipe(Effect.provide(testLayer([], { pluginContributions: servers })), Effect.scoped),
  );
});
