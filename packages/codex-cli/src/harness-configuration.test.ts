import { HarnessCatalogChoice, RunPlanSubagent } from "@cogwork/contracts";
import { Harness } from "@cogwork/engine";
import * as NodeFileSystem from "@effect/platform-node/NodeFileSystem";
import * as NodePath from "@effect/platform-node/NodePath";
import { assert, describe, it } from "@effect/vitest";
import { toolDefinition } from "@tanstack/ai";
import { type CodexTextConfig, codexText } from "@tanstack/ai-codex";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import { codexExecutableWithRepositoryHooks } from "./harness";
import {
  authenticatedMcp,
  collectEvents,
  createSandbox,
  defaultModel,
  fakeCodexExecutable,
  fakeCodexWithRepositoryHooks,
  freshSession,
  gitFixtureEnvironment,
  harnessLayer,
  initializeRepository,
  makeRequest,
  name,
  runInRepository,
  runner,
  sourceWrapperPath,
  structuredCapture,
} from "./harness-fixtures";
import { codexCatalog } from "./models.generated";

const inheritedEnvironmentProbe = {
  CODEX_HOME: "/tmp/cogwork-codex-home",
  GITHUB_TOKEN: "inherited-github-token",
  GH_TOKEN: "inherited-gh-token",
  LINEAR_API_KEY: "inherited-linear-key",
  CODEX_API_KEY: "inherited-codex-key",
  OPENAI_API_KEY: "inherited-openai-key",
};

const restoreEnvironment = (name: string, value: Option.Option<string>) =>
  Option.match(value, {
    onNone: () => Reflect.deleteProperty(process.env, name),
    onSome: (original) => Reflect.set(process.env, name, original),
  });

const withInheritedEnvironmentProbe = <Value, Error, Requirements>(
  effect: Effect.Effect<Value, Error, Requirements>,
) =>
  Effect.acquireUseRelease(
    Effect.forEach(
      Object.keys(inheritedEnvironmentProbe),
      (name) => Config.option(Config.String(name)).pipe(Effect.map((value) => [name, value] as const)),
      { concurrency: 1 },
    ).pipe(Effect.orDie),
    () =>
      Effect.sync(() => Object.assign(process.env, inheritedEnvironmentProbe)).pipe(Effect.andThen(effect)),
    (original) => Effect.sync(() => original.map(([name, value]) => restoreEnvironment(name, value))),
  );

describe("repository fixtures", { timeout: 30_000 }, () => {
  it.effect("keeps identity out of the repository config", () =>
    Effect.gen(function* () {
      const handle = yield* createSandbox();
      yield* initializeRepository(handle);

      const config = yield* Effect.promise(() =>
        handle.process.exec("git config --local --get-regexp '^user\\.'"),
      );
      const author = yield* Effect.promise(() => handle.process.exec("git log -1 --format='%an <%ae>'"));

      assert.strictEqual(config.exitCode, 1);
      assert.strictEqual(config.stdout, "");
      assert.strictEqual(author.stdout.trim(), "cogwork-test <cogwork-test@invalid>");
    }).pipe(Effect.scoped, Effect.provide(Layer.mergeAll(NodeFileSystem.layer, NodePath.layer))),
  );
});

