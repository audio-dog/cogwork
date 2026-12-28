import {
  type AgUiEvent,
  HarnessCatalogChoice,
  type HarnessName,
  type RunId,
  type RunPlan,
  type RunPlanPolicyProfile,
  type SessionId,
} from "@cogwork/contracts";
import {
  type AgentLoopStrategy,
  type AnyTool,
  type ChatMiddleware,
  chat,
  type JSONSchema,
  type ModelMessage,
  maxIterations,
  type StreamChunk,
} from "@tanstack/ai";
import { withPersistence } from "@tanstack/ai-persistence";
import type { AnyTextAdapter } from "@tanstack/ai/adapters";
import type * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FiberSet from "effect/FiberSet";
import type * as HttpClient from "effect/http/HttpClient";
import * as Stream from "effect/Stream";

import { CredentialStore } from "./connections/credential-store";
import {
  fullHarnessExecution,
  HarnessError,
  type HarnessPreflightInput,
  type HarnessRunner,
  selectionOfPreflightInput,
} from "./harness";
import {
  defaultModelAdapterFactory,
  type ModelAdapterFactory,
  modelLevelRefs,
  providerModelRefs,
} from "./provider-adapter";
import { bridgeChat } from "./provider-bridge";
import { resolveModelAdapter } from "./provider-resolve";
import { workContextMessage } from "./run-plan";
import { runPlanSkillsMiddleware } from "./run-plan-skill-source";
import { SessionStore } from "./session-store";
import {
  availableSubagents,
  levelModel,
  openSubagentFeed,
  mergeSubagentFeed,
  modelLevelRunner,
  subagentProjection,
} from "./subagent-runner";
import { watchWorktreeDiffs } from "./tools/file-diff-feed";
import { mergeFileDiffFeed } from "./tools/file-diff-feed-merge";
import { ownedToolSetOf } from "./tools/owned-tools";
import { openWorktreeSandbox, resolveBaseSha } from "./tools/sandbox";

export interface RunChatOptions {
  readonly adapter: AnyTextAdapter;
  readonly messages: ReadonlyArray<ModelMessage>;
  readonly tools: ReadonlyArray<AnyTool>;
  readonly middleware: ReadonlyArray<ChatMiddleware>;
  readonly agentLoopStrategy: AgentLoopStrategy;
  readonly abortController: AbortController;
  readonly runId: RunId;
  readonly threadId: SessionId;
  readonly outputSchema?: JSONSchema;
}

export type RunChat = (options: RunChatOptions) => AsyncIterable<StreamChunk>;

export const mergeProviderFileDiffs = <E, R>(
  harnessEvents: Stream.Stream<AgUiEvent, HarnessError>,
  fileDiffs: (stop: Effect.Effect<void>) => Stream.Stream<AgUiEvent, E, R>,
) => mergeFileDiffFeed(harnessEvents, fileDiffs, "worktree diff feed stopped");

const defaultRunChat: RunChat = (options) =>
  chat({
    adapter: options.adapter,
    messages: [...options.messages],
    tools: [...options.tools],
    middleware: [...options.middleware],
    agentLoopStrategy: options.agentLoopStrategy,
    abortController: options.abortController,
    runId: options.runId,
    threadId: options.threadId,
    outputSchema: options.outputSchema,
    stream: true,
  });

export interface ProviderRunnerOptions {
  readonly name: HarnessName;
  readonly defaultModel?: string;
  readonly makeAdapter?: ModelAdapterFactory;
  readonly runChat?: RunChat;
}

const loopBudgets = {
  "read-only": 12,
  full: 40,
} satisfies Record<RunPlanPolicyProfile, number>;

const runBudgets = {
  "read-only": "15 minutes",
  full: "2 hours",
} satisfies Record<RunPlanPolicyProfile, Duration.Input>;

export const defaultLoopBudget = (profile: RunPlanPolicyProfile) => loopBudgets[profile];

export const defaultRunBudget = (profile: RunPlanPolicyProfile) => runBudgets[profile];

const launchError = (retryable: boolean, message: string) =>
  new HarnessError({ reason: "launch", retryable, message });

const requireSession = (session: SessionId | null) =>
  Effect.fromNullishOr(session).pipe(
    Effect.mapError(() => launchError(false, "provider Harness launch requires a Cogwork Session")),
  );

const abortOnDispose = () => {
  const controller = new AbortController();
  return { controller, [Symbol.dispose]: () => controller.abort() };
};

const contextMiddleware = (instructions: ReadonlyArray<{ readonly content: string }>): ChatMiddleware => ({
  name: "cogwork-context",
  onConfig: (_ctx, config) => ({
    systemPrompts: [...config.systemPrompts, ...instructions.map((instruction) => instruction.content)],
  }),
});

const providerMiddleware = (
  name: string,
  persistence: ChatMiddleware,
  instructions: ReadonlyArray<{ readonly content: string }>,
): ReadonlyArray<ChatMiddleware> => {
  if (name === "persistence") return [persistence];
  if (name === "instruction-context") return [contextMiddleware(instructions)];
  return [];
};

export const providerInstructionContext = (plan: Pick<RunPlan, "instructions" | "operatingInstructions">) => [
  ...plan.instructions,
  ...plan.operatingInstructions.resources,
];

