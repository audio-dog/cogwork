import {
  HarnessName,
  RunId,
  RunPlan,
  RunPlanHarness,
  RunPlanInstruction,
  RunPlanMessage,
  RunPlanObservation,
  RunPlanOperatingInstructions,
  RunPlanPersistence,
  RunPlanProvenance,
  RunPlanResource,
  RunPlanSandbox,
  RunPlanWorkContext,
  RunPlanWorkContextComment,
  RunPlanWorkContextFacts,
  RunPlanWorkContextProse,
  RunPlanWorkContextReference,
  type RunPlanSubagent,
  SessionId,
  WorkItemId,
} from "@cogwork/contracts";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeFileSystem from "@effect/platform-node/NodeFileSystem";
import * as NodePath from "@effect/platform-node/NodePath";
import { EventType, InMemoryRunStore, type ModelMessage, type StreamChunk } from "@tanstack/ai";
import {
  type ChatWithInterruptsPersistence,
  defineAIPersistence,
  memoryPersistence,
} from "@tanstack/ai-persistence";
import { localProcessSandbox } from "@tanstack/ai-sandbox-local-process";
import type { AnyTextAdapter } from "@tanstack/ai/adapters";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";

import {
  CredentialError,
  CredentialStore,
  type CredentialStoreService,
} from "./connections/credential-store";
import { ContextAssembler, type ContextAssemblerService, type InstructionLayer } from "./context-assembler";
import type { HarnessRequest } from "./harness";
import type { RunChat, RunChatOptions } from "./provider-runner";
import { SessionStore, type SessionStoreService } from "./session-store";
import { policyForProfile } from "./tools/policy";

export const SECRET = "sk-super-secret-value";
export const harnessName = HarnessName.make("provider");
export const sessionId = SessionId.make("sess-resume-1");

export const sampleLayer: InstructionLayer = {
  kind: "operating-instructions",
  source: "/operating-instructions/implement-agent/INSTRUCTIONS.md",
  content: "Follow the implement playbook.",
};

export const toAsyncIterable = <A>(items: ReadonlyArray<A>): AsyncIterable<A> => {
  const iterator = items[Symbol.iterator]();
  return {
    [Symbol.asyncIterator]: (): AsyncIterator<A> => ({ next: () => Promise.resolve(iterator.next()) }),
  };
};

export const scriptedChunks: ReadonlyArray<StreamChunk> = [
  { type: EventType.TEXT_MESSAGE_CONTENT, messageId: "m1", delta: "hello world" },
  { type: EventType.RUN_FINISHED, threadId: "t1", runId: "r1" },
];

export const scriptedRunChat =
  (exercise: (options: RunChatOptions) => Promise<void>): RunChat =>
  (options) => {
    const iterator = exercise(options).then(() => toAsyncIterable(scriptedChunks)[Symbol.asyncIterator]());
    return {
      [Symbol.asyncIterator]: () => ({ next: () => iterator.then((current) => current.next()) }),
    };
  };

const structuredTriageJson = '{"_tag":"triage","role":"ready-for-agent","proposal":"Verified and ready."}';

export const nativeStructuredAdapter = {
  kind: "text",
  name: "fake",
  model: "fake",
  "~types": {
    providerOptions: {},
    inputModalities: ["text"],
    messageMetadataByModality: {},
    toolCapabilities: [],
    toolCallMetadata: undefined,
    systemPromptMetadata: undefined,
  },
  chatStream: () =>
    toAsyncIterable<StreamChunk>([
      { type: EventType.RUN_STARTED, runId: "r1", threadId: "t1" },
      { type: EventType.TEXT_MESSAGE_START, messageId: "m1", role: "assistant" },
      { type: EventType.TEXT_MESSAGE_CONTENT, messageId: "m1", delta: structuredTriageJson },
      { type: EventType.TEXT_MESSAGE_END, messageId: "m1" },
      { type: EventType.RUN_FINISHED, threadId: "t1", runId: "r1", finishReason: "stop" },
    ]),
  structuredOutput: () => Promise.reject(new Error("unexpected structured finalization")),
  supportsCombinedToolsAndSchema: () => true,
} satisfies AnyTextAdapter;

const unexpected = () => Effect.die(new Error("credential store method not expected in this test"));

const credentialStore = (providerKey: CredentialStoreService["providerKey"]): CredentialStoreService => ({
  bearerToken: unexpected,
  resolveSource: unexpected,
  persist: unexpected,
  invalidate: () => Effect.void,
  providerKey,
  persistProviderKey: unexpected,
  configureConnection: unexpected,
  removeConnection: unexpected,
});

export const credentialLayer = (providerKey: CredentialStoreService["providerKey"]) =>
  Layer.succeed(CredentialStore, credentialStore(providerKey));

export const keyProvider: CredentialStoreService["providerKey"] = () =>
  Effect.succeed({ source: "env", key: Redacted.make(SECRET) });

export const missingKeyProvider: CredentialStoreService["providerKey"] = () =>
  Effect.fail(new CredentialError({ account: "openai", message: "no api key for openai", retryable: false }));

