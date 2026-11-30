import { AgUiEvent, RunPlan } from "@cogwork/contracts";
import { Harness } from "@cogwork/engine";
import { assert, layer } from "@effect/vitest";
import { localProcessSandbox } from "@tanstack/ai-sandbox-local-process";
import * as Effect from "effect/Effect";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import { cursorRunner } from "./harness";
import { cursorName, fakeCursorAgent, harnessRunnerLayer, request } from "./harness-fixtures";

const decodeObservation = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({
      prompt: Schema.String,
      model: Schema.String,
      mcp: Schema.Array(
        Schema.Struct({
          name: Schema.String,
          url: Schema.String,
          authenticated: Schema.Boolean,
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
    }),
  ),
);

const restoreEnvironment = (name: string, value: string | undefined) =>
  value === undefined ? Reflect.deleteProperty(process.env, name) : Reflect.set(process.env, name, value);

const cursorEnvironmentProbe = {
  CURSOR_CONFIG_DIR: "/tmp/cogwork-cursor-config",
  CURSOR_API_KEY: "inherited-cursor-key",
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

const cursorWindowsEnvironmentProbe = {
  USERPROFILE: cursorEnvironmentProbe.USERPROFILE,
  HOMEDRIVE: cursorEnvironmentProbe.HOMEDRIVE,
  HOMEPATH: cursorEnvironmentProbe.HOMEPATH,
  APPDATA: cursorEnvironmentProbe.APPDATA,
  SYSTEMROOT: cursorEnvironmentProbe.SYSTEMROOT,
  PATHEXT: cursorEnvironmentProbe.PATHEXT,
  COMSPEC: cursorEnvironmentProbe.COMSPEC,
};

const cursorNetworkEnvironmentProbe = {
  HTTP_PROXY: cursorEnvironmentProbe.HTTP_PROXY,
  HTTPS_PROXY: cursorEnvironmentProbe.HTTPS_PROXY,
  NO_PROXY: cursorEnvironmentProbe.NO_PROXY,
  NODE_USE_ENV_PROXY: cursorEnvironmentProbe.NODE_USE_ENV_PROXY,
  NODE_EXTRA_CA_CERTS: cursorEnvironmentProbe.NODE_EXTRA_CA_CERTS,
};

const withCursorEnvironment = <Value, Error, Requirements>(
  effect: Effect.Effect<Value, Error, Requirements>,
) =>
  Effect.acquireUseRelease(
    Effect.sync(() =>
      Object.fromEntries(
        Object.keys(cursorEnvironmentProbe).map((name) => [name, Reflect.get(process.env, name)]),
      ),
    ),
    () => Effect.sync(() => Object.assign(process.env, cursorEnvironmentProbe)).pipe(Effect.andThen(effect)),
    (original) =>
      Effect.sync(() => Object.entries(original).map(([name, value]) => restoreEnvironment(name, value))),
  );

layer(harnessRunnerLayer)("cursorRunner", (it) => {
  it("declares programmatic resume, Tools and Skills, and Cursor's lower runtime fidelity", () => {
    const runner = cursorRunner({ name: cursorName });
    assert.strictEqual(runner.sessionKind, "opaque-handle");
    assert.includeMembers([...runner.projectedMembers], ["Tools", "Skills"]);
    assert.deepStrictEqual(runner.capabilities.authenticationModes, ["host"]);
    assert.isFalse(runner.capabilities.session.humanAttach);
    assert.strictEqual(runner.capabilities.structuredOutput, "prompt-and-parse");
    assert.strictEqual(runner.capabilities.policyFidelity, "none");
    assert.strictEqual(runner.capabilities.fileEventFidelity, "absent");
    assert.isFalse(runner.capabilities.journal);
    assert.isFalse(runner.capabilities.takeover);
    assert.isTrue(runner.execution.nonInteractive);
    assert.isFalse(runner.execution.worktreeConfined);
    assert.deepStrictEqual(runner.execution.profiles, ["full"]);
  });

  it.effect(
    "accepts Full and rejects Read only before launching Cursor",
    () =>
      Effect.gen(function* () {
        const harness = Harness.make([
          cursorRunner({ name: cursorName, agentBin: `node ${fakeCursorAgent}` }),
        ]);
        const readOnly = yield* harness.preflight(cursorName, "read-only", "auto").pipe(Effect.flip);

        assert.strictEqual(readOnly.reason, "policy");
        assert.include(readOnly.message, "read-only operation posture");
        yield* harness.preflight(cursorName, "full", "auto");
      }),
    30_000,
  );

  it.effect(
    "uses host login and projects instructions without touching repo instruction files",
    () =>
      withCursorEnvironment(
        Effect.gen(function* () {
          const checkout = yield* Effect.acquireRelease(
            Effect.promise(() => localProcessSandbox({}).create({})),
            (sandbox) => Effect.promise(() => sandbox.destroy()),
          );
          yield* Effect.promise(() => checkout.fs.write("AGENTS.md", "existing repo agents\n"));
          yield* Effect.promise(() => checkout.fs.write("CLAUDE.md", "existing repo claude\n"));
          const base = request(checkout.id);
          const projectedRequest = {
            ...base,
            plan: new RunPlan({
              ...base.plan,
              harness: {
                ...base.plan.harness,
                model: "gpt-5.6-sol",
                options: { effort: "high" },
              },
              instructions: [{ kind: "repo", source: "repo", content: "Mandatory repository context." }],
              operatingInstructions: {
                name: "triage-agent",
                path: "/operating-instructions/triage-agent",
                resources: [],
              },
              mcp: [
                {
                  identity: "local:user/mcp-server/linear",
                  name: "linear",
                  projectedName: "linear",
                  endpoint: "https://mcp.example.test/readonly",
                  authenticated: true,
                  unavailableReason: null,
                },
              ],
              structuredOutput: null,
            }),
            mcpCredentials: new Map([["local:user/mcp-server/linear", Redacted.make("cursor-mcp-secret")]]),
          } satisfies Harness.HarnessRequest;
          const runner = cursorRunner({
            name: cursorName,
            agentBin: `node ${fakeCursorAgent} --observe`,
          });

          const events = yield* Stream.runCollect(runner.run(projectedRequest));
          const output = Array.from(events)
            .filter(AgUiEvent.guards.TEXT_MESSAGE_CONTENT)
            .map(({ delta }) => delta ?? "")
            .join("");
          const observation = decodeObservation(output);

          assert.include(observation.prompt, "Mandatory repository context.");
          assert.include(observation.prompt, "/operating-instructions/triage-agent");
          assert.strictEqual(observation.model, "gpt-5.6-sol-high");
          assert.deepStrictEqual(observation.mcp, [
            {
              name: "linear",
              url: "https://mcp.example.test/readonly",
              authenticated: true,
            },
          ]);
          assert.strictEqual(observation.cursorConfigDir, cursorEnvironmentProbe.CURSOR_CONFIG_DIR);
          assert.deepStrictEqual(observation.windowsEnvironment, cursorWindowsEnvironmentProbe);
          assert.deepStrictEqual(observation.networkEnvironment, cursorNetworkEnvironmentProbe);
          assert.isFalse(observation.hasCursorApiKey);
          assert.notInclude(output, "cursor-mcp-secret");
          assert.strictEqual(
            yield* Effect.promise(() => checkout.fs.read("AGENTS.md")),
            "existing repo agents\n",
          );
          assert.strictEqual(
            yield* Effect.promise(() => checkout.fs.read("CLAUDE.md")),
            "existing repo claude\n",
          );
        }),
      ),
    30_000,
  );

  it.effect(
    "refuses a stale model at dispatch",
    () =>
      Effect.gen(function* () {
        const checkout = yield* Effect.acquireRelease(
          Effect.promise(() => localProcessSandbox({}).create({})),
          (sandbox) => Effect.promise(() => sandbox.destroy()),
        );
        const base = request(checkout.id);
        const staleRequest = {
          ...base,
          plan: new RunPlan({
            ...base.plan,
            harness: {
              ...base.plan.harness,
              model: "retired-cursor-model",
            },
          }),
        } satisfies Harness.HarnessRequest;
        const runner = cursorRunner({ name: cursorName, agentBin: `node ${fakeCursorAgent}` });

        const failure = yield* Stream.runDrain(runner.run(staleRequest)).pipe(Effect.flip);

        assert.strictEqual(failure.reason, "stale-selection");
        assert.include(failure.message, "retired-cursor-model");
      }),
    30_000,
  );
});
