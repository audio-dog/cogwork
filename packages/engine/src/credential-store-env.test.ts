import { assert, describe, it } from "@effect/vitest";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";

import { CredentialStore, layerEnv } from "./credential-store";
import { account, capturingLogs, CredentialLogProbe, logMessageIncludes } from "./credential-store-fixtures";

const withEnv = (env: Record<string, string>) =>
  Effect.provide(Layer.mergeAll(layerEnv, ConfigProvider.layer(ConfigProvider.fromEnv({ env }))));

describe("CredentialStore (env)", () => {
  it.effect("returns the token held by the account's env var", () =>
    Effect.gen(function* () {
      const store = yield* CredentialStore;
      const credential = yield* store.bearerToken(account);
      assert.strictEqual(Redacted.value(credential.token), "test-key");
      assert.strictEqual(credential.source, "env");
    }).pipe(withEnv({ LINEAR_API_KEY: "test-key" })),
  );

  it.effect("reads the env var the account names rather than a default", () =>
    Effect.gen(function* () {
      const store = yield* CredentialStore;
      const credential = yield* store.bearerToken({ ...account, tokenEnv: "OTHER_LINEAR_KEY" });
      assert.strictEqual(Redacted.value(credential.token), "other-key");
    }).pipe(withEnv({ LINEAR_API_KEY: "test-key", OTHER_LINEAR_KEY: "other-key" })),
  );

  it.effect("fails when the env var is unset", () =>
    Effect.gen(function* () {
      const store = yield* CredentialStore;
      const error = yield* Effect.flip(store.bearerToken(account));
      assert.strictEqual(error.account, "AUD");
      assert.include(error.message, "LINEAR_API_KEY");
      assert.isFalse(error.retryable);
    }).pipe(withEnv({})),
  );

  it.effect("fails when the env var holds only whitespace", () =>
    Effect.gen(function* () {
      const store = yield* CredentialStore;
      const error = yield* Effect.flip(store.bearerToken(account));
      assert.include(error.message, "LINEAR_API_KEY");
    }).pipe(withEnv({ LINEAR_API_KEY: "  " })),
  );

  it.layer(CredentialLogProbe.captureLayer)("logging", (it) => {
    it.effect("logs the credential source it resolved from", () =>
      Effect.gen(function* () {
        const store = yield* CredentialStore;
        const logs = yield* capturingLogs(store.bearerToken(account));
        const log = logs.find((candidate) => logMessageIncludes(candidate, "credential resolved"));
        assert.deepStrictEqual(log?.annotations, { account: "AUD" });
        assert.deepStrictEqual(log?.message, ["credential resolved", { source: "env" }]);
      }).pipe(withEnv({ LINEAR_API_KEY: "test-key" })),
    );
  });
});
