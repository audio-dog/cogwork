import {
  AgUiEvent,
  agUiIsSubagentEvent,
  agUiUsage,
  HarnessCatalogChoice,
  type ModelLevel,
  RunPlan,
  RunPlanContributionMember,
  RunPlanSubagent,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import { EventType, type StreamChunk, type TextOptions, toolDefinition } from "@tanstack/ai";
import { createSecrets, getSandbox, getWorkspaceProjection } from "@tanstack/ai-sandbox";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Stream from "effect/Stream";
import * as Struct from "effect/Struct";

import { externalHarnessRunner } from "./external-harness-runtime";
import {
  ControlledAdapter,
  type ControlledOptions,
  ControlledProbe,
  descriptor,
  freshSession,
  harnessRunnerLayer,
  makeHarness,
  request,
  resumedSession,
  runtimeCapabilities,
  terminalEvents,
  toAsyncIterable,
  ungrantedAccess,
} from "./external-harness-runtime-fixtures";
import { hasToolResults, subagentCallTurn, textTurn } from "./testing/scripted-adapter";

const subagent = (subagentName: string, modelLevel: ModelLevel) =>
  RunPlanSubagent.cases.Available.make({
    identity: `local:repo/${subagentName}`,
    name: subagentName,
    source: `.agents/agents/${subagentName}.md`,
    description: `The ${subagentName} Subagent`,
    tools: [],
    modelLevel,
    prompt: `You are the ${subagentName}.`,
  });

const setProcessCacheHome = (value: Option.Option<string>) =>
  Effect.sync(() => {
    Option.match(value, {
      onNone: () => Reflect.deleteProperty(process.env, "XDG_CACHE_HOME"),
      onSome: (path) => Reflect.set(process.env, "XDG_CACHE_HOME", path),
    });
  });

describe("external Harness runtime", { timeout: 30_000 }, () => {
  it.layer(harnessRunnerLayer)((it) => {
    it("owns the common external Harness declaration", () => {
      const runner = externalHarnessRunner(descriptor([], new ControlledProbe()), {
        authentication: () => Effect.succeed({ mode: "host", secrets: {} }),
      });

      assert.strictEqual(runner.sessionKind, "opaque-handle");
      assert.deepStrictEqual(runner.projectedMembers, [
        "Harness Adapter",
        "Instructions",
        "Messages",
        "MCP",
        "Middleware",
        "Sandbox",
        "Structured Output",
        "Persistence",
        "Connections",
        "Tools",
        "Skills",
      ]);
      assert.deepStrictEqual(runner.planMiddleware, ["sandbox"]);
    });

    it.effect(
      "projects mandatory instructions through one Harness Workspace and keeps work context user-authored",
      () =>
        Effect.gen(function* () {
          const fs = yield* FileSystem.FileSystem;
          const checkout = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-workspace-projection-" });
          const probe = new ControlledProbe();
          const base = descriptor(terminalEvents, probe);
          const harness = makeHarness({ ...base, transport: {} });
          const plan = RunPlan.make(
            Struct.assign(request, { sandbox: Struct.assign(request.sandbox, { workspace: checkout }) }),
          );

          yield* harness
            .run({ plan, session: freshSession, access: ungrantedAccess, mcpCredentials: new Map() })
            .pipe(Stream.runDrain);

          const chatOptions = probe.chatOptions[0];
          if (!chatOptions) return assert.fail("adapter received no chat options");
          const projection = getWorkspaceProjection(runtimeCapabilities(chatOptions));
          const instructions = yield* fs.readFileString(`${checkout}/AGENTS.md`);
          assert.include(instructions, "Follow repo rules.");
          assert.include(instructions, "Mandatory Operating Instructions: /instructions/implement-agent");
          assert.strictEqual(projection.root, checkout);
          const messages = probe.chatOptions[0]?.messages ?? [];
          assert.strictEqual(messages.length, 2);
          assert.strictEqual(messages[0]?.role, "user");
          assert.include(messages[0]?.content ?? "", "Ship the external Harness change.");
          assert.include(messages[0]?.content ?? "", "Keep this instruction in the admitted snapshot.");
          assert.deepStrictEqual(messages[1], { role: "user", content: "Implement #147." });
          assert.deepStrictEqual(probe.chatOptions[0]?.systemPrompts, []);
        }),
    );

    it.effect("renders only the Run Plan's engine tools", () =>
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem;
        const checkout = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-engine-tool-" });
        const pullRequestTool = toolDefinition({
          name: "pull-request",
          description: "Read a pull request",
        }).server(() => Promise.resolve({}));
        const hiddenTool = toolDefinition({
          name: "hidden-tool",
          description: "Must stay hidden",
        }).server(() => Promise.resolve({}));
        const plan = RunPlan.make(
          Struct.assign(request, {
            tools: ["pull-request"],
            sandbox: Struct.assign(request.sandbox, { workspace: checkout }),
          }),
        );
        const probe = new ControlledProbe();

        yield* makeHarness(descriptor(terminalEvents, probe))
          .run({
            plan,
            session: freshSession,
            access: ungrantedAccess,
            mcpCredentials: new Map(),
            engineTools: [pullRequestTool, hiddenTool],
          })
          .pipe(Stream.runDrain);

        assert.deepStrictEqual(
          probe.chatOptions[0]?.tools?.map(({ name }) => name),
          ["pull-request"],
        );
      }),
    );

    it.effect(
      "starts each admitted Subagent on its level's model or the Run's own selection, adds its usage, and writes no file",
      () =>
        Effect.gen(function* () {
          const fs = yield* FileSystem.FileSystem;
          const checkout = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-subagent-checkout-" });
          const unavailable = RunPlanSubagent.cases.Unavailable.make({
            identity: "local:repo/broken",
            name: "broken",
            source: ".agents/agents/broken.md",
            reason: "no frontmatter",
          });
          const parentTurn = (options: TextOptions<ControlledOptions>): ReadonlyArray<StreamChunk> =>
            hasToolResults(options)
              ? [
                  ...terminalEvents.slice(0, -1),
                  {
                    type: EventType.RUN_FINISHED,
                    threadId: "session-148",
                    runId: request.id,
                    usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 },
                  },
                ]
              : subagentCallTurn(
                  [
                    { id: "call-reviewer", agent: "reviewer", task: "Review the diff." },
                    { id: "call-scout", agent: "scout", task: "Find the seam." },
                  ],
                  1,
                );
          const probe = new ControlledProbe();
          const { estimateUsage: _estimate, ...base } = descriptor([], probe);
          const harness = makeHarness({
            ...base,
            catalog: {
              models: [
                HarnessCatalogChoice.make({
                  value: "catalog-model",
                  label: "Catalog model",
                  options: [{ type: "boolean", id: "context", label: "1M Context", defaultValue: false }],
                }),
              ],
            },
            declaredMembers: ["Subagents"],
            modelLevels: { light: "controlled-light" },
            makeAdapter: (resolved) => {
              probe.resolved.push(resolved);
              const turn =
                resolved.request.subagents.length > 0 ? parentTurn : () => textTurn("child done", 5);
              return new ControlledAdapter((options) => toAsyncIterable(turn(options)), probe);
            },
          });

          const events = yield* harness
            .run({
              plan: RunPlan.make(
                Struct.assign(request, {
                  harness: Struct.assign(request.harness, {
                    model: "catalog-model",
                    options: { context: true },
                  }),
                  subagents: [subagent("reviewer", "light"), subagent("scout", "standard"), unavailable],
                  sandbox: Struct.assign(request.sandbox, { workspace: checkout }),
                }),
              ),
              session: resumedSession,
              access: ungrantedAccess,
              mcpCredentials: new Map(),
            })
            .pipe(Stream.runCollect);

          const children = probe.resolved.slice(1).map(({ request: child }) => child);
          assert.sameDeepMembers(
            children.map(({ selection: { model, options } }) => ({ model, options })),
            [
              { model: "controlled-light", options: {} },
              { model: "catalog-model", options: { context: true } },
            ],
          );
          assert.isTrue(
            children.every(({ identity, tools }) => identity.resumeHandle === null && tools.length === 0),
          );
          assert.deepStrictEqual(
            probe.chatOptions[0]?.tools?.map(({ name }) => name),
            ["reviewer", "scout"],
          );
          const childCall = (prompt: string) =>
            probe.chatOptions.find(({ systemPrompts }) => systemPrompts?.includes(prompt));
          assert.deepStrictEqual(childCall("You are the reviewer.")?.messages.at(-1), {
            role: "user",
            content: "Review the diff.",
          });
          assert.deepStrictEqual(childCall("You are the scout.")?.messages.at(-1), {
            role: "user",
            content: "Find the seam.",
          });
          const finished = events.findLast((event) => event.type === EventType.RUN_FINISHED);
          assert.strictEqual(finished ? agUiUsage(finished)?.totalTokens : null, 22);
          assert.deepStrictEqual(yield* fs.readDirectory(checkout), []);
        }),
    );

    it.effect(
      "sends a child's events, scrubbed, into the Run before RUN_FINISHED, and estimates no child text",
      () =>
        Effect.gen(function* () {
          const fs = yield* FileSystem.FileSystem;
          const checkout = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-subagent-events-" });
          const secret = "anthropic-test-key-secret";
          const probe = new ControlledProbe();
          const base = descriptor([], probe);
          const harness = makeHarness(
            {
              ...base,
              declaredMembers: ["Subagents"],
              makeAdapter: ({ request: resolved }) => {
                const turn = (options: TextOptions<ControlledOptions>) => {
                  if (resolved.subagents.length === 0) return textTurn(`child saw ${secret}`, 1);
                  return hasToolResults(options)
                    ? terminalEvents
                    : subagentCallTurn([{ id: "call-1", agent: "reviewer", task: "Review." }], 1);
                };
                return new ControlledAdapter((options) => toAsyncIterable(turn(options)), probe);
              },
            },
            { authentication: Effect.succeed({ mode: "host", secrets: createSecrets({ KEY: secret }) }) },
          );

          const events = yield* harness
            .run({
              plan: RunPlan.make(
                Struct.assign(request, {
                  subagents: [subagent("reviewer", "standard")],
                  sandbox: Struct.assign(request.sandbox, { workspace: checkout }),
                }),
              ),
              session: freshSession,
              access: ungrantedAccess,
              mcpCredentials: new Map(),
            })
            .pipe(Stream.runCollect);

          const childEvents = events.filter(agUiIsSubagentEvent);
          assert.deepStrictEqual(
            childEvents.map(({ type }) => type),
            [
              "SUBAGENT_STARTED",
              "CUSTOM",
              "ACTIVITY_SNAPSHOT",
              "CUSTOM",
              "ACTIVITY_SNAPSHOT",
              "TEXT_MESSAGE_START",
              "TEXT_MESSAGE_CONTENT",
              "TEXT_MESSAGE_END",
              "SUBAGENT_FINISHED",
            ],
          );
          assert.strictEqual(
            childEvents.find(AgUiEvent.guards.TEXT_MESSAGE_CONTENT)?.delta,
            "child saw [redacted]",
          );
          const finished = events.at(-1);
          assert.strictEqual(finished?.type, EventType.RUN_FINISHED);
          assert.strictEqual(finished ? agUiUsage(finished)?.outputTokens : null, 0);
        }),
    );

    it.effect(
      "gives each Run its own writable cache directory, ignores the host's, and removes it when the Run ends or fails",
      () =>
        Effect.acquireUseRelease(
          Config.option(Config.String("XDG_CACHE_HOME")).pipe(
            Effect.tap(() => setProcessCacheHome(Option.some("/host/cache"))),
          ),
          () =>
            Effect.gen(function* () {
              const fs = yield* FileSystem.FileSystem;
              const checkout = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-run-cache-checkout-" });
              const plan = RunPlan.make(
                Struct.assign(request, { sandbox: Struct.assign(request.sandbox, { workspace: checkout }) }),
              );
              const probe = new ControlledProbe();
              const existingCaches: Array<string> = [];
              probe.inspect = (options) =>
                getSandbox(runtimeCapabilities(options))
                  .process.exec('test -d "$XDG_CACHE_HOME" && printf %s "$XDG_CACHE_HOME"')
                  .then(({ stdout }) => {
                    existingCaches.push(stdout);
                  });
              const failedTurn: ReadonlyArray<StreamChunk> = [
                { type: EventType.RUN_STARTED, threadId: "session-148", runId: request.id },
                { type: EventType.RUN_ERROR, message: "controlled turn failed" },
              ];
              const runWith = (chunks: ReadonlyArray<StreamChunk>) =>
                makeHarness(descriptor(chunks, probe))
                  .run({ plan, session: freshSession, access: ungrantedAccess, mcpCredentials: new Map() })
                  .pipe(Stream.runDrain);

              yield* runWith(terminalEvents);
              const failure = yield* Effect.flip(runWith(failedTurn));
              assert.strictEqual(failure.message, "controlled turn failed");

              const [first, second] = existingCaches;
              if (!first || !second)
                return assert.fail(`cache directories were not seen: ${existingCaches.join(",")}`);
              assert.notStrictEqual(first, second);
              assert.deepStrictEqual(
                probe.resolved.map(({ request: resolved }) => resolved.writablePaths),
                [[first], [second]],
              );
              assert.isFalse(yield* fs.exists(first));
              assert.isFalse(yield* fs.exists(second));
            }),
          setProcessCacheHome,
        ),
    );

    it.effect("supplies Run Plan Skills through chat()", () =>
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem;
        const checkout = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-skills-checkout-" });
        const skillRoot = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-skills-source-" });
        const skillFile = `${skillRoot}/release.md`;
        yield* fs.writeFileString(
          skillFile,
          "---\nname: release-notes\ndescription: Cut a release.\n---\n# Release\nTag, then publish.",
        );
        yield* fs.writeFileString(`${skillRoot}/broken.md`, "# No frontmatter");
        yield* fs.writeFileString(
          `${skillRoot}/oversized.md`,
          `---\nname: oversized\ndescription: Oversized ${"x".repeat(16_000)}\n---\nBody.`,
        );
        const plan = RunPlan.make(
          Struct.assign(request, {
            skills: [
              RunPlanContributionMember.make({
                identity: "local:repo/skill/release",
                name: "release",
                source: skillFile,
              }),
              RunPlanContributionMember.make({
                identity: "local:repo/skill/broken",
                name: "broken",
                source: `${skillRoot}/broken.md`,
              }),
              RunPlanContributionMember.make({
                identity: "local:repo/skill/missing",
                name: "missing",
                source: `${skillRoot}/missing.md`,
              }),
              RunPlanContributionMember.make({
                identity: "local:repo/skill/oversized",
                name: "oversized",
                source: `${skillRoot}/oversized.md`,
              }),
            ],
            sandbox: Struct.assign(request.sandbox, { workspace: checkout }),
          }),
        );
        const loaded: Array<string> = [];
        const probe = new ControlledProbe();
        probe.inspect = (options) => {
          const loadSkill = options.tools?.find(({ name }) => name === "load_skill")?.execute;
          if (!loadSkill) return Promise.resolve();
          const load = (name: string) =>
            Promise.resolve(loadSkill({ name })).then(
              (result) => {
                loaded.push(Predicate.hasProperty(result, "content") ? String(result.content) : "");
              },
              (refusal) => {
                loaded.push(String(refusal));
              },
            );
          return load("release").then(() => load("release-notes"));
        };

        yield* makeHarness(descriptor(terminalEvents, probe))
          .run({ plan, session: freshSession, access: ungrantedAccess, mcpCredentials: new Map() })
          .pipe(Stream.runDrain);

        const catalog = (probe.chatOptions[0]?.systemPrompts ?? [])
          .map((prompt) => (Predicate.isString(prompt) ? prompt : prompt.content))
          .join("\n");
        assert.include(catalog, "Cut a release.");
        assert.notInclude(catalog, "release-notes");
        assert.notInclude(catalog, "broken");
        assert.notInclude(catalog, "missing");
        assert.notInclude(catalog, "Oversized");
        assert.lengthOf(loaded, 2);
        assert.include(loaded[0], "Tag, then publish.");
        assert.include(loaded[1], "Skill release-notes is not in the Run Plan");
        assert.deepStrictEqual(yield* fs.readDirectory(checkout), []);
      }),
    );
  });
});
