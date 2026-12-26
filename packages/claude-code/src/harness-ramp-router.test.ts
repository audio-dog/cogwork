import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";

import { rampRouterHarnessLayer } from "./harness-credential-fixtures";
import {
  captureFrom,
  containsString,
  makeLiveHarness,
  makeRequest,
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

    it.effect("runs a Ramp Router org model with its selected effort", () =>
      Effect.gen(function* () {
        const { handle, harness } = yield* makeLiveHarness("", rampRouterAuthentication);
        const events = yield* harness
          .run(makeRequest(handle.id, { model: "org/coding-anthropic", effort: "xhigh" }))
          .pipe(Stream.runCollect);
        const { args } = yield* captureFrom(events);

        assert.strictEqual(args.at(args.indexOf("--model") + 1), "org/coding-anthropic");
        assert.strictEqual(args.at(args.indexOf("--effort") + 1), "xhigh");
      }),
    );

    it.effect(
      "reports Router's rejection of the key as a credential failure with the command that stores one",
      () =>
        Effect.gen(function* () {
          const { handle, harness } = yield* makeLiveHarness(
            " --ramp-router-key-run-error",
            rampRouterAuthentication,
          );
          const error = yield* harness.run(makeRequest(handle.id)).pipe(Stream.runDrain, Effect.flip);

          assert.strictEqual(error.reason, "credential");
          assert.isFalse(error.retryable);
          assert.include(error.message, "cogwork login key --provider ramp-router");
        }),
    );
  });
});
