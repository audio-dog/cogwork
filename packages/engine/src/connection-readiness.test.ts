import {
  Connection,
  type ConnectionId,
  connectionIdOf,
  ConnectionReadiness,
  ConnectionSource,
  defaultControlStore,
  IssueTrackerError,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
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
import {
  CredentialError,
  CredentialStore,
  type CredentialStoreService,
} from "./connections/credential-store";
import { ControlStore, type ControlStoreService } from "./control-store";

const unavailableVerifier = Layer.succeed(ConnectionVerifier, {
  verify: () => Effect.fail(new IssueTrackerError({ reason: "unavailable", message: "Granola unavailable" })),
});

const slack = Connection.make({
  id: connectionIdOf("slack", "T-STUB"),
  system: "slack",
  account: "T-STUB",
  status: "established",
});

const granola = Connection.make({
  id: connectionIdOf("granola", "person@example.com"),
  system: "granola",
  account: "person@example.com",
  status: "established",
});

const readinessLayer = (
  verifier: Layer.Layer<ConnectionVerifier>,
  connection: Connection,
  bearerToken: CredentialStoreService["bearerToken"],
) =>
  layer.pipe(
    Layer.provide(verifier),
    Layer.provide(Layer.succeed(CredentialStore, { ...unusedCredentialStore, bearerToken })),
    Layer.provide(
      Layer.succeed(ControlStore, {
        ...controlStoreService,
        picture: Effect.succeed({ ...defaultControlStore, connections: [connection] }),
      }),
    ),
  );

const recordingCredentialStore: Layer.Layer<CredentialStore | ConfiguredCredentials> = Layer.effect(
  CredentialStore,
  Effect.map(ConfiguredCredentials, (configured): CredentialStoreService => ({
    ...unusedCredentialStore,
    resolveSource: () =>
      Effect.succeed({
        source: "stored-oauth" as const,
        token: Redacted.make("valid"),
        identity: { organization: "person@example.com", actorUserId: "person@example.com" },
      }),
    configureConnection: (connectionId: ConnectionId) =>
      Ref.update(configured, (current) => [...current, connectionId]),
  })),
).pipe(Layer.provideMerge(ConfiguredCredentials.layer));

const recordingControlStore: Layer.Layer<EstablishedConnections> = Layer.effect(
  ControlStore,
  Effect.map(EstablishedConnections, (established): ControlStoreService => ({
    ...controlStoreService,
    establishConnection: (connection: Connection) =>
      Ref.update(established, (current) => [...current, connection.id]).pipe(
        Effect.map(() => defaultControlStore),
      ),
  })),
).pipe(Layer.provideMerge(EstablishedConnections.layer));

const unavailableEstablishLayer = layer.pipe(
  Layer.provide(unavailableVerifier),
  Layer.provideMerge(recordingCredentialStore),
  Layer.provideMerge(recordingControlStore),
);

describe("Connection verification", () => {
  it.effect("reports a failed Slack refresh as not ready", () =>
    Effect.gen(function* () {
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
        readinessLayer(acceptingVerifierLayer, slack, () =>
          Effect.fail(
            new CredentialError({
              account: slack.id,
              message: "Slack token refresh failed: refresh token expired",
              retryable: false,
            }),
          ),
        ),
      ),
    ),
  );

  it.effect("keeps GitHub ready when its remote verifier is unavailable", () =>
    Effect.gen(function* () {
      const connections = yield* ConnectionStore;
      const readiness = yield* connections.readiness(github.id);

      assert.strictEqual(readiness._tag, "Ready");
    }).pipe(
      Effect.provide(
        readinessLayer(rejectingVerifier, github, () =>
          Effect.succeed({
            source: "stored-key" as const,
            token: Redacted.make("valid"),
            identity: null,
          }),
        ),
      ),
    ),
  );

  it.effect("keeps Granola ready when its remote verifier is unavailable", () =>
    Effect.gen(function* () {
      const connections = yield* ConnectionStore;
      const readiness = yield* connections.readiness(granola.id);

      assert.strictEqual(readiness._tag, "Ready");
    }).pipe(
      Effect.provide(
        readinessLayer(unavailableVerifier, granola, () =>
          Effect.succeed({
            source: "stored-oauth" as const,
            token: Redacted.make("valid"),
            identity: { organization: granola.account, actorUserId: granola.account },
          }),
        ),
      ),
    ),
  );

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
    }).pipe(Effect.provide(unavailableEstablishLayer)),
  );

  it.effect("keeps a revoked Granola grant as a not-ready Connection", () =>
    Effect.gen(function* () {
      const connections = yield* ConnectionStore;
      const readiness = yield* connections.readiness(granola.id);

      assert.strictEqual(readiness._tag, "NotReady");
      if (ConnectionReadiness.guards.NotReady(readiness)) assert.include(readiness.reason, "401");
      assert.strictEqual((yield* connections.find(granola.id))?.id, granola.id);
    }).pipe(
      Effect.provide(
        readinessLayer(rejectingVerifier, granola, () =>
          Effect.succeed({
            source: "stored-oauth" as const,
            token: Redacted.make("revoked"),
            identity: { organization: granola.account, actorUserId: granola.account },
          }),
        ),
      ),
    ),
  );
});
