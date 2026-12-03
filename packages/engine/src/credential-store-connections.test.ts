import { ConnectionSource } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";

import { make, type StoredCredential, StoredConnectionCredential } from "./credential-store";
import {
  account,
  capturingLogs,
  connectionId,
  CredentialLogProbe,
  far,
  logMessageIncludes,
  stored,
  storedToken,
} from "./credential-store-fixtures";

describe("CredentialStore (Connections)", () => {
  it.effect("stores only the GitHub CLI marker, forgets its cache, and acquires the fixed account", () =>
    Effect.gen(function* () {
      const entries = yield* Ref.make<ReadonlyArray<import("./credential-store").StoredConnectionCredential>>(
        [],
      );
      const accounts = yield* Ref.make<ReadonlyArray<string>>([]);
      const forgotten = yield* Ref.make<ReadonlyArray<string>>([]);
      const store = make({
        stored: {
          load: Effect.succeed([]),
          save: () => Effect.void,
          loadConnectionCredentials: Ref.get(entries),
          saveConnectionCredential: (entry) => Ref.update(entries, (current) => [...current, entry]),
        },
        githubCli: {
          discover: Effect.succeed(Redacted.make("connect-token")),
          acquire: (selected) =>
            Ref.update(accounts, (current) => [...current, selected]).pipe(
              Effect.map(() => Redacted.make("run-token")),
            ),
          forget: (selected) => Ref.update(forgotten, (current) => [...current, selected]),
        },
      });
      const id = connectionId("github/octocat");
      yield* store.configureConnection(id, ConnectionSource.cases.GitHubCli.make({}));
      const credential = yield* store.bearerToken({
        ...account,
        key: id,
        issueTracker: "github",
        organization: "octocat",
        connectionId: id,
      });

      assert.deepStrictEqual(yield* Ref.get(entries), [
        StoredConnectionCredential.cases.GitHubCli.make({ connectionId: id }),
      ]);
      assert.deepStrictEqual(yield* Ref.get(accounts), ["octocat"]);
      assert.deepStrictEqual(yield* Ref.get(forgotten), ["octocat"]);
      assert.strictEqual(credential.source, "github-cli");
      assert.strictEqual(Redacted.value(credential.token), "run-token");
    }),
  );

  it.effect("refuses the GitHub CLI source for Linear", () =>
    Effect.gen(function* () {
      const store = make({
        stored: { load: Effect.succeed([]), save: () => Effect.void },
        githubCli: {
          discover: Effect.succeed(Redacted.make("secret")),
          acquire: () => Effect.succeed(Redacted.make("secret")),
          forget: () => Effect.void,
        },
      });
      const failure = yield* Effect.flip(
        store.resolveSource(account, ConnectionSource.cases.GitHubCli.make({})),
      );

      assert.strictEqual(failure.message, "GitHub CLI credentials are available only for GitHub Connections");
    }),
  );

  it.effect("stores and resolves a Connection API key", () =>
    Effect.gen(function* () {
      const entries = yield* Ref.make<ReadonlyArray<import("./credential-store").StoredConnectionCredential>>(
        [],
      );
      const store = make({
        stored: {
          load: Effect.succeed([]),
          save: () => Effect.void,
          loadConnectionCredentials: Ref.get(entries),
          saveConnectionCredential: (entry) =>
            Ref.update(entries, (current) => [
              ...current.filter((candidate) => candidate.connectionId !== entry.connectionId),
              entry,
            ]),
        },
      });
      yield* store.configureConnection(
        connectionId("linear/acme"),
        ConnectionSource.cases.ApiKey.make({ key: Redacted.make("stored-key") }),
      );
      const credential = yield* store.bearerToken({
        ...account,
        connectionId: connectionId("linear/acme"),
      });

      assert.strictEqual(credential.source, "stored-key");
      assert.strictEqual(Redacted.value(credential.token), "stored-key");
    }),
  );

  it.effect("prefers a Granola API key when the Connection also has a browser grant", () =>
    Effect.gen(function* () {
      const id = connectionId("granola/person@example.com");
      const grant = {
        ...stored("person@example.com", storedToken(far, "oauth-token")),
        issueTracker: "granola",
      };
      const store = make({
        stored: {
          load: Effect.succeed([grant]),
          save: () => Effect.void,
          loadConnectionCredentials: Effect.succeed([
            StoredConnectionCredential.cases.Stored.make({ connectionId: id }),
            StoredConnectionCredential.cases.ApiKey.make({ connectionId: id, key: Redacted.make("grn_key") }),
          ]),
        },
      });
      const credential = yield* store.bearerToken({
        ...account,
        key: id,
        issueTracker: "granola",
        organization: "person@example.com",
        connectionId: id,
      });

      assert.strictEqual(credential.source, "stored-key");
      assert.strictEqual(Redacted.value(credential.token), "grn_key");
    }),
  );

  it.effect("resolves the env var selected for a Connection", () =>
    Effect.gen(function* () {
      const store = make({
        stored: {
          load: Effect.succeed([]),
          save: () => Effect.void,
          loadConnectionCredentials: Effect.succeed([
            StoredConnectionCredential.cases.Env.make({
              connectionId: connectionId("github/default"),
              name: "GH_WORK_TOKEN",
            }),
          ]),
        },
      });
      const credential = yield* store.bearerToken({
        ...account,
        key: "github/default",
        issueTracker: "github",
        connectionId: connectionId("github/default"),
      });

      assert.strictEqual(credential.source, "env");
      assert.strictEqual(Redacted.value(credential.token), "env-token");
    }).pipe(
      Effect.provide(ConfigProvider.layer(ConfigProvider.fromEnv({ env: { GH_WORK_TOKEN: "env-token" } }))),
    ),
  );

  it.effect("uses only the saved browser grant selected for a Connection", () =>
    Effect.gen(function* () {
      const entries = yield* Ref.make<ReadonlyArray<import("./credential-store").StoredConnectionCredential>>(
        [
          StoredConnectionCredential.cases.ApiKey.make({
            connectionId: connectionId("linear/acme"),
            key: Redacted.make("old-key"),
          }),
        ],
      );
      const store = make({
        stored: {
          load: Effect.succeed([stored("acme", storedToken(far))]),
          save: () => Effect.void,
          loadConnectionCredentials: Ref.get(entries),
          saveConnectionCredential: (entry) =>
            Ref.update(entries, (current) => [
              ...current.filter((candidate) => candidate.connectionId !== entry.connectionId),
              entry,
            ]),
        },
      });
      yield* store.configureConnection(connectionId("linear/acme"), ConnectionSource.cases.Stored.make({}));
      const credential = yield* store.bearerToken({
        ...account,
        key: "linear/acme",
        organization: "acme",
        connectionId: connectionId("linear/acme"),
      });

      assert.strictEqual(credential.source, "stored-oauth");
      assert.strictEqual(Redacted.value(credential.token), "oauth-token");
      assert.strictEqual((yield* Ref.get(entries))[0]?._tag, "Stored");
    }),
  );

  it.effect("keeps the previous source when replacement browser validation fails", () =>
    Effect.gen(function* () {
      const entries = yield* Ref.make<ReadonlyArray<import("./credential-store").StoredConnectionCredential>>(
        [
          StoredConnectionCredential.cases.ApiKey.make({
            connectionId: connectionId("linear/acme"),
            key: Redacted.make("working-key"),
          }),
        ],
      );
      const store = make({
        stored: {
          load: Effect.succeed([]),
          save: () => Effect.void,
          loadConnectionCredentials: Ref.get(entries),
          saveConnectionCredential: (entry) =>
            Ref.update(entries, (current) => [
              ...current.filter((candidate) => candidate.connectionId !== entry.connectionId),
              entry,
            ]),
        },
      });
      const error = yield* Effect.flip(
        store.configureConnection(connectionId("linear/acme"), ConnectionSource.cases.Stored.make({})),
      );
      const credential = yield* store.bearerToken({
        ...account,
        key: "linear/acme",
        organization: "acme",
        connectionId: connectionId("linear/acme"),
      });

      assert.include(error.message, "no saved browser login");
      assert.strictEqual(Redacted.value(credential.token), "working-key");
    }),
  );

  it.effect("does not fall through to the default environment for a missing saved grant", () =>
    Effect.gen(function* () {
      const store = make({
        stored: {
          load: Effect.succeed([]),
          save: () => Effect.void,
          loadConnectionCredentials: Effect.succeed([
            StoredConnectionCredential.cases.Stored.make({ connectionId: connectionId("linear/acme") }),
          ]),
        },
      });
      const error = yield* Effect.flip(
        store.bearerToken({
          ...account,
          key: "linear/acme",
          organization: "acme",
          connectionId: connectionId("linear/acme"),
        }),
      );

      assert.include(error.message, "no saved browser login");
    }).pipe(
      Effect.provide(ConfigProvider.layer(ConfigProvider.fromEnv({ env: { LINEAR_API_KEY: "env-key" } }))),
    ),
  );

  it.effect("removes both the Connection source and its saved browser grant", () =>
    Effect.gen(function* () {
      const entries = yield* Ref.make<ReadonlyArray<import("./credential-store").StoredConnectionCredential>>(
        [StoredConnectionCredential.cases.Stored.make({ connectionId: connectionId("linear/acme") })],
      );
      const grants = yield* Ref.make<ReadonlyArray<StoredCredential>>([stored("acme", storedToken(far))]);
      const store = make({
        stored: {
          load: Ref.get(grants),
          save: () => Effect.void,
          loadConnectionCredentials: Ref.get(entries),
          removeConnectionCredential: (id) =>
            Ref.update(entries, (current) => current.filter((entry) => entry.connectionId !== id)),
          removeCredential: (issueTracker, organization) =>
            Ref.update(grants, (current) =>
              current.filter(
                (entry) => entry.issueTracker !== issueTracker || entry.organization !== organization,
              ),
            ),
        },
      });
      yield* store.removeConnection(connectionId("linear/acme"));

      assert.deepStrictEqual(yield* Ref.get(entries), []);
      assert.deepStrictEqual(yield* Ref.get(grants), []);
    }),
  );

  it.layer(CredentialLogProbe.captureLayer)("logging", (it) => {
    it.effect("annotates logs from direct source resolution", () =>
      Effect.gen(function* () {
        const store = make({
          stored: {
            load: Effect.succeed([stored("acme", storedToken(far)), stored("beta", storedToken(far))]),
            save: () => Effect.void,
          },
        });
        const logs = yield* capturingLogs(
          Effect.flip(store.resolveSource(account, ConnectionSource.cases.Stored.make({}))),
        );
        const log = logs.find((candidate) =>
          logMessageIncludes(candidate, "multiple stored credentials match"),
        );

        assert.deepStrictEqual(log?.annotations, { account: "AUD" });
      }),
    );

    it.effect("annotates logs from Connection validation", () =>
      Effect.gen(function* () {
        const id = connectionId("linear/acme");
        const store = make({
          stored: {
            load: Effect.succeed([stored("acme", storedToken(0))]),
            save: () => Effect.void,
          },
        });
        const logs = yield* capturingLogs(
          Effect.flip(store.configureConnection(id, ConnectionSource.cases.Stored.make({}))),
        );
        const log = logs.find(
          (candidate) =>
            candidate.annotations.account === id &&
            logMessageIncludes(candidate, "stored credential expired and cannot be refreshed"),
        );

        assert.deepStrictEqual(log?.annotations, { account: "linear/acme" });
      }),
    );
  });
});
