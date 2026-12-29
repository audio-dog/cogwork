import { agUiIsSessionHandleEvent } from "@cogwork/contracts";
import { Harness, SessionStore } from "@cogwork/engine";
import { assert, describe, it } from "@effect/vitest";
import { toolDefinition } from "@tanstack/ai";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import { claudeCodeRunner } from "./harness";
import { harnessLayer } from "./harness-credential-fixtures";
import {
  adapterHasEffort,
  byokAuthentication,
  capturedDisallowedTools,
  captureFrom,
  captureOperation,
  captureRunFailure,
  companionName,
  companionRunner,
  createTestSandbox,
  destroyTestSandbox,
  hostAuthentication,
  makeLiveHarness,
  makeRequest,
  NativeSettings,
  name,
  resumedSession,
  sessionHandles,
  sessionStore,
  structuredObjects,
  testProcessDeadline,
} from "./harness-fixtures";

describe("Claude Code host Harness", { timeout: 30_000 }, () => {
  it.layer(harnessLayer)((it) => {
    it.effect("registers an explicit Claude authentication binding", () =>
      Effect.sync(() => {
        const hostRunner = claudeCodeRunner({ name, authentication: hostAuthentication });
        const byokRunner = claudeCodeRunner({ name, authentication: byokAuthentication });

        assert.strictEqual(hostRunner.name, name);
        assert.strictEqual(hostRunner.sessionKind, "opaque-handle");
        assert.deepStrictEqual(hostRunner.authentication, {
          mode: "host",
          reference: "Claude Code host login on this Runtime Host",
        });
        assert.deepStrictEqual(byokRunner.authentication, {
          mode: "byok",
          reference: "Anthropic provider key in the Credential store",
        });
        assert.deepStrictEqual(hostRunner.capabilities, {
          authenticationModes: ["host", "byok"],
          session: { affinity: "sandbox-lineage", fork: true, humanAttach: false },
          structuredOutput: "native",
          policyFidelity: { commands: "profile-only", network: "exact" },
          fileEventFidelity: "terminal-only",
          usageQuality: "metered",
          readinessDiagnostics: true,
          journal: true,
          takeover: true,
        });
        assert.isFalse(adapterHasEffort);
      }),
    );

    it.effect("dispatches catalog defaults and selected effort in Claude native form", () =>
      Effect.gen(function* () {
        const defaults = yield* makeLiveHarness();
        const defaultEvents = yield* defaults.harness
          .run(makeRequest(defaults.handle.id))
          .pipe(Stream.runCollect);
        const defaultCapture = yield* captureFrom(defaultEvents);
        const selected = yield* makeLiveHarness();
        const selectedEvents = yield* selected.harness
          .run(makeRequest(selected.handle.id, { model: "opus", effort: "xhigh" }))
          .pipe(Stream.runCollect);
        const selectedCapture = yield* captureFrom(selectedEvents);
        const argumentAfter = (args: ReadonlyArray<string>, flag: string) => args.at(args.indexOf(flag) + 1);

        assert.strictEqual(argumentAfter(defaultCapture.args, "--model"), "sonnet");
        assert.strictEqual(argumentAfter(defaultCapture.args, "--effort"), "high");
        assert.strictEqual(argumentAfter(selectedCapture.args, "--model"), "opus");
        assert.strictEqual(argumentAfter(selectedCapture.args, "--effort"), "xhigh");
      }),
    );

    it.effect("gives the engine tool bridge the Run budget as Claude's MCP tool timeouts", () =>
      Effect.gen(function* () {
        const engineTool = toolDefinition({ name: "worktree-setup", description: "Run setup" }).server(() =>
          Promise.resolve({}),
        );
        const withTools = yield* makeLiveHarness();
        const toolCapture = yield* captureFrom(
          yield* withTools.harness
            .run(makeRequest(withTools.handle.id, { engineTools: [engineTool] }))
            .pipe(Stream.runCollect),
        );
        const withoutTools = yield* makeLiveHarness();
        const plainCapture = yield* captureFrom(
          yield* withoutTools.harness.run(makeRequest(withoutTools.handle.id)).pipe(Stream.runCollect),
        );

        assert.deepStrictEqual(
          [toolCapture, plainCapture].map(({ mcpToolTimeout, mcpToolIdleTimeout }) => ({
            mcpToolTimeout,
            mcpToolIdleTimeout,
          })),
          [
            { mcpToolTimeout: "7200000", mcpToolIdleTimeout: "7200000" },
            { mcpToolTimeout: null, mcpToolIdleTimeout: null },
          ],
        );
      }),
    );

    it.effect("rejects unsupported model options without retrying", () =>
      Effect.gen(function* () {
        const { handle, harness } = yield* makeLiveHarness();
        const error = yield* harness
          .run(makeRequest(handle.id, { model: "haiku", effort: "high" }))
          .pipe(Stream.runDrain, Effect.flip);

        assert.strictEqual(error.reason, "stale-selection");
        assert.isFalse(error.retryable);
      }),
    );

    it.effect("rejects a Ramp Router org model on host login", () =>
      Effect.gen(function* () {
        const { handle, harness } = yield* makeLiveHarness();
        const error = yield* harness
          .run(makeRequest(handle.id, { model: "org/coding-anthropic" }))
          .pipe(Stream.runDrain, Effect.flip);

        assert.strictEqual(error.reason, "stale-selection");
      }),
    );

    it.effect("keeps another Harness ready when Claude Code is unavailable", () =>
      Effect.gen(function* () {
        const harness = Harness.make([
          claudeCodeRunner({
            name,
            authentication: hostAuthentication,
            claudeExecutable: "missing-claude-code-152",
          }),
          companionRunner,
        ]);
        const claude = yield* harness.readiness(name);
        const companion = yield* harness.readiness(companionName);

        assert.strictEqual(claude.operational.status, "unavailable");
        assert.strictEqual(companion.operational.status, "ready");
      }),
    );

    it.effect("projects read-only policy and resumes only the owning Sandbox lineage without forking", () =>
      Effect.gen(function* () {
        const { handle, harness } = yield* makeLiveHarness();
        const events = yield* harness
          .run(makeRequest(handle.id, { profile: "read-only", session: resumedSession }))
          .pipe(Stream.runCollect);
        const capture = yield* captureFrom(events);

        assert.strictEqual(capture.resume, "fake-claude-session-1");
        assert.deepNestedInclude(
          events.find((event) => event.type === "RUN_STARTED"),
          { runId: "run-claude-test", threadId: resumedSession },
        );
        assert.isFalse(capture.forkSession);
        assert.notMatch(capture.mcpConfigArgument ?? "", /^\{/);
        assert.include(capture.args, "--disallowedTools");
        assert.include(capture.args.join(" "), "Write,Edit,MultiEdit");
        assert.include(capture.args.join(" "), "NotebookEdit");
        assert.includeMembers(capturedDisallowedTools(capture), [
          "Bash",
          "ScheduleWakeup",
          "CronCreate",
          "CronDelete",
          "CronList",
        ]);
        assert.strictEqual(capture.permissionMode, "acceptEdits");
        assert.include(capture.args, "--permission-prompt-tool");
      }),
    );

    it.effect(
      "projects every Operation into a non-interactive native Sandbox posture",
      () =>
        Effect.gen(function* () {
          const captures = yield* Effect.forEach(
            ["read-only", "full"] as const,
            (profile) => captureOperation("operate", profile),
            { concurrency: 1 },
          );
          yield* Effect.forEach(
            captures,
            ([profile, capture]) =>
              Schema.decodeUnknownEffect(NativeSettings)(capture.settings).pipe(
                Effect.tap((settings) =>
                  Effect.sync(() => {
                    const readOnly = profile === "read-only";
                    const disallowed = capturedDisallowedTools(capture);

                    assert.deepStrictEqual(settings.sandbox, {
                      enabled: true,
                      failIfUnavailable: true,
                      allowUnsandboxedCommands: false,
                      autoAllowBashIfSandboxed: !readOnly,
                      network: { allowedDomains: [], allowLocalBinding: !readOnly },
                      credentials: {
                        envVars: [
                          { name: "ANTHROPIC_API_KEY", mode: "deny" },
                          { name: "ANTHROPIC_AUTH_TOKEN", mode: "deny" },
                        ],
                      },
                    });
                    assert.include(settings.permissions.deny, "Bash(*rm*-rf /*)");
                    assert.deepStrictEqual(settings.permissions.allow, []);
                    assert.include(capture.args, "--strict-mcp-config");
                    assert.strictEqual(capture.claudeAiMcpServers, "false");
                    assert.deepStrictEqual(settings.attribution, { commit: "", pr: "", sessionUrl: false });
                    assert.strictEqual(capture.settingSources, "");
                    assert.strictEqual(
                      capture.permissionMode,
                      readOnly ? "acceptEdits" : "bypassPermissions",
                    );
                    assert.deepStrictEqual(disallowed, [
                      ...(readOnly ? ["Bash"] : []),
                      "Write",
                      "Edit",
                      "MultiEdit",
                      "NotebookEdit",
                      "ScheduleWakeup",
                      "CronCreate",
                      "CronDelete",
                      "CronList",
                    ]);
                  }),
                ),
              ),
            { concurrency: 1, discard: true },
          );
        }),
      10_000,
    );

    it.effect("cancels the Claude child when its Harness stream is interrupted", () =>
      Effect.gen(function* () {
        const { handle, harness } = yield* makeLiveHarness(" --hang");

        yield* harness
          .run(makeRequest(handle.id))
          .pipe(Stream.takeUntil(agUiIsSessionHandleEvent), Stream.runDrain);

        const pid = yield* Schema.decodeEffect(Schema.FiniteFromString)(
          yield* Effect.promise(() => handle.fs.read("/workspace/.claude-pid")),
        );
        const stopped = yield* Effect.promise(() =>
          handle.process.exec(
            `for attempt in $(seq 1 100); do state=$(ps -o stat= -p ${pid} 2>/dev/null); case "$state" in ""|Z*) exit 0 ;; esac; sleep 0.01; done; exit 1`,
          ),
        ).pipe(Effect.timeout(testProcessDeadline));
        assert.strictEqual(stopped.exitCode, 0);
      }),
    );

    it.effect("maps native Claude failures into retryable turn diagnostics", () =>
      Effect.gen(function* () {
        const { error, seen } = yield* captureRunFailure(" --run-error");

        assert.strictEqual(error.reason, "turn");
        assert.isTrue(error.retryable);
        assert.include(error.message, "Claude turn failed");
        assert.isTrue(seen.some((event) => event.type === "RUN_ERROR"));
      }),
    );

    it.effect("keeps service authentication failures retryable", () =>
      Effect.gen(function* () {
        const { error } = yield* captureRunFailure(" --authentication-run-error");

        assert.strictEqual(error.reason, "turn");
        assert.isTrue(error.retryable);
        assert.include(error.message, "MCP server authentication failed");
      }),
    );

    it.effect(
      "probes authenticated Claude launch, Session resume, and native structured output when enabled",
      () =>
        Effect.gen(function* () {
          const enabled = yield* Config.String("COGWORK_LIVE_CLAUDE_PROBE").pipe(Config.withDefault("0"));
          if (enabled !== "1") return;
          const handle = yield* Effect.acquireRelease(createTestSandbox(), destroyTestSandbox);
          const harness = Harness.make([claudeCodeRunner({ name, authentication: hostAuthentication })]);
          const fresh = yield* harness
            .run(makeRequest(handle.id))
            .pipe(Stream.runCollect, Effect.timeout("2 minutes"));
          const sessionHandle = Option.fromNullishOr(sessionHandles(fresh)[0]);
          if (Option.isNone(sessionHandle))
            return assert.fail("authenticated Claude emitted no Session handle");
          assert.lengthOf(structuredObjects(fresh), 1);
          const resumed = yield* harness.run(makeRequest(handle.id, { session: resumedSession })).pipe(
            Stream.runCollect,
            Effect.provideService(SessionStore.SessionStore, {
              ...sessionStore,
              resumeHandle: () => Effect.succeed(Option.getOrNull(sessionHandle)),
            }),
            Effect.timeout("2 minutes"),
          );
          assert.isTrue(sessionHandles(resumed).length > 0);
          assert.lengthOf(structuredObjects(resumed), 1);
        }),
    );
  });
});
