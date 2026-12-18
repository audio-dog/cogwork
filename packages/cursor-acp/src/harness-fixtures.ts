import {
  HarnessName,
  RunId,
  RunPlan,
  RunPlanHarness,
  RunPlanMessage,
  RunPlanObservation,
  RunPlanOperatingInstructions,
  RunPlanPersistence,
  RunPlanProvenance,
  RunPlanSandbox,
  RunPlanWorkContext,
  RunPlanWorkContextFacts,
  RunPlanWorkContextProse,
  RunPlanWorkContextReference,
  SessionId,
  WorkItemId,
} from "@cogwork/contracts";
import { ContextAssembler, CredentialStore, type Harness, SessionStore, ToolPolicy } from "@cogwork/engine";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import type { AcpJsonRpcStream } from "@tanstack/ai-acp";
import { memoryPersistence } from "@tanstack/ai-persistence";
import * as ByteSize from "effect/ByteSize";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as FileSystem from "effect/FileSystem";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

export type AcpMessage = AcpJsonRpcStream extends { readable: ReadableStream<infer Message> }
  ? Message
  : never;

export const cursorName = HarnessName.make("cursor");
export const freshSessionId = SessionId.make("sess-cursor-fresh");
export const resumedSessionId = SessionId.make("sess-cursor-resume");

export const decodeObservation = Schema.decodeUnknownEffect(
  Schema.fromJsonString(
    Schema.Struct({
      prompt: Schema.String,
      model: Schema.String,
      mcp: Schema.Array(
        Schema.Struct({
          name: Schema.String,
          url: Schema.String,
          authorizationSha256: Schema.NullOr(Schema.String),
        }),
      ),
      cursorConfigDir: Schema.NullOr(Schema.String),
      windowsEnvironment: Schema.Struct({
        USERPROFILE: Schema.NullOr(Schema.String),
        HOMEDRIVE: Schema.NullOr(Schema.String),
        HOMEPATH: Schema.NullOr(Schema.String),
        APPDATA: Schema.NullOr(Schema.String),
        SYSTEMROOT: Schema.NullOr(Schema.String),
        PATHEXT: Schema.NullOr(Schema.String),
        COMSPEC: Schema.NullOr(Schema.String),
      }),
      networkEnvironment: Schema.Struct({
        HTTP_PROXY: Schema.NullOr(Schema.String),
        HTTPS_PROXY: Schema.NullOr(Schema.String),
        NO_PROXY: Schema.NullOr(Schema.String),
        NODE_USE_ENV_PROXY: Schema.NullOr(Schema.String),
        NODE_EXTRA_CA_CERTS: Schema.NullOr(Schema.String),
      }),
      hasCursorApiKey: Schema.Boolean,
      ghTokenSha256: Schema.NullOr(Schema.String),
    }),
  ),
);

export const decodePermissionOutcome = Schema.decodeUnknownEffect(
  Schema.fromJsonString(Schema.Struct({ outcome: Schema.String, optionId: Schema.String })),
);

const restoreEnvironment = (name: string, value: Option.Option<string>) =>
  Option.match(value, {
    onNone: () => Reflect.deleteProperty(process.env, name),
    onSome: (original) => Reflect.set(process.env, name, original),
  });

export const cursorEnvironmentProbe = {
  CURSOR_CONFIG_DIR: "/tmp/cogwork-cursor-config",
  CURSOR_API_KEY: "inherited-cursor-key",
  GH_TOKEN: "inherited-gh-token",
  USERPROFILE: "C:\\Users\\cogwork",
  HOMEDRIVE: "C:",
  HOMEPATH: "\\Users\\cogwork",
  APPDATA: "C:\\Users\\cogwork\\AppData\\Roaming",
  SYSTEMROOT: "C:\\Windows",
  PATHEXT: ".COM;.EXE;.BAT;.CMD",
  COMSPEC: "C:\\Windows\\System32\\cmd.exe",
  HTTP_PROXY: "http://proxy.example.test:8080",
  HTTPS_PROXY: "https://proxy.example.test:8443",
  NO_PROXY: "localhost,127.0.0.1,.example.test",
  NODE_USE_ENV_PROXY: "1",
  NODE_EXTRA_CA_CERTS: "/tmp/cogwork-enterprise-ca.pem",
};

export const cursorWindowsEnvironmentProbe = {
  USERPROFILE: cursorEnvironmentProbe.USERPROFILE,
  HOMEDRIVE: cursorEnvironmentProbe.HOMEDRIVE,
  HOMEPATH: cursorEnvironmentProbe.HOMEPATH,
  APPDATA: cursorEnvironmentProbe.APPDATA,
  SYSTEMROOT: cursorEnvironmentProbe.SYSTEMROOT,
  PATHEXT: cursorEnvironmentProbe.PATHEXT,
  COMSPEC: cursorEnvironmentProbe.COMSPEC,
};

