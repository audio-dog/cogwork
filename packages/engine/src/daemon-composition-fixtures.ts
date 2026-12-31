import {
  ConnectionSource,
  connectionIdOf,
  DaemonRpcs,
  DefaultSettingLevel,
  HarnessName,
  IssueTrackerType,
  OperationSettingScope,
  OperationSettingUpdate,
  SourceControlType,
  type StructuredOutputCompleteValue,
  WorkspaceState,
} from "@cogwork/contracts";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";
import * as NetAddress from "effect/net/NetAddress";
import * as Path from "effect/Path";
import * as Redacted from "effect/Redacted";
import * as RpcClient from "effect/rpc/RpcClient";
import * as RpcServer from "effect/rpc/RpcServer";
import * as Schema from "effect/Schema";
import * as Socket from "effect/socket/Socket";
import * as SocketServer from "effect/socket/SocketServer";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";
import { vi } from "vitest";

import * as CredentialStore from "./connections/credential-store";
import * as ContextAssembler from "./context-assembler";
import * as Daemon from "./daemon";
import { Git, type GitService } from "./git/git";
import { WorktreeManager, type WorktreeManagerService } from "./git/worktree";
import { fullHarnessExecution, type HarnessRunner } from "./harness";
import { PerformanceHealthSource } from "./performance-health-source";
import * as RunLedger from "./run-ledger";
import { inMemoryGateServer } from "./tool-gate-fixtures";

export const harnessName = HarnessName.make("scripted");
export const githubType = IssueTrackerType.make("github");
export const githubSourceControl = SourceControlType.make("github");
const structuredOutput = {
  summary: "Ready for implementation",
  stuck: false,
  answers: { role: "ready-for-agent" },
  inputs: { comment: "Ready for implementation.", hand_off: "" },
};

const encodeJson = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

export const resultEvent = (object: StructuredOutputCompleteValue["object"]) =>
  Effect.map(encodeJson(object).pipe(Effect.orDie), (raw) => ({
    type: "CUSTOM" as const,
    name: "structured-output.complete" as const,
    value: { object, raw },
  }));

export const runner: HarnessRunner = {
  name: harnessName,
  sessionKind: "owned-transcript",
  projectedMembers: [],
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
  preflight: () => Effect.void,
  run: () => Stream.fromEffect(resultEvent(structuredOutput)),
};

type Reconcile = WorktreeManagerService["reconcile"];

export const reconcileWorktrees = vi.fn<
  (...reconciled: Parameters<Reconcile>) => Effect.Effect<Effect.Success<ReturnType<Reconcile>>>
>(() => Effect.succeed({ tornDown: [], reaped: [] }));

export const worktreeLayer = Layer.succeed(WorktreeManager, {
  withRunOwnershipLock: (effect) => effect,
  tryWithMaintenanceLock: Effect.asSome,
  ensure: () => Effect.die("unused"),
  setup: () => Effect.die("unused"),
  operationInProgress: () => Effect.die("unused"),
  pullRequestReadiness: () => Effect.die("unused"),
  branchPosition: () => Effect.die("unused"),
  pushBranch: () => Effect.die("unused"),
  forcePushBranch: () => Effect.die("unused"),
  pushBranchIfAhead: () => Effect.die("unused"),
  list: () => Effect.succeed([]),
  remove: () => Effect.void,
  itemBranch: () => Effect.succeed(null),
  removeItemWorktree: () => Effect.void,
  reconcile: (workspace, retention, now, confirmRetention) =>
    reconcileWorktrees(workspace, retention, now, confirmRetention),
});

export const gitLayer = Layer.succeed(Git, {
  fetch: () => Effect.die("unused"),
  remoteBranchExists: () => Effect.die("unused"),
  addWorktree: () => Effect.die("unused"),
  removeWorktree: () => Effect.die("unused"),
  listWorktrees: () => Effect.die("unused"),
  localBranchExists: () => Effect.die("unused"),
  deleteBranch: () => Effect.die("unused"),
  fastForward: () => Effect.die("unused"),
  divergence: () => Effect.die("unused"),
  mergeBase: () => Effect.die("unused"),
  operationInProgress: () => Effect.die("unused"),
  recordedOperation: () => Effect.die("unused"),
  recordOperation: () => Effect.die("unused"),
  rebase: () => Effect.die("unused"),
  remoteUrl: () => Effect.succeed("git@github.com:owner/repo.git"),
  blockPush: () => Effect.die("unused"),
  allowPush: () => Effect.die("unused"),
  pushBranch: () => Effect.die("unused"),
  forcePushBranch: () => Effect.die("unused"),
} satisfies GitService);

