import { connectionIdOf } from "@cogwork/contracts";
import { CredentialStore, CredentialStoreFile } from "@cogwork/engine";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";

import { makeFileStore } from "./credentials";
import { onDisk, providerKey } from "./credentials-fixtures";

const ConnectionCredential = CredentialStore.StoredConnectionCredential.cases;

describe("file-backed Connection credentials", () => {
  it.effect("persists a GitHub CLI source marker without a token", () =>
    onDisk(({ filePath, fs }) =>
      Effect.gen(function* () {
        const file = yield* makeFileStore(filePath);
        const connectionId = connectionIdOf("github", "octocat");
        yield* file.saveConnectionCredential?.(ConnectionCredential.GitHubCli.make({ connectionId }));

        assert.deepStrictEqual(yield* file.loadConnectionCredentials, [
          ConnectionCredential.GitHubCli.make({ connectionId }),
        ]);
        const decoded = yield* Schema.decodeEffect(Schema.fromJsonString(CredentialStoreFile.CredentialFile))(
          yield* fs.readFileString(filePath),
        );
        assert.deepStrictEqual(decoded, {
          version: 3,
          credentials: [],
          providerKeys: [],
          connectionCredentials: [ConnectionCredential.GitHubCli.make({ connectionId })],
        });
      }),
    ),
  );

  it.effect("keeps OAuth and API key secrets for one Connection", () =>
    onDisk(({ filePath }) =>
      Effect.gen(function* () {
        const file = yield* makeFileStore(filePath);
        const connectionId = connectionIdOf("granola", "person@example.com");

        yield* file.saveConnectionCredential?.(ConnectionCredential.Stored.make({ connectionId }));
        yield* file.saveConnectionCredential?.(
          ConnectionCredential.ApiKey.make({ connectionId, key: Redacted.make("grn_secret") }),
        );
        yield* file.save({
          issueTracker: "granola",
          organization: "person@example.com",
          actorUserId: "person@example.com",
          oauthClientId: "granola-client",
          token: {
            accessToken: Redacted.make("revoked-token"),
            refreshToken: Redacted.make("revoked-refresh"),
            expiresAtMillis: 0,
            scopes: ["mcp"],
          },
        });

        const credentials = yield* file.loadConnectionCredentials ?? Effect.succeed([]);
        assert.deepStrictEqual(
          credentials.map((credential) => credential._tag),
          ["Stored", "ApiKey"],
        );
        const store = CredentialStore.make({ stored: file });
        const credential = yield* store.bearerToken({
          connectionId,
          key: connectionId,
          issueTracker: "granola",
          organization: "person@example.com",
          tokenEnv: "GRANOLA_API_KEY",
          clientCredentials: null,
          oauthClientId: null,
        });
        assert.strictEqual(credential.source, "stored-key");
        assert.strictEqual(Redacted.value(credential.token), "grn_secret");
      }),
    ),
  );

  it.effect("serializes writes across credential kinds", () =>
    onDisk(({ filePath }) =>
      Effect.gen(function* () {
        const file = yield* makeFileStore(filePath);
        const connectionId = connectionIdOf("slack", "T-STUB");
        yield* Effect.all(
          [
            file.save({
              issueTracker: "slack",
              organization: "T-STUB",
              actorUserId: "U-STUB",
              token: {
                accessToken: Redacted.make("slack-access"),
                refreshToken: Redacted.make("slack-refresh"),
                expiresAtMillis: Number.MAX_SAFE_INTEGER,
                scopes: ["channels:history"],
              },
            }),
            file.saveProviderKey?.(providerKey("anthropic", "provider-key")) ?? Effect.void,
            file.saveConnectionCredential?.(ConnectionCredential.Stored.make({ connectionId })) ??
              Effect.void,
          ],
          { concurrency: "unbounded" },
        );

        assert.strictEqual((yield* file.load).length, 1);
        assert.strictEqual((yield* file.loadProviderKeys ?? Effect.succeed([])).length, 1);
        assert.strictEqual((yield* file.loadConnectionCredentials ?? Effect.succeed([])).length, 1);
      }),
    ),
  );

  it.effect("removes a Connection source and browser grant in one write", () =>
    onDisk(({ filePath }) =>
      Effect.gen(function* () {
        const file = yield* makeFileStore(filePath);
        const connectionId = connectionIdOf("slack", "T-STUB");
        yield* file.save({
          issueTracker: "slack",
          organization: "T-STUB",
          actorUserId: "U-STUB",
          token: {
            accessToken: Redacted.make("slack-access"),
            refreshToken: Redacted.make("slack-refresh"),
            expiresAtMillis: Number.MAX_SAFE_INTEGER,
            scopes: ["channels:history"],
          },
        });
        yield* file.saveConnectionCredential?.(ConnectionCredential.Stored.make({ connectionId }));

        yield* CredentialStore.make({ stored: file }).removeConnection(connectionId);

        assert.deepStrictEqual(yield* file.load, []);
        assert.deepStrictEqual(yield* file.loadConnectionCredentials, []);
      }),
    ),
  );

  it.effect("browser login replaces a Connection's previous source", () =>
    onDisk(({ filePath }) =>
      Effect.gen(function* () {
        const file = yield* makeFileStore(filePath);
        const save = file.saveConnectionCredential;
        if (!save) return assert.fail("Expected Connection credential persistence");
        const linearId = connectionIdOf("linear", "acme");
        const granolaId = connectionIdOf("granola", "person@example.com");

        yield* Effect.forEach(
          [linearId, granolaId],
          (connectionId) =>
            save(ConnectionCredential.ApiKey.make({ connectionId, key: Redacted.make("old-key") })).pipe(
              Effect.andThen(save(ConnectionCredential.Stored.make({ connectionId }))),
            ),
          { concurrency: 1 },
        );

        assert.deepStrictEqual(yield* file.loadConnectionCredentials, [
          ConnectionCredential.Stored.make({ connectionId: linearId }),
          ConnectionCredential.Stored.make({ connectionId: granolaId }),
        ]);
      }),
    ),
  );
});
