import {
  Connection,
  connectionIdOf,
  ConnectionReadiness,
  ConnectionSource,
  defaultControlStore,
  IssueTrackerError,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";
import * as Result from "effect/Result";

import { ConnectionStore, layer } from "./connection";
import {
  github,
  ConfiguredCredentials,
  EstablishedConnections,
  controlStoreService,
  unusedCredentialStore,
  rejectingVerifier,
} from "./connection-fixtures";
import { acceptingLayer as acceptingVerifierLayer, ConnectionVerifier } from "./connection-verify";
import { ControlStore } from "./control-store";
import { CredentialError, CredentialStore } from "./credential-store";

const unavailableVerifier = Layer.succeed(ConnectionVerifier, {
  verify: () => Effect.fail(new IssueTrackerError({ reason: "unavailable", message: "Granola unavailable" })),
});

describe("Connection verification", () => {
  it.effect("reports a failed Slack refresh as not ready", () => {
    const slack = Connection.make({
      id: connectionIdOf("slack", "T-STUB"),
      system: "slack",
      account: "T-STUB",
      status: "established",
    });
    return Effect.gen(function* () {
      const connections = yield* ConnectionStore;
      const readiness = yield* connections.readiness(slack.id);

      assert.deepStrictEqual(
        readiness,
        ConnectionReadiness.cases.NotReady.make({
          reason: "Slack token refresh failed: refresh token expired",
        }),
      );
      assert.strictEqual((yield* connections.find(slack.id))?.id, slack.id);
    }).pipe(
      Effect.provide(
        layer.pipe(
          Layer.provide(acceptingVerifierLayer),
          Layer.provide(
            Layer.succeed(CredentialStore, {
              ...unusedCredentialStore,
              bearerToken: () =>
                Effect.fail(
                  new CredentialError({
                    account: slack.id,
                    message: "Slack token refresh failed: refresh token expired",
                    retryable: false,
                  }),
                ),
            }),
          ),
          Layer.provide(
            Layer.succeed(ControlStore, {
              ...controlStoreService,
              picture: Effect.succeed({ ...defaultControlStore, connections: [slack] }),
            }),
          ),
        ),
      ),
    );
  });

  it.effect("keeps GitHub ready when its remote verifier is unavailable", () =>
    Effect.gen(function* () {
      const connections = yield* ConnectionStore;
      const readiness = yield* connections.readiness(github.id);

      assert.strictEqual(readiness._tag, "Ready");
    }).pipe(
      Effect.provide(
        layer.pipe(
          Layer.provide(rejectingVerifier),
          Layer.provide(
            Layer.succeed(CredentialStore, {
              ...unusedCredentialStore,
              bearerToken: () =>
                Effect.succeed({
                  source: "stored-key" as const,
                  token: Redacted.make("valid"),
                  identity: null,
                }),
            }),
          ),
          Layer.provide(
            Layer.succeed(ControlStore, {
              ...controlStoreService,
              picture: Effect.succeed({ ...defaultControlStore, connections: [github] }),
            }),
          ),
        ),
      ),
    ),
  );

  it.effect("keeps Granola ready when its remote verifier is unavailable", () => {
    const granola = Connection.make({
      id: connectionIdOf("granola", "person@example.com"),
      system: "granola",
      account: "person@example.com",
      status: "established",
    });
    return Effect.gen(function* () {
      const connections = yield* ConnectionStore;
      const readiness = yield* connections.readiness(granola.id);

      assert.strictEqual(readiness._tag, "Ready");
    }).pipe(
      Effect.provide(
        layer.pipe(
          Layer.provide(unavailableVerifier),
          Layer.provide(
            Layer.succeed(CredentialStore, {
              ...unusedCredentialStore,
              bearerToken: () =>
                Effect.succeed({
                  source: "stored-oauth" as const,
                  token: Redacted.make("valid"),
                  identity: { organization: granola.account, actorUserId: granola.account },
                }),
            }),
          ),
          Layer.provide(
            Layer.succeed(ControlStore, {
              ...controlStoreService,
              picture: Effect.succeed({ ...defaultControlStore, connections: [granola] }),
            }),
          ),
        ),
      ),
    );
  });

  it.effect("establishes Granola while its verifier is unavailable", () =>
    Effect.gen(function* () {
      const connections = yield* ConnectionStore;
      const result = yield* Effect.result(
        connections.establish({
          system: "granola",
          account: "person@example.com",
          source: ConnectionSource.cases.Stored.make({}),
        }),
      );

      assert.isTrue(Result.isSuccess(result));
      if (Result.isFailure(result)) return;
      const connection = result.success;
      assert.strictEqual(connection.id, connectionIdOf("granola", "person@example.com"));
      assert.deepStrictEqual(yield* Ref.get(yield* ConfiguredCredentials), [connection.id]);
      assert.deepStrictEqual(yield* Ref.get(yield* EstablishedConnections), [connection.id]);
    }).pipe(
      Effect.provide(
        layer.pipe(
          Layer.provide(unavailableVerifier),
          Layer.provideMerge(
            Layer.effect(
              CredentialStore,
              Effect.map(ConfiguredCredentials, (configured) => ({
                ...unusedCredentialStore,
                resolveSource: () =>
                  Effect.succeed({
                    source: "stored-oauth" as const,
                    token: Redacted.make("valid"),
                    identity: { organization: "person@example.com", actorUserId: "person@example.com" },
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

  it.effect("keeps a revoked Granola grant as a not-ready Connection", () => {
    const granola = Connection.make({
      id: connectionIdOf("granola", "person@example.com"),
      system: "granola",
      account: "person@example.com",
      status: "established",
    });
    return Effect.gen(function* () {
      const connections = yield* ConnectionStore;
      const readiness = yield* connections.readiness(granola.id);

      assert.strictEqual(readiness._tag, "NotReady");
      if (Predicate.isTagged(readiness, "NotReady")) assert.include(readiness.reason, "401");
      assert.strictEqual((yield* connections.find(granola.id))?.id, granola.id);
    }).pipe(
      Effect.provide(
        layer.pipe(
          Layer.provide(rejectingVerifier),
          Layer.provide(
            Layer.succeed(CredentialStore, {
              ...unusedCredentialStore,
              bearerToken: () =>
                Effect.succeed({
                  source: "stored-oauth" as const,
                  token: Redacted.make("revoked"),
                  identity: { organization: granola.account, actorUserId: granola.account },
                }),
            }),
          ),
          Layer.provide(
            Layer.succeed(ControlStore, {
              ...controlStoreService,
              picture: Effect.succeed({ ...defaultControlStore, connections: [granola] }),
            }),
          ),
        ),
      ),
    );
  });
});