export const cursorNetworkEnvironmentProbe = {
  HTTP_PROXY: cursorEnvironmentProbe.HTTP_PROXY,
  HTTPS_PROXY: cursorEnvironmentProbe.HTTPS_PROXY,
  NO_PROXY: cursorEnvironmentProbe.NO_PROXY,
  NODE_USE_ENV_PROXY: cursorEnvironmentProbe.NODE_USE_ENV_PROXY,
  NODE_EXTRA_CA_CERTS: cursorEnvironmentProbe.NODE_EXTRA_CA_CERTS,
};

const applyCursorEnvironment = () =>
  Effect.sync(() => {
    Object.assign(process.env, cursorEnvironmentProbe);
  });

const restoreCursorEnvironment = (original: ReadonlyArray<readonly [string, Option.Option<string>]>) =>
  Effect.sync(() => {
    original.forEach(([name, value]) => restoreEnvironment(name, value));
  });

export const withCursorEnvironment = <Value, Error, Requirements>(
  effect: Effect.Effect<Value, Error, Requirements>,
) =>
  Effect.acquireUseRelease(
    Effect.forEach(
      Object.keys(cursorEnvironmentProbe),
      (name) => Config.option(Config.String(name)).pipe(Effect.map((value) => [name, value] as const)),
      { concurrency: 1 },
    ).pipe(Effect.orDie),
    () => applyCursorEnvironment().pipe(Effect.andThen(effect)),
    restoreCursorEnvironment,
  );

export const directoryInfo = {
  type: "Directory",
  mtime: Option.none(),
  atime: Option.none(),
  birthtime: Option.none(),
  dev: 0n,
  ino: Option.none(),
  mode: 0o755,
  nlink: Option.none(),
  uid: Option.none(),
  gid: Option.none(),
  rdev: Option.none(),
  size: ByteSize.zero,
  blksize: Option.none(),
  blocks: Option.none(),
} satisfies FileSystem.File.Info;

export const sessionStore: SessionStore.SessionStoreService = {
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
    stat: () => Exit.succeed(directoryInfo),
    makeTempDirectory: () => Effect.succeed("/cursor-run-cache"),
    realPath: Effect.succeed,
    remove: () => Effect.void,
  }),
};

export const harnessRunnerLayer = Layer.mergeAll(
  Layer.succeed(SessionStore.SessionStore, harnessServices.sessionStore),
  Layer.succeed(ContextAssembler.ContextAssembler, harnessServices.contextAssembler),
  Layer.succeed(CredentialStore.CredentialStore, harnessServices.credentialStore),
  Layer.succeed(FileSystem.FileSystem, harnessServices.fileSystem),
  Path.layer,
  NodeCrypto.layerDigest,
  FetchHttpClient.layer,
);

export const request = (checkoutPath: string, operation = "operate") => {
  const profile = "read-only" as const;
  return {
    plan: RunPlan.make({
      id: RunId.make("run-cursor-test"),
      operation,
      harness: RunPlanHarness.make({
        name: cursorName,
        model: "auto",
        options: {},
        profile,
      }),
      instructions: [],
      operatingInstructions: RunPlanOperatingInstructions.make({
        name: `${operation}-agent`,
        path: `/operating-instructions/${operation}-agent`,
        resources: [],
      }),
      tools: [],
      skills: [],
      mcp: [],
      subagents: [],
      hooks: [],
      middleware: ["sandbox"],
      structuredOutput: { type: "object" },
      connections: [],
      messages: [RunPlanMessage.make({ role: "user", content: "triage the issue" })],
      workContext: RunPlanWorkContext.make({
        reference: RunPlanWorkContextReference.make({ workItem: WorkItemId.make("#1"), url: null }),
        prose: RunPlanWorkContextProse.make({ body: "", comments: [] }),
        resourceReferences: [],
        facts: RunPlanWorkContextFacts.make({
          assignees: [],
          openBlockers: 0,
          claim: null,
          priority: "medium",
        }),
        observation: RunPlanObservation.make({ generation: 1, observedAtMillis: 1 }),
      }),
      sandbox: RunPlanSandbox.make({
        workspace: checkoutPath,
        policy: profile,
        commands: { allow: [], deny: [] },
        connections: [],
      }),
      persistence: RunPlanPersistence.make({ sessionKind: "opaque-handle" }),
      provenance: RunPlanProvenance.make({
        resolution: [],
        stamps: [],
        projectedNames: [],
        projection: [],
        observation: RunPlanObservation.make({ generation: 1, observedAtMillis: 1 }),
      }),
    }),
    session: freshSessionId,
    access: { policy: ToolPolicy.policyForProfile(profile), secrets: new Map(), allowedDomains: [] },
    mcpCredentials: new Map(),
  } satisfies Harness.HarnessRequest;
};

export const fakeCursorAgent = new URL("./fixtures/fake-cursor-agent.mjs", import.meta.url).pathname;
