import { HarnessName, RunPlan, SessionId } from "@cogwork/contracts";
import { ContextAssembler, CredentialStore, type Harness, SessionStore } from "@cogwork/engine";
import { memoryPersistence } from "@tanstack/ai-persistence";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

const cursorName = Schema.decodeSync(HarnessName)("cursor");
const freshSessionId = Schema.decodeSync(SessionId)("sess-cursor-fresh");

const sessionStore: SessionStore.SessionStoreService = {
  persistence: memoryPersistence(),
  resumeHandle: () => Effect.succeed(null),
  mint: () => Effect.die(new Error("unexpected mint")),
};

const unexpected = () => Effect.die(new Error("unexpected service access"));

const harnessServices = {
  sessionStore,
  contextAssembler: { assemble: unexpected, cleanup: unexpected },
  credentialStore: {
    bearerToken: unexpected,
    resolveSource: unexpected,
    persist: unexpected,
    invalidate: unexpected,
    providerKey: unexpected,
    persistProviderKey: unexpected,
    configureConnection: unexpected,
    removeConnection: unexpected,
  },
  fileSystem: FileSystem.makeNoop({
    access: () => Effect.void,
    stat: () => Effect.succeed({ type: "Directory" } as FileSystem.File.Info),
  }),
};

const harnessRunnerLayer = Layer.mergeAll(
  Layer.succeed(SessionStore.SessionStore, harnessServices.sessionStore),
  Layer.succeed(ContextAssembler.ContextAssembler, harnessServices.contextAssembler),
  Layer.succeed(CredentialStore.CredentialStore, harnessServices.credentialStore),
  Layer.succeed(FileSystem.FileSystem, harnessServices.fileSystem),
  Path.layer,
  FetchHttpClient.layer,
);

const request = (checkoutPath: string, operation = "operate") => {
  const profile = "read-only" as const;
  return {
    plan: Schema.decodeSync(RunPlan)({
      id: "run-cursor-test",
      operation,
      harness: {
        name: cursorName,
        model: "auto",
        options: {},
        profile,
      },
      instructions: [],
      operatingInstructions: {
        name: `${operation}-agent`,
        path: `/operating-instructions/${operation}-agent`,
        resources: [],
      },
      tools: [],
      skills: [],
      mcp: [],
      subagents: [],
      hooks: [],
      middleware: ["sandbox"],
      structuredOutput: { type: "object" },
      connections: [],
      messages: [{ role: "user", content: "triage the issue" }],
      workContext: {
        reference: { workItem: "#1", url: null },
        prose: { body: "", comments: [] },
        facts: { assignees: [], openBlockers: 0, claim: null, priority: "medium" },
        observation: { generation: 1, observedAtMillis: 1 },
      },
      sandbox: { workspace: checkoutPath, policy: profile },
      persistence: { sessionKind: "opaque-handle" },
      provenance: {
        resolution: [],
        stamps: [],
        projectedNames: [],
        projection: [],
        observation: { generation: 1, observedAtMillis: 1 },
      },
    }),
    session: freshSessionId,
    mcpCredentials: new Map(),
  } satisfies Harness.HarnessRequest;
};

const fakeCursorAgent = new URL("./fixtures/fake-cursor-agent.mjs", import.meta.url).pathname;

export { cursorName, fakeCursorAgent, freshSessionId, harnessRunnerLayer, request, sessionStore };