const stubPersistence = (thread: ReadonlyArray<ModelMessage>): ChatWithInterruptsPersistence =>
  defineAIPersistence({
    stores: {
      messages: {
        loadThread: () => Promise.resolve([...thread]),
        saveThread: () => Promise.resolve(),
      },
      runs: new InMemoryRunStore(),
      interrupts: memoryPersistence().stores.interrupts,
    },
  });

const sessionStore = (thread: ReadonlyArray<ModelMessage>): SessionStoreService => ({
  persistence: stubPersistence(thread),
  resumeHandle: () => Effect.succeed(null),
  mint: () => Effect.die(new Error("mint not expected in this test")),
});

export const sessionLayer = (thread: ReadonlyArray<ModelMessage>) =>
  Layer.succeed(SessionStore, sessionStore(thread));

const contextService = (layers: ReadonlyArray<InstructionLayer>): ContextAssemblerService => ({
  assemble: () =>
    Effect.succeed({
      layers,
      operatingInstructionsName: "implement-agent",
      operatingInstructionsPath: "/operating-instructions/implement-agent",
      operatingInstructionResources: [],
      sources: [],
    }),
  cleanup: () => Effect.void,
});

const contextLayer = (layers: ReadonlyArray<InstructionLayer>) =>
  Layer.succeed(ContextAssembler, contextService(layers));

interface RequestOverrides {
  readonly checkoutPath?: string | null;
  readonly session?: HarnessRequest["session"];
  readonly operation?: string;
  readonly model?: string;
  readonly subagents?: ReadonlyArray<RunPlanSubagent>;
}

export const request = (overrides: RequestOverrides): HarnessRequest => {
  const operation = overrides.operation ?? "operate";
  const profile = operation === "triage" ? "read-only" : "full";
  const structuredOutput = { type: "object" as const };
  const observation = RunPlanObservation.make({ generation: 1, observedAtMillis: 1 });
  return {
    plan: RunPlan.make({
      id: RunId.make("run-provider-test"),
      operation,
      harness: RunPlanHarness.make({
        name: harnessName,
        model: overrides.model ?? "openai/gpt-4o",
        options: {},
        profile,
      }),
      instructions: [RunPlanInstruction.make({ ...sampleLayer, kind: "repo" })],
      operatingInstructions: RunPlanOperatingInstructions.make({
        name: "implement-agent",
        path: "/operating-instructions/implement-agent",
        resources: [
          RunPlanResource.make({
            source: "/operating-instructions/implement-agent/GUIDE.md",
            content: "guide",
          }),
        ],
      }),
      tools: ["read", "write", "edit", "bash", "glob", "grep", "webfetch"],
      skills: [],
      mcp: [],
      subagents: overrides.subagents ?? [],
      hooks: [],
      middleware: ["persistence", "instruction-context"],
      structuredOutput,
      connections: [],
      messages: [RunPlanMessage.make({ role: "user", content: "do the thing" })],
      workContext: RunPlanWorkContext.make({
        reference: RunPlanWorkContextReference.make({ workItem: WorkItemId.make("#1"), url: null }),
        prose: RunPlanWorkContextProse.make({
          body: "Ship the requested provider change.",
          comments: [
            RunPlanWorkContextComment.make({
              author: "maintainer",
              authorAssociation: "MEMBER",
              body: "Keep the adapter contract stable.",
              createdAtMillis: 2,
            }),
          ],
        }),
        resourceReferences: [],
        facts: RunPlanWorkContextFacts.make({
          assignees: [],
          openBlockers: 0,
          claim: null,
          priority: "medium",
        }),
        observation,
      }),
      sandbox: RunPlanSandbox.make({
        workspace: overrides.checkoutPath === undefined ? "/tmp/does-not-matter" : overrides.checkoutPath,
        policy: profile,
        commands: { allow: [], deny: [] },
        connections: [],
      }),
      persistence: RunPlanPersistence.make({ sessionKind: "owned-transcript" }),
      provenance: RunPlanProvenance.make({
        resolution: [],
        stamps: [],
        projectedNames: [],
        projection: [],
        observation,
      }),
    }),
    session: "session" in overrides ? (overrides.session ?? null) : sessionId,
    access: { policy: policyForProfile(profile), secrets: new Map(), allowedDomains: [] },
    mcpCredentials: new Map(),
  };
};

const openScratchSandbox = () => Effect.promise(() => localProcessSandbox({}).create({}));

export const scratchCheckout = Effect.fn("runner.test.scratchCheckout")(function* () {
  const handle = yield* Effect.acquireRelease(openScratchSandbox(), (open) =>
    Effect.promise(() => open.destroy()),
  );
  return handle.id;
});

export const providerRunnerLayer = (
  credentials = credentialLayer(keyProvider),
  httpClient = FetchHttpClient.layer,
) =>
  Layer.mergeAll(
    contextLayer([sampleLayer]),
    credentials,
    sessionLayer([]),
    NodeFileSystem.layer,
    NodePath.layer,
    NodeCrypto.layerDigest,
    httpClient,
  );