const credentialsLayer = Layer.succeed(CredentialStore.CredentialStore, {
  resolveSource: () =>
    Effect.succeed({ source: "stored-key", token: Redacted.make("token"), identity: null }),
  bearerToken: () =>
    Effect.succeed({
      source: "stored-key",
      token: Redacted.make("token"),
      identity: null,
    }),
  persist: () => Effect.void,
  invalidate: () => Effect.void,
  providerKey: () => Effect.die("unused"),
  persistProviderKey: () => Effect.die("unused"),
  configureConnection: () => Effect.void,
  removeConnection: () => Effect.void,
} satisfies CredentialStore.CredentialStoreService);

export const contextAssemblerLayer = Layer.succeed(ContextAssembler.ContextAssembler, {
  assemble: () =>
    Effect.succeed({
      layers: [],
      operatingInstructionsName: "triage-agent",
      operatingInstructionsPath: "/skills",
      operatingInstructionResources: [],
      sources: [],
    }),
  cleanup: () => Effect.void,
});

export const socketServerLayer = (socket: Socket.Socket) =>
  Layer.succeed(SocketServer.SocketServer, {
    address: NetAddress.unixPathAddress("memory"),
    run: (handler) =>
      handler(socket).pipe(Effect.ignore, Effect.andThen(Deferred.await(Deferred.makeUnsafe<never>()))),
  });

const issueResponse = (labels: ReadonlyArray<string>) => ({
  node_id: "I_issue_1",
  number: 1,
  title: "Triage me",
  html_url: "https://github.com/owner/repo/issues/1",
  labels,
  assignees: [],
  body: "Please triage this issue.",
  state: "open",
  created_at: "2026-11-01T12:00:00Z",
});

const labeledEvent = (name: string, index: number) => ({
  id: index + 1,
  event: "labeled",
  label: { name },
  actor: { login: "owner" },
  created_at: "2026-11-01T12:00:00Z",
});

const decodeCommentPayload = Schema.decodeUnknownPromise(Schema.Struct({ body: Schema.String }));
const decodeLabelsPayload = Schema.decodeUnknownPromise(
  Schema.Struct({ labels: Schema.Array(Schema.String) }),
);

const jsonResponse = (body: Schema.Json = {}, status = 200) => Response.json(body, { status });

const recordComment = (comments: Array<Schema.JsonObject>) => (payload: { readonly body: string }) => {
  comments.push({
    id: 1,
    body: payload.body,
    created_at: "2026-11-01T12:01:00Z",
    author_association: "MEMBER",
    user: { login: "cogwork", type: "Bot" },
  });
  return jsonResponse({}, 201);
};

const recordLabels = (labels: Array<string>) => (payload: { readonly labels: ReadonlyArray<string> }) => {
  labels.push(...payload.labels);
  return jsonResponse(payload.labels.map((name) => ({ name })));
};

export const githubResponse =
  (labels: Array<string>, comments: Array<Schema.JsonObject>): typeof globalThis.fetch =>
  (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/user") {
      return Promise.resolve(jsonResponse({ login: "owner" }));
    }
    if (request.method === "POST" && url.pathname === "/graphql") {
      return Promise.resolve(
        jsonResponse({
          data: {
            repository: {
              pullRequests: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] },
            },
          },
        }),
      );
    }
    if (request.method === "GET" && url.pathname.endsWith("/issues/1/comments")) {
      return Promise.resolve(jsonResponse(comments));
    }
    if (request.method === "POST" && url.pathname.endsWith("/issues/1/comments")) {
      return request.json().then(decodeCommentPayload).then(recordComment(comments));
    }
    if (request.method === "POST" && url.pathname.endsWith("/issues/1/labels")) {
      return request.json().then(decodeLabelsPayload).then(recordLabels(labels));
    }
    if (request.method === "GET" && url.pathname.endsWith("/issues/1/events")) {
      return Promise.resolve(jsonResponse(labels.map(labeledEvent)));
    }
    if (request.method === "GET" && url.pathname.endsWith("/issues/1")) {
      return Promise.resolve(jsonResponse(issueResponse(labels)));
    }
    if (request.method === "GET" && url.pathname.endsWith("/issues")) {
      return Promise.resolve(jsonResponse([issueResponse(labels)]));
    }
    return Promise.resolve(jsonResponse([]));
  };

export interface CompositionScenario {
  readonly github?: typeof globalThis.fetch;
  readonly harnessRunner?: HarnessRunner;
  readonly worktrees?: Layer.Layer<WorktreeManager>;
}

