import { Harness } from "@cogwork/engine";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";

import { claudeCodeRunner } from "./harness";
import { missingRampRouterHarnessLayer, rampRouterHarnessLayer } from "./harness-credential-fixtures";
import {
  captureFrom,
  containsString,
  fakeClaudeExecutable,
  makeLiveHarness,
  makeRequest,
  name,
  rampRouterAuthentication,
  withInheritedCredentialEnvironment,
} from "./harness-fixtures";

describe("Claude Code through Ramp Router", { timeout: 30_000 }, () => {
  it.layer(rampRouterHarnessLayer)((it) => {
    it.effect("sends the stored Router key to Router as a bearer token, and no Anthropic key", () =>
      Effect.gen(function* () {
        const { handle, harness } = yield* makeLiveHarness("", rampRouterAuthentication);
        const events = yield* withInheritedCredentialEnvironment(
          harness.run(makeRequest(handle.id, { mcp: true })).pipe(Stream.runCollect),
        );
        const capture = yield* captureFrom(events);

        assert.strictEqual(capture.authToken, "[redacted]");
        assert.isNull(capture.apiKey);
        assert.strictEqual(capture.anthropicBaseUrl, "https://api.router.com");
        assert.strictEqual(capture.anthropicCustomHeaders, "X-Gateway-Client: claude-code");
        assert.strictEqual(capture.settingSources, "");
        assert.strictEqual(capture.mcpBearer, "[redacted]");
        assert.isFalse(containsString(events, "ramp-router-test-key"));
        assert.notInclude(capture.args.join(" "), "ramp-router-test-key");
      }),
    );
  });

  it.layer(missingRampRouterHarnessLayer)((it) => {
    it.effect(
      "reports a missing Router key with the command that stores one, and never uses host login",
      () =>
        Effect.gen(function* () {
          const runner = claudeCodeRunner({
            name,
            authentication: rampRouterAuthentication,
            claudeExecutable: fakeClaudeExecutable(),
          });
          const readiness = yield* runner.readiness();
          const error = yield* Harness.make([runner]).preflight(name, "full", "sonnet").pipe(Effect.flip);

          assert.strictEqual(readiness.operational.status, "unavailable");
          assert.deepInclude(readiness.authentication, { mode: "byok", status: "unavailable" });
          assert.include(readiness.authentication.diagnostic, "cogwork login key --provider ramp-router");
          assert.strictEqual(error.reason, "credential");
          assert.include(error.message, "cogwork login key --provider ramp-router");
        }),
    );
  });
});
