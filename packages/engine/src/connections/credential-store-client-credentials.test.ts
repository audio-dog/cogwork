import { assert, describe, it } from "@effect/vitest";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";

import {
  type ClientCredentialsGrant,
  CredentialError,
  CredentialStore,
  make,
  type StoredCredential,
} from "./credential-store";
import { account, far, stored, storedToken } from "./credential-store-fixtures";

const requesting = {
  ...account,
  clientCredentials: { clientId: "client-1", secretEnv: "LINEAR_CLIENT_SECRET" },
};

interface GrantCalls {
  readonly minted: Ref.Ref<ReadonlyArray<string>>;
  readonly forgotten: Ref.Ref<ReadonlyArray<string>>;
}

class ClientCredentialsGrantCalls extends Context.Service<ClientCredentialsGrantCalls, GrantCalls>()(
  "@cogwork/engine/connections/credential-store-client-credentials.test/ClientCredentialsGrantCalls",
) {
  static readonly layer = Layer.effect(
    ClientCredentialsGrantCalls,
    Effect.all(
      {
        minted: Ref.make<ReadonlyArray<string>>([]),
        forgotten: Ref.make<ReadonlyArray<string>>([]),
      },
      { concurrency: 1 },
    ),
  );
}

const recordingGrant = (secret: string | null, calls: GrantCalls): ClientCredentialsGrant => ({
  token: (account) => {
    if (!account.clientCredentials) return Effect.succeed(null);
    if (secret === null) {
      return Effect.fail(
        new CredentialError({
          account: account.key,
          message: `client credentials for ${account.key} need ${account.clientCredentials.secretEnv}, which is unset or empty`,
          retryable: false,
        }),
      );
    }
    return Ref.update(calls.minted, (accounts) => [...accounts, account.key]).pipe(
      Effect.map(() => Redacted.make(secret)),
    );
  },
  forget: (account) => Ref.update(calls.forgotten, (accounts) => [...accounts, account.key]),
});

const withGrant = (
  secret: string | null,
  credentials: ReadonlyArray<StoredCredential> = [],
  env: Record<string, string> = { LINEAR_API_KEY: "env-key" },
) =>
  Effect.provide(
    Layer.mergeAll(
      Layer.effect(
        CredentialStore,
        Effect.map(ClientCredentialsGrantCalls, (calls) =>
          make({
            stored: { load: Effect.succeed([...credentials]), save: () => Effect.void },
            clientCredentials: recordingGrant(secret, calls),
          }),
        ),
      ).pipe(Layer.provideMerge(ClientCredentialsGrantCalls.layer)),
      ConfigProvider.layer(ConfigProvider.fromEnv({ env })),
    ),
  );

describe("CredentialStore (client credentials)", () => {
  it.effect("mints a client-credentials token when no stored token is present", () =>
    Effect.gen(function* () {
      const store = yield* CredentialStore;
      const credential = yield* store.bearerToken(requesting);
      assert.strictEqual(credential.source, "client-credentials");
      assert.strictEqual(Redacted.value(credential.token), "app-token");
    }).pipe(withGrant("app-token")),
  );

  it.effect("keeps using the env key for an account that never asked for client credentials", () =>
    Effect.gen(function* () {
      const store = yield* CredentialStore;
      const credential = yield* store.bearerToken(account);
      assert.strictEqual(credential.source, "env");
      assert.strictEqual(Redacted.value(credential.token), "env-key");
    }).pipe(withGrant("app-token")),
  );

  it.effect("lets a live stored token win over client credentials", () =>
    Effect.gen(function* () {
      const calls = yield* ClientCredentialsGrantCalls;
      const store = yield* CredentialStore;
      const credential = yield* store.bearerToken(requesting);
      assert.strictEqual(credential.source, "stored-oauth");
      assert.deepStrictEqual(yield* Ref.get(calls.minted), []);
    }).pipe(withGrant("app-token", [stored("acme", storedToken(far))])),
  );

  it.effect("surfaces the missing-secret error instead of quietly using the env key", () =>
    Effect.gen(function* () {
      const store = yield* CredentialStore;
      const error = yield* Effect.flip(store.bearerToken(requesting));
      assert.include(error.message, "LINEAR_CLIENT_SECRET");
    }).pipe(withGrant(null)),
  );

  it.effect("asks the grant to forget a rejected token", () =>
    Effect.gen(function* () {
      const calls = yield* ClientCredentialsGrantCalls;
      const store = yield* CredentialStore;
      yield* store.invalidate(requesting);
      assert.deepStrictEqual(yield* Ref.get(calls.forgotten), ["AUD"]);
    }).pipe(withGrant("app-token")),
  );
});
