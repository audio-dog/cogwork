import { Connection, connectionIdOf, ConnectionSource, defaultControlStore } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";

import { ConnectionStore, layer } from "./connection";
import {
  ConfiguredCredentials,
  EstablishedConnections,
  controlStoreService,
  controlStoreLayer,
  unusedCredentialStore,
  rejectingVerifier,
} from "./connection-fixtures";
import { ConnectionVerifier } from "./connection-verify";
import { ControlStore, type ControlStoreService } from "./control-store";
import { CredentialStore, type CredentialStoreService } from "./credential-store";

describe("Connection verification", () => {
  // The bug this covers: `GITHUB_TOKEN=Hello` resolves to a non-empty string, so the old establish
  // path stamped the Connection "established" and the card went green. Nothing asked GitHub.
  it.effect("refuses a credential the system rejects, and writes nothing", () =>
    Effect.gen(function* () {
      const connections = yield* ConnectionStore;
      const outcome = yield* Effect.flip(
        connections.establish({
          system: "github",
          source: ConnectionSource.cases.ApiKey.make({ key: Redacted.make("Hello") }),
        }),
      );

      assert.strictEqual(outcome._tag, "ConnectionNotReady");
      assert.include(outcome.message, "401");
      // Neither store was touched: a re-connect that fails verification must leave the credential
      // it was replacing exactly as it was.
      assert.deepStrictEqual(yield* Ref.get(yield* ConfiguredCredentials), []);
      assert.deepStrictEqual(yield* Ref.get(yield* EstablishedConnections), []);
    }).pipe(
      Effect.provide(
        layer.pipe(
          Layer.provide(rejectingVerifier),
          Layer.provideMerge(
            Layer.effect(
              CredentialStore,
              Effect.gen(function* () {
                const configured = yield* ConfiguredCredentials;
                return {
                  ...unusedCredentialStore,
                  resolveSource: () =>
                    Effect.succeed({
                      source: "stored-key" as const,
                      token: Redacted.make("Hello"),
                      identity: null,
                    }),
                  configureConnection: (connectionId) =>
                    Ref.update(configured, (current) => [...current, connectionId]),
                } satisfies CredentialStoreService;
              }),
            ).pipe(Layer.provideMerge(ConfiguredCredentials.layer)),
          ),
          Layer.provideMerge(
            Layer.effect(
              ControlStore,
              Effect.gen(function* () {
                const established = yield* EstablishedConnections;
                return {
                  ...controlStoreService,
                  establishConnection: (connection) =>
                    Ref.update(established, (current) => [...current, connection.id]).pipe(
                      Effect.map(() => defaultControlStore),
                    ),
                } satisfies ControlStoreService;
              }),
            ).pipe(Layer.provideMerge(EstablishedConnections.layer)),
          ),
        ),
      ),
    ),
  );

  it.effect("uses the verified GitHub login as the Connection account", () =>
    Effect.gen(function* () {
      const connections = yield* ConnectionStore;
      const connection = yield* connections.establish({
        system: "github",
        source: ConnectionSource.cases.GitHubCli.make({}),
      });

      assert.strictEqual(connection.id, connectionIdOf("github", "octocat"));
      assert.strictEqual(connection.account, "octocat");
      assert.deepStrictEqual(yield* Ref.get(yield* ConfiguredCredentials), [connection.id]);
      assert.deepStrictEqual(yield* Ref.get(yield* EstablishedConnections), [connection.id]);
    }).pipe(
      Effect.provide(
        layer.pipe(
          Layer.provide(Layer.succeed(ConnectionVerifier, { verify: () => Effect.succeed("octocat") })),
          Layer.provideMerge(
            Layer.effect(
              CredentialStore,
              Effect.map(ConfiguredCredentials, (configured) => ({
                ...unusedCredentialStore,
                resolveSource: () =>
                  Effect.succeed({
                    source: "github-cli" as const,
                    token: Redacted.make("secret"),
                    identity: null,
                  }),
                configureConnection: (connectionId) =>
                  Ref.update(configured, (current) => [...current, connectionId]),
              })),
            ).pipe(Layer.provideMerge(ConfiguredCredentials.layer)),
          ),
          Layer.provideMerge(
            Layer.effect(
              ControlStore,
              Effect.map(EstablishedConnections, (established) => ({
                ...controlStoreService,
                establishConnection: (connection: Connection) =>
                  Ref.update(established, (current) => [...current, connection.id]).pipe(
                    Effect.map(() => defaultControlStore),
                  ),
              })),
            ).pipe(Layer.provideMerge(EstablishedConnections.layer)),
          ),
        ),
      ),
    ),
  );

  it.effect("retains the stored GitHub account casing on re-connect", () =>
    Effect.gen(function* () {
      const connections = yield* ConnectionStore;
      const connection = yield* connections.establish(
        { system: "github", source: ConnectionSource.cases.GitHubCli.make({}) },
        "OctoCat",
      );

      assert.strictEqual(connection.id, connectionIdOf("github", "OctoCat"));
      assert.strictEqual(connection.account, "OctoCat");
    }).pipe(
      Effect.provide(
        layer.pipe(
          Layer.provide(Layer.succeed(ConnectionVerifier, { verify: () => Effect.succeed("octocat") })),
          Layer.provide(controlStoreLayer),
          Layer.provide(
            Layer.succeed(CredentialStore, {
              ...unusedCredentialStore,
              resolveSource: () =>
                Effect.succeed({
                  source: "github-cli" as const,
                  token: Redacted.make("secret"),
                  identity: null,
                }),
              configureConnection: () => Effect.void,
            }),
          ),
        ),
      ),
    ),
  );

  it.effect("refuses a different discovered account before replacing a re-connect source", () =>
    Effect.gen(function* () {
      const connections = yield* ConnectionStore;
      const failure = yield* Effect.flip(
        connections.establish(
          { system: "github", source: ConnectionSource.cases.GitHubCli.make({}) },
          "fixed-account",
        ),
      );

      assert.include(failure.message, 'Connection is established for "fixed-account"');
      assert.deepStrictEqual(yield* Ref.get(yield* ConfiguredCredentials), []);
    }).pipe(
      Effect.provide(
        layer.pipe(
          Layer.provide(Layer.succeed(ConnectionVerifier, { verify: () => Effect.succeed("other-account") })),
          Layer.provide(controlStoreLayer),
          Layer.provideMerge(
            Layer.effect(
              CredentialStore,
              Effect.map(ConfiguredCredentials, (configured) => ({
                ...unusedCredentialStore,
                resolveSource: () =>
                  Effect.succeed({
                    source: "github-cli" as const,
                    token: Redacted.make("secret"),
                    identity: null,
                  }),
                configureConnection: (connectionId) =>
                  Ref.update(configured, (current) => [...current, connectionId]),
              })),
            ).pipe(Layer.provideMerge(ConfiguredCredentials.layer)),
          ),
        ),
      ),
    ),
  );
});