function makeFixture(scenario: CompositionScenario) {
  return Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-daemon-composition-" });
    const checkoutPath = path.join(root, "repo");
    yield* fs.makeDirectory(checkoutPath);
    const labels = ["needs-triage"];
    const comments: Array<Schema.JsonObject> = [];
    const fetchStub = vi.fn<typeof globalThis.fetch>(scenario.github ?? githubResponse(labels, comments));
    vi.stubGlobal("fetch", fetchStub);
    const toServer = new TransformStream<Uint8Array, Uint8Array>();
    const toClient = new TransformStream<Uint8Array, Uint8Array>();
    const client = yield* Socket.fromTransformStream(
      Effect.succeed({ readable: toClient.readable, writable: toServer.writable }),
    );
    const server = yield* Socket.fromTransformStream(
      Effect.succeed({ readable: toServer.readable, writable: toClient.writable }),
    );
    const transport = RpcServer.layerProtocolSocketServer.pipe(Layer.provide(socketServerLayer(server)));
    const clientLayer = RpcClient.layerProtocolSocket().pipe(
      Layer.provide(Layer.succeed(Socket.Socket, client)),
      Layer.provide(Daemon.serializationLayer),
    );
    const controlStorePath = path.join(root, "control.db");
    return {
      checkoutPath,
      controlStorePath,
      fetchStub,
      clientLayer,
      serverLayer: Daemon.serverLayer({
        transport,
        toolGateServer: inMemoryGateServer,
        credentials: credentialsLayer,
        contextAssembler: contextAssemblerLayer,
        runLedger: RunLedger.layerMemoryCore,
        controlStorePath,
        controlStoreBackupDirectory: path.join(root, "cache", "backups"),
        userAgentsDir: path.join(root, ".agents"),
        worktrees: scenario.worktrees ?? worktreeLayer,
        harnessRunners: [scenario.harnessRunner ?? runner],
        appVersion: "test",
        performanceEvidenceRoot: path.join(root, "cache", "perf"),
        performanceHealth: Layer.succeed(PerformanceHealthSource, {
          snapshot: Effect.succeed({ sampledAtMillis: 0 }),
        }),
      }).pipe(Layer.provide(gitLayer)),
    };
  });
}

export class Fixture extends Context.Service<Fixture, Effect.Success<ReturnType<typeof makeFixture>>>()(
  "@cogwork/engine/daemon-composition-fixtures/Fixture",
) {}

export const serverDependencies = (fetchStub: typeof globalThis.fetch) =>
  Layer.mergeAll(
    NodeServices.layer,
    NodeCrypto.layerSecureRandom,
    NodeCrypto.layerDigest,
    Layer.succeed(FetchHttpClient.Fetch, fetchStub),
  );

export const fixtureLayer = (scenario: CompositionScenario = {}) =>
  Layer.effect(Fixture, makeFixture(scenario)).pipe(Layer.provide(NodeServices.layer));

export const testLayer = (scenario: CompositionScenario = {}) =>
  Layer.unwrap(
    Effect.map(Fixture, ({ clientLayer, fetchStub, serverLayer }) =>
      Layer.merge(serverLayer, clientLayer).pipe(Layer.provide(serverDependencies(fetchStub))),
    ),
  ).pipe(Layer.provideMerge(fixtureLayer(scenario)));

export const enableGithubWorkflow = Effect.fn("DaemonCompositionTest.enableGithubWorkflow")(function* (
  templateId: string,
) {
  const fixture = yield* Fixture;
  const rpc = yield* RpcClient.make(DaemonRpcs);
  const workflowsBefore = (yield* rpc.ListWorkflows()).workflows;
  yield* rpc.EstablishConnection({
    establishment: { system: "github", source: ConnectionSource.cases.Stored.make({}) },
  });
  const registration = yield* rpc.RegisterWorkspace({
    registration: {
      displayName: "github",
      checkoutPath: fixture.checkoutPath,
      issueTracker: { type: githubType, connectionId: connectionIdOf("github", "owner") },
      linearHistory: false,
      worktrees: { setup: "not-needed" },
    },
  });
  if (!WorkspaceState.guards.Registered(registration)) return assert.fail("Workspace registration failed");
  yield* rpc.SetOperationSetting({
    updates: [
      OperationSettingUpdate.cases.Set.make({
        row: {
          setting: "harness",
          level: DefaultSettingLevel.make({}),
          scope: OperationSettingScope.cases.SettingsProfile.make({}),
          value: harnessName,
        },
      }),
    ],
  });
  const templates = yield* rpc.GetWorkflowTemplates();
  const template = templates.find(({ id }) => id === templateId);
  if (!template) return assert.fail(`Template ${templateId} is missing`);
  const created = yield* rpc.CreateWorkflow({ document: template.document });
  const published = yield* rpc.PublishWorkflow({ id: created.id, revision: created.workingRevision });
  yield* rpc.SwitchWorkflow({ id: published.id, enabled: true });
  yield* TestClock.adjust("1 minute");
  return { rpc, workflowsBefore, templates, workspace: registration.id };
});

export const enableGithubCodingPipeline = () => enableGithubWorkflow("github-coding-pipeline");

export const startHeartbeats = Effect.fn("DaemonCompositionTest.startHeartbeats")(function* () {
  yield* Effect.forkScoped(
    Daemon.heartbeats({
      pollIntervalMillis: 60_000,
      drain: { graceMillis: 0, abort: Deferred.await(Deferred.makeUnsafe<void>()) },
    }),
  );
  yield* TestClock.adjust("1 second");
});
