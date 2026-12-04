import { assert, describe, it } from "@effect/vitest";
import * as Clock from "effect/Clock";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";

import { CredentialStore, make, type StoredCredential } from "./credential-store";
import {
  account,
  connectionId,
  expiredWithRefresh,
  far,
  oauthAccount,
  rotatedToken,
  stored,
  storedToken,
} from "./credential-store-fixtures";

const withStored = (
  credentials: ReadonlyArray<StoredCredential>,
  env: Record<string, string> = { LINEAR_API_KEY: "env-key" },
) =>
  Effect.provide(
    Layer.mergeAll(
      Layer.succeed(
        CredentialStore,
        make({ stored: { load: Effect.succeed([...credentials]), save: () => Effect.void } }),
      ),
      ConfigProvider.layer(ConfigProvider.fromEnv({ env })),
    ),
  );

const signalThenHold = (started: Deferred.Deferred<void>) =>
  Effect.flatMap(Deferred.make<void>(), (held) =>
    Effect.andThen(Deferred.succeed(started, undefined), Deferred.await(held)),
  );

describe("CredentialStore (stored)", () => {
  it.effect("restores the previous browser grant when re-connect fails", () =>
    Effect.gen(function* () {
      const previous = stored("acme", storedToken(far, "previous-token"));
      const replacement = stored("acme", storedToken(far, "replacement-token"));
      const credentials = yield* Ref.make<ReadonlyArray<StoredCredential>>([previous]);
      const store = make({
        stored: {
          load: Ref.get(credentials),
          save: (credential) => Ref.set(credentials, [credential]),
          removeCredential: () => Ref.set(credentials, []),
        },
      });
      const withStoredCredential = store.withStoredCredential;
      if (!withStoredCredential) return assert.fail("Expected staged credential support");

      yield* Effect.flip(withStoredCredential(replacement, Effect.fail("re-connect failed")));

      const [restored] = yield* Ref.get(credentials);
      assert.strictEqual(restored && Redacted.value(restored.token.accessToken), "previous-token");
    }),
  );

  it.effect("restores the previous browser grant when re-connect is interrupted", () =>
    Effect.gen(function* () {
      const previous = stored("acme", storedToken(far, "previous-token"));
      const replacement = stored("acme", storedToken(far, "replacement-token"));
      const credentials = yield* Ref.make<ReadonlyArray<StoredCredential>>([previous]);
      const started = yield* Deferred.make<void>();
      const store = make({
        stored: {
          load: Ref.get(credentials),
          save: (credential) => Ref.set(credentials, [credential]),
          removeCredential: () => Ref.set(credentials, []),
        },
      });
      const withStoredCredential = store.withStoredCredential;
      if (!withStoredCredential) return assert.fail("Expected staged credential support");
      const reconnecting = yield* withStoredCredential(replacement, signalThenHold(started)).pipe(
        Effect.forkChild({ startImmediately: true }),
      );

      yield* Deferred.await(started);
      yield* Fiber.interrupt(reconnecting);

      const [restored] = yield* Ref.get(credentials);
      assert.strictEqual(restored && Redacted.value(restored.token.accessToken), "previous-token");
    }),
  );

  it.effect("keeps a replacement browser grant ahead of an in-flight refresh", () =>
    Effect.gen(function* () {
      const previous = stored("acme", expiredWithRefresh());
      const replacement = stored("acme", storedToken(far, "replacement-token"));
      const credentials = yield* Ref.make<ReadonlyArray<StoredCredential>>([previous]);
      const refreshStarted = yield* Deferred.make<void>();
      const releaseRefresh = yield* Deferred.make<void>();
      const store = make({
        stored: {
          load: Ref.get(credentials),
          save: (credential) => Ref.set(credentials, [credential]),
          removeCredential: () => Ref.set(credentials, []),
        },
        refresh: () =>
          Deferred.succeed(refreshStarted, undefined).pipe(
            Effect.andThen(Deferred.await(releaseRefresh)),
            Effect.map(() => rotatedToken()),
          ),
      });
      const refreshing = yield* store
        .bearerToken(oauthAccount)
        .pipe(Effect.forkChild({ startImmediately: true }));
      yield* Deferred.await(refreshStarted);
      const withStoredCredential = store.withStoredCredential;
      if (!withStoredCredential) return assert.fail("Expected staged credential support");
      const replacing = yield* withStoredCredential(replacement, Effect.void).pipe(
        Effect.forkChild({ startImmediately: true }),
      );
      yield* Deferred.succeed(releaseRefresh, undefined);
      yield* Fiber.join(refreshing);
      yield* Fiber.join(replacing);

      const [saved] = yield* Ref.get(credentials);
      assert.strictEqual(saved && Redacted.value(saved.token.accessToken), "replacement-token");
    }),
  );

  it.effect("keeps a removed Connection clear after an in-flight refresh", () =>
    Effect.gen(function* () {
      const credentials = yield* Ref.make<ReadonlyArray<StoredCredential>>([
        stored("acme", expiredWithRefresh()),
      ]);
      const refreshStarted = yield* Deferred.make<void>();
      const releaseRefresh = yield* Deferred.make<void>();
      const store = make({
        stored: {
          load: Ref.get(credentials),
          save: (credential) => Ref.set(credentials, [credential]),
          removeConnection: () => Ref.set(credentials, []),
        },
        refresh: () =>
          Deferred.succeed(refreshStarted, undefined).pipe(
            Effect.andThen(Deferred.await(releaseRefresh)),
            Effect.map(() => rotatedToken()),
          ),
      });
      const refreshing = yield* store
        .bearerToken(oauthAccount)
        .pipe(Effect.forkChild({ startImmediately: true }));
      yield* Deferred.await(refreshStarted);
      const removing = yield* store
        .removeConnection(connectionId("linear/acme"))
        .pipe(Effect.forkChild({ startImmediately: true }));
      yield* Deferred.succeed(releaseRefresh, undefined);
      yield* Fiber.join(refreshing);
      yield* Fiber.join(removing);

      assert.deepStrictEqual(yield* Ref.get(credentials), []);
    }),
  );

  it.effect("prefers a live stored token over the account's env var", () =>
    Effect.gen(function* () {
      const store = yield* CredentialStore;
      const credential = yield* store.bearerToken(account);
      assert.strictEqual(credential.source, "stored-oauth");
      assert.strictEqual(Redacted.value(credential.token), "oauth-token");
    }).pipe(withStored([stored("acme", storedToken(far))])),
  );

  it.effect("reports the identity discovered alongside the stored token", () =>
    Effect.gen(function* () {
      const store = yield* CredentialStore;
      const credential = yield* store.bearerToken(account);
      assert.deepStrictEqual(credential.identity, { organization: "acme", actorUserId: "bot-acme" });
    }).pipe(withStored([stored("acme", storedToken(far))])),
  );

  it.effect("falls back to the env var once the stored token has expired", () =>
    Effect.gen(function* () {
      const store = yield* CredentialStore;
      const credential = yield* store.bearerToken(account);
      assert.strictEqual(credential.source, "env");
      assert.strictEqual(Redacted.value(credential.token), "env-key");
    }).pipe(withStored([stored("acme", storedToken(0))])),
  );

  const expiringIn = (millis: number) =>
    Effect.gen(function* () {
      const now = yield* Clock.currentTimeMillis;
      const store = make({
        stored: {
          load: Effect.succeed([stored("acme", storedToken(now + millis))]),
          save: () => Effect.void,
        },
      });
      return yield* store.bearerToken(account);
    }).pipe(
      Effect.provide(ConfigProvider.layer(ConfigProvider.fromEnv({ env: { LINEAR_API_KEY: "env-key" } }))),
    );

  it.effect("treats a token expiring inside the safety margin as expired", () =>
    Effect.map(expiringIn(30_000), (credential) => assert.strictEqual(credential.source, "env")),
  );

  it.effect("still uses a token that outlives the safety margin", () =>
    Effect.map(expiringIn(90_000), (credential) => assert.strictEqual(credential.source, "stored-oauth")),
  );

  it.effect("uses the stored token whose organization the account names", () =>
    Effect.gen(function* () {
      const store = yield* CredentialStore;
      const credential = yield* store.bearerToken({ ...account, organization: "beta" });
      assert.strictEqual(Redacted.value(credential.token), "beta-token");
    }).pipe(
      withStored([
        stored("acme", storedToken(far, "acme-token")),
        stored("beta", storedToken(far, "beta-token")),
      ]),
    ),
  );

  it.effect("never hands one work source's token to another", () =>
    Effect.gen(function* () {
      const store = yield* CredentialStore;
      const credential = yield* store.bearerToken({ ...account, issueTracker: "github" });
      assert.strictEqual(credential.source, "env");
    }).pipe(withStored([stored("acme", storedToken(far))])),
  );

  it.effect("refuses to guess when several stored tokens could match", () =>
    Effect.gen(function* () {
      const store = yield* CredentialStore;
      const credential = yield* store.bearerToken(account);
      assert.strictEqual(credential.source, "env");
    }).pipe(withStored([stored("acme", storedToken(far)), stored("beta", storedToken(far))])),
  );

  it.effect("fails when neither a stored token nor the env var is usable", () =>
    Effect.gen(function* () {
      const store = yield* CredentialStore;
      const error = yield* Effect.flip(store.bearerToken(account));
      assert.include(error.message, "LINEAR_API_KEY");
    }).pipe(withStored([stored("acme", storedToken(0))], {})),
  );
});