export const providerRunner = (options: ProviderRunnerOptions): HarnessRunner => {
  const defaultModel = options.defaultModel ?? "anthropic/claude-sonnet-4-5";
  const makeAdapter = options.makeAdapter ?? defaultModelAdapterFactory;
  const runChat = options.runChat ?? defaultRunChat;
  const preflight = Effect.fn("ProviderRunner.preflight")(function* (input: HarnessPreflightInput) {
    const credentials = yield* CredentialStore;
    yield* resolveModelAdapter(
      credentials,
      selectionOfPreflightInput(input).model ?? defaultModel,
      makeAdapter,
    );
  });

  return {
    name: options.name,
    sessionKind: "owned-transcript",
    projectedMembers: [
      "Harness Adapter",
      "Instructions",
      "Messages",
      "Tools",
      "Skills",
      "Middleware",
      "Sandbox",
      "Structured Output",
      "Persistence",
      "Subagents",
    ],
    planMiddleware: ["persistence", "instruction-context"],
    execution: fullHarnessExecution,
    capabilities: {
      authenticationModes: ["byok"],
      session: { affinity: "portable", fork: false, humanAttach: false },
      structuredOutput: "native",
      policyFidelity: { commands: "exact", network: "exact" },
      fileEventFidelity: "best-effort",
      usageQuality: "metered",
      readinessDiagnostics: true,
      journal: false,
      takeover: false,
    },
    authentication: { mode: "byok", reference: "Cogwork provider key" },
    signIn: "cogwork login key --provider anthropic",
    catalog: {
      models: providerModelRefs.map((model) => HarnessCatalogChoice.make({ value: model, label: model })),
    },
    readiness: Effect.fn("ProviderRunner.readiness")(() =>
      Effect.succeed({
        operational: { status: "ready", retryable: false, diagnostic: "Provider runner is ready" },
        installation: { status: "installed", version: "built-in" },
        compatibility: { status: "compatible", requirement: "bundled" },
        authentication: {
          mode: "byok",
          status: "unknown",
          diagnostic: "Provider-key availability is verified for the selected model during preflight",
        },
        diagnostics: [],
      }),
    ),
    preflight: (input) =>
      preflight(input).pipe(
        Effect.mapError(
          (error) =>
            new HarnessError({
              reason: error.reason === "no-key" ? "credential" : "policy",
              retryable: false,
              message: error.message,
            }),
        ),
      ),
    run: (request) =>
      Stream.unwrap(
        Effect.gen(function* () {
          const plan = request.plan;
          const reference = plan.harness.model ?? defaultModel;
          const credentials = yield* CredentialStore;
          const adapter = yield* resolveModelAdapter(credentials, reference, makeAdapter).pipe(
            Effect.mapError((error) => launchError(false, error.message)),
          );

          const store = yield* SessionStore;
          const session = yield* requireSession(request.session);
          const history = yield* Effect.promise(() => store.persistence.stores.messages.loadThread(session));
          const messages: ReadonlyArray<ModelMessage> = [
            ...history,
            workContextMessage(plan.workContext),
            ...plan.messages.map(({ role, content }) => ({ role, content })),
          ];

          const sandbox = yield* openWorktreeSandbox(plan.sandbox.workspace).pipe(
            Effect.mapError((error) => launchError(true, error.message)),
          );
          const baseSha = yield* resolveBaseSha(sandbox).pipe(
            Effect.mapError((error) => launchError(true, error.message)),
          );
          const runPromise = yield* FiberSet.makeRuntimePromise<HttpClient.HttpClient>();
          const toolSet = ownedToolSetOf(sandbox, runPromise, request.access.policy);
          const toolsByName: ReadonlyMap<string, AnyTool> = new Map(Object.entries(toolSet));
          const tools = plan.tools.flatMap((name) => toolsByName.get(name) ?? []);
          const engineTools = request.engineTools?.filter(({ name }) => plan.tools.includes(name)) ?? [];
          const persistence = withPersistence(store.persistence);
          const instructions = providerInstructionContext(plan);
          const skills = yield* runPlanSkillsMiddleware(plan.skills);
          const middleware = [
            ...plan.middleware.flatMap((name) => providerMiddleware(name, persistence, instructions)),
            ...skills,
          ];

          const { controller: abortController } = yield* Effect.sync(abortOnDispose).pipe(
            Effect.acquireDisposable,
          );
          const subagents = availableSubagents(plan.subagents);
          const levels = modelLevelRefs(reference);
          const childReferences = new Set(
            subagents
              .map(({ modelLevel }) => levelModel(levels, reference, modelLevel))
              .filter((model) => model !== reference),
          );
          const childAdapters = new Map(
            yield* Effect.forEach(
              childReferences,
              (model) =>
                resolveModelAdapter(credentials, model, makeAdapter).pipe(
                  Effect.map((child) => [model, child] as const),
                  Effect.mapError((error) => launchError(false, error.message)),
                ),
              { concurrency: 1 },
            ),
          );
          const agentLoopStrategy = maxIterations(defaultLoopBudget(plan.harness.profile));
          const runner = modelLevelRunner(levels, reference, (model) => childAdapters.get(model) ?? adapter);
          const feed = yield* openSubagentFeed;
          const projection = subagentProjection(
            subagents,
            { runId: plan.id, threadId: session, tools: [...tools, ...engineTools] },
            runner,
            { tools: [...tools, ...engineTools], middleware: [], agentLoopStrategy },
            feed,
          );
          const chatStream = runChat({
            adapter,
            messages,
            tools: [...tools, ...engineTools, ...projection.tools],
            middleware: [...middleware, ...projection.middleware],
            agentLoopStrategy,
            abortController,
            runId: plan.id,
            threadId: session,
            outputSchema: plan.structuredOutput ?? undefined,
          });

          return yield* mergeProviderFileDiffs(mergeSubagentFeed(bridgeChat(chatStream), feed), (stop) =>
            watchWorktreeDiffs(sandbox, baseSha, stop),
          );
        }),
      ),
  };
};