describe("codexRunner configuration", { timeout: 30_000 }, () => {
  it("keeps the Hook wrapper independent of package files", () => {
    assert.notInclude(codexExecutableWithRepositoryHooks, sourceWrapperPath);
  });

  it.layer(harnessLayer)((it) => {
    it("reads the checked-in managed catalog without launching Codex", () => {
      const codex = runner({ codexExecutable: "/must-not-launch-codex" });
      const harness = Harness.make([codex]);
      const catalog = harness.catalogs.get(name);

      assert.isNotNull(catalog);
      if (!catalog) return;
      assert.deepStrictEqual(
        catalog.models,
        codexCatalog.models.map((model) => HarnessCatalogChoice.make(model)),
      );
      assert.strictEqual(catalog.generatedAgainst, codexCatalog.generatedAgainst);
      assert.deepStrictEqual(catalog.rawModelIds, codexCatalog.rawModelIds);
      assert.deepStrictEqual(catalog.provenance, { source: "managed" });
      assert.strictEqual(codex.sessionKind, "opaque-handle");
      assert.deepStrictEqual(codex.authentication, {
        mode: "host",
        reference: "Codex host login",
      });
      assert.deepNestedInclude(codex.capabilities, {
        authenticationModes: ["host"],
        session: { affinity: "runtime-host", fork: false, humanAttach: "codex-cli" },
        structuredOutput: "native",
        policyFidelity: { commands: "none", network: "profile-only" },
        fileEventFidelity: "best-effort",
        usageQuality: "metered",
        journal: true,
        takeover: true,
      });
    });

    it.effect(
      "projects host authentication and native options, granting only the Run cache to a checkout that owns its Git directory",
      () =>
        withInheritedEnvironmentProbe(
          Effect.scoped(
            Effect.gen(function* () {
              const handle = yield* createSandbox();
              const calls: Array<{ readonly model: string; readonly config: CodexTextConfig }> = [];
              const harness = Harness.make([
                runner({
                  makeAdapter: (model, config) => {
                    calls.push({ model, config });
                    return codexText(model, config);
                  },
                }),
              ]);
              const events = yield* runInRepository(harness, handle, { effort: "minimal" });
              const capture = yield* structuredCapture(events);
              const call = calls[0];
              if (!call) return assert.fail("Codex adapter was not created");
              assert.strictEqual(call.model, defaultModel);
              assert.strictEqual(call.config.authMode, "host");
              assert.deepStrictEqual(call.config.additionalDirectories, [capture.cacheHome]);
              assert.isUndefined(call.config.config);
              assert.isUndefined(call.config.env);
              assert.include(capture.args, 'model_reasoning_effort="minimal"');
              assert.isFalse(capture.hasCodexApiKey);
              assert.isFalse(capture.hasOpenAiApiKey);
              assert.isFalse(capture.hasGithubToken);
              assert.isFalse(capture.hasGhToken);
              assert.isFalse(capture.hasLinearApiKey);
              assert.strictEqual(capture.codexHome, inheritedEnvironmentProbe.CODEX_HOME);
            }),
          ),
        ),
    );

    it.effect("dispatches an omitted effort with the model descriptor default", () =>
      Effect.scoped(
        Effect.gen(function* () {
          const handle = yield* createSandbox();
          const events = yield* runInRepository(Harness.make([runner()]), handle, { effort: null });
          const capture = yield* structuredCapture(events);

          assert.include(capture.args, 'model_reasoning_effort="high"');
        }),
      ),
    );

    it.effect("rejects a missing checkout before Codex launch", () =>
      Effect.gen(function* () {
        const harness = Harness.make([runner({ codexExecutable: "/missing-codex-executable" })]);
        const error = yield* harness
          .run(makeRequest({ checkoutPath: "/missing-codex-checkout" }))
          .pipe(Stream.runDrain, Effect.flip);

        assert.strictEqual(error.reason, "workspace");
        assert.include(error.message, "/missing-codex-checkout");
      }),
    );

    it.effect(
      "projects one shared Workspace with context, and each MCP server with a fresh bearer and its Tools approved",
      () =>
        Effect.scoped(
          Effect.gen(function* () {
            const handle = yield* createSandbox();
            const checkoutPath = yield* initializeRepository(handle);
            const fs = yield* FileSystem.FileSystem;
            yield* fs.writeFileString(`${checkoutPath}/AGENTS.md`, "original repo instructions\n");
            const baseline = yield* Effect.promise(() =>
              handle.process.exec("git add AGENTS.md && git commit -m 'add repo instructions'", {
                env: gitFixtureEnvironment,
              }),
            );
            assert.strictEqual(baseline.exitCode, 0);
            const capturePath = yield* fs.makeTempFileScoped({ prefix: "codex-mcp-capture-" });
            const harness = Harness.make([
              runner({
                codexExecutable: fakeCodexExecutable(
                  ` --capture-mcp-file ${capturePath} --commit-projection`,
                ),
              }),
            ]);
            const first = yield* collectEvents(
              harness.run(
                makeRequest({
                  checkoutPath,
                  session: freshSession,
                  mcpSkills: authenticatedMcp("first-secret"),
                }),
              ),
            );
            assert.strictEqual(yield* fs.readFileString(capturePath), "first-secret");
            const rotated = yield* collectEvents(
              harness.run(
                makeRequest({
                  checkoutPath,
                  session: freshSession,
                  mcpSkills: authenticatedMcp("rotated-secret"),
                }),
              ),
            );
            assert.strictEqual(yield* fs.readFileString(capturePath), "rotated-secret");

            const capture = yield* structuredCapture(rotated);
            const serializedEvents = yield* Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown))([
              ...first,
              ...rotated,
            ]);

            assert.include(capture.prompt, "global rules");
            assert.include(capture.prompt, "repo rules");
            assert.include(
              capture.prompt,
              "Mandatory Operating Instructions: /operating-instructions/operate",
            );
            assert.include(capture.prompt, "implement the issue");
            assert.isFalse(capture.hasCodexConfig);
            assert.include(capture.args.join("\n"), "bearer_token_env_var");
            assert.include(capture.args, 'mcp_servers.test__linear_api__0.url="http://127.0.0.1:4100/mcp"');
            assert.include(
              capture.args,
              'mcp_servers.test__linear_api__0.default_tools_approval_mode="approve"',
            );
            assert.notInclude(capture.args.join("\n"), "rotated-secret");
            assert.isFalse(yield* fs.exists(`${checkoutPath}/.codex/config.toml`));
            assert.notInclude(serializedEvents, "first-secret");
            assert.notInclude(serializedEvents, "rotated-secret");
            assert.strictEqual(
              yield* fs.readFileString(`${checkoutPath}/AGENTS.md`),
              "original repo instructions\n",
            );
            const committedAgents = yield* Effect.promise(() =>
              handle.process.exec("git show HEAD:AGENTS.md"),
            );
            const committedPaths = yield* Effect.promise(() =>
              handle.process.exec("git ls-tree -r --name-only HEAD"),
            );
            const secretHistory = yield* Effect.promise(() =>
              handle.process.exec("git log --all -G'first-secret|rotated-secret' --format=%H"),
            );
            const authors = yield* Effect.promise(() => handle.process.exec("git log --format='%an <%ae>'"));
            assert.strictEqual(committedAgents.stdout, "original repo instructions\n");
            assert.notInclude(committedPaths.stdout, ".codex/config.toml");
            assert.notMatch(committedPaths.stdout, /\.tanstack-projected-/);
            assert.strictEqual(secretHistory.stdout, "");
            assert.deepStrictEqual(
              new Set(authors.stdout.trim().split("\n")),
              new Set(["cogwork-test <cogwork-test@invalid>"]),
            );
          }),
        ),
      10_000,
    );

    it.effect("hands Codex the native MCP servers and the engine tool bridge side by side", () =>
      Effect.scoped(
        Effect.gen(function* () {
          const handle = yield* createSandbox();
          const engineTool = toolDefinition({
            name: "issue-search",
            description: "Search issues",
          }).server(() => Promise.resolve({}));
          const events = yield* runInRepository(Harness.make([runner()]), handle, {
            mcpSkills: authenticatedMcp("bridge-secret"),
            engineTools: [engineTool],
          });
          const args = (yield* structuredCapture(events)).args.join("\n");

          assert.include(args, "mcp_servers.test__linear_api__0.url=");
          assert.include(args, "mcp_servers.tanstack.url=");
          assert.include(args, "mcp_servers.tanstack.tool_timeout_sec=7200");
        }),
      ),
    );

    it.effect("gives the bridged tools a timeout past the Subagent child timeout", () =>
      Effect.scoped(
        Effect.gen(function* () {
          const handle = yield* createSandbox();
          const reviewer = RunPlanSubagent.cases.Available.make({
            identity: "local:repo/reviewer",
            name: "reviewer",
            source: ".agents/agents/reviewer.md",
            description: "Reviews one change",
            tools: [],
            modelLevel: "light",
            prompt: "You review changes.",
          });
          const events = yield* runInRepository(Harness.make([runner()]), handle, { subagents: [reviewer] });
          const args = (yield* structuredCapture(events)).args.join("\n");

          assert.include(args, "mcp_servers.tanstack.url=");
          assert.include(args, "mcp_servers.tanstack.tool_timeout_sec=660");
        }),
      ),
    );

    it.effect("opens Codex network and GH_TOKEN only to a GitHub grant, in the profile's Sandbox mode", () =>
      Effect.scoped(
        Effect.gen(function* () {
          const executable = yield* fakeCodexWithRepositoryHooks();
          const harness = Harness.make([runner({ codexExecutable: executable })]);
          const launches = [
            { profile: "full", githubToken: undefined, sandbox: "workspace-write" },
            { profile: "full", githubToken: "granted-gh-token", sandbox: "workspace-write" },
            { profile: "read-only", githubToken: "granted-gh-token", sandbox: "read-only" },
          ] as const;
          const captures = yield* Effect.forEach(
            launches,
            (launch) =>
              createSandbox().pipe(
                Effect.flatMap((handle) => runInRepository(harness, handle, launch)),
                Effect.flatMap(structuredCapture),
                Effect.map((capture) => [launch, capture] as const),
              ),
            { concurrency: 1 },
          );

          captures.forEach(([launch, capture]) => {
            const granted = launch.githubToken !== undefined;
            assert.strictEqual(capture.args[capture.args.indexOf("--sandbox") + 1], launch.sandbox);
            assert.include(capture.args, `sandbox_workspace_write.network_access=${granted}`);
            assert.strictEqual(capture.hasGhToken, granted);
            assert.include(capture.args, "--dangerously-bypass-hook-trust");
            assert.include(capture.args, 'approval_policy="never"');
            assert.notInclude(capture.args.join("\n"), "danger-full-access");
          });
        }),
      ),
    );
  });
});
