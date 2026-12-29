import {
  Connection,
  type ConnectionId,
  ConnectionSource,
  ControlStoreFailure,
  connectionIdOf,
  defaultControlStore,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";
import * as Struct from "effect/Struct";

import { ConnectionVerifier } from "../connection-verify";
import { ControlStore, type ControlStoreService } from "../control-store";
import { CredentialStore, type CredentialStoreService } from "../credential-store";
import { ConnectionStore, layer } from "./connection";
import {
  RemovedConnections,
  ConfiguredCredentials,
  EstablishedConnections,
  controlStoreService,
  unusedCredentialStore,
} from "./connection-fixtures";

class CredentialConfigurationGate extends Context.Service<
  CredentialConfigurationGate,
  {
    readonly started: Deferred.Deferred<void>;
    readonly release: Deferred.Deferred<void>;
  }
>()("@cogwork/engine/connections/connection-recovery.test/CredentialConfigurationGate") {
  static readonly layer = Layer.effect(
    CredentialConfigurationGate,
    Effect.all({ started: Deferred.make<void>(), release: Deferred.make<void>() }, { concurrency: 1 }),
  );
}

type FailingWriteState = { readonly attempts: number; readonly connection: Connection };

class FailingConnectionWrite extends Context.Service<FailingConnectionWrite, Ref.Ref<FailingWriteState>>()(
  "@cogwork/engine/connections/connection-recovery.test/FailingConnectionWrite",
) {
  static readonly layer = Layer.effect(
    FailingConnectionWrite,
    Ref.make({
      attempts: 0,
      connection: Connection.make({
        id: connectionIdOf("github", "octocat"),
        system: "github",
        account: "octocat",
        status: "revoked",
      }),
    }),
  );
}

const octocatVerifier = Layer.succeed(ConnectionVerifier, { verify: () => Effect.succeed("octocat") });

const resolveGitHubCli: CredentialStoreService["resolveSource"] = () =>
  Effect.succeed({
    source: "github-cli" as const,
    token: Redacted.make("secret"),
    identity: null,
  });

const establishAfterFirstAttempt =
  (state: Ref.Ref<FailingWriteState>, connection: Connection) => (current: FailingWriteState) => {
    if (current.attempts === 1) {
      return Effect.fail(
        ControlStoreFailure.make({
          operation: "establish Connection",
          message: "busy",
          retryable: true,
        }),
      );
    }
    const established = Connection.make(Struct.assign(connection, { status: "established" as const }));
    return Ref.set(state, { ...current, connection: established }).pipe(
      Effect.map(() => ({ ...defaultControlStore, connections: [established] })),
    );
  };

const failingWriteControlStore: Layer.Layer<never> = Layer.effect(
  ControlStore,
  Effect.map(FailingConnectionWrite, (state): ControlStoreService => ({
    ...controlStoreService,
    picture: Ref.get(state).pipe(
      Effect.map(({ connection }) => ({ ...defaultControlStore, connections: [connection] })),
    ),
    establishConnection: (connection: Connection) =>
      Ref.updateAndGet(state, (current) => ({
        ...current,
        attempts: current.attempts + 1,
      })).pipe(Effect.flatMap(establishAfterFirstAttempt(state, connection))),
  })),
).pipe(Layer.provide(FailingConnectionWrite.layer));

const recordingCredentialStore: Layer.Layer<CredentialStore | ConfiguredCredentials> = Layer.effect(
  CredentialStore,
  Effect.map(ConfiguredCredentials, (configured): CredentialStoreService => ({
    ...unusedCredentialStore,
    resolveSource: resolveGitHubCli,
    configureConnection: (connectionId: ConnectionId) =>
      Ref.update(configured, (current) => [...current, connectionId]),
  })),
).pipe(Layer.provideMerge(ConfiguredCredentials.layer));

const gatedCredentialStore: Layer.Layer<
  CredentialStore | ConfiguredCredentials | CredentialConfigurationGate
> = Layer.effect(
  CredentialStore,
  Effect.gen(function* () {
    const configured = yield* ConfiguredCredentials;
    const gate = yield* CredentialConfigurationGate;
    return {
      ...unusedCredentialStore,
      resolveSource: resolveGitHubCli,
      configureConnection: (connectionId) =>
        Deferred.succeed(gate.started, undefined).pipe(
          Effect.andThen(Deferred.await(gate.release)),
          Effect.andThen(Ref.update(configured, (current) => [...current, connectionId])),
        ),
    } satisfies CredentialStoreService;
  }),
).pipe(
  Layer.provideMerge(ConfiguredCredentials.layer),
  Layer.provideMerge(CredentialConfigurationGate.layer),
);

const recordingControlStore: Layer.Layer<EstablishedConnections | RemovedConnections> = Layer.effect(
  ControlStore,
  Effect.gen(function* () {
    const established = yield* EstablishedConnections;
    const removed = yield* RemovedConnections;
    return {
      ...controlStoreService,
      establishConnection: (connection) =>
        Ref.update(established, (current) => [...current, connection.id]).pipe(
          Effect.map(() => defaultControlStore),
        ),
      removeConnection: (connectionId) =>
        Ref.update(removed, (current) => [...current, connectionId]).pipe(
          Effect.map(() => defaultControlStore),
        ),
    } satisfies ControlStoreService;
  }),
).pipe(Layer.provideMerge(EstablishedConnections.layer), Layer.provideMerge(RemovedConnections.layer));

const failingWriteLayer = layer.pipe(
  Layer.provide(octocatVerifier),
  Layer.provide(failingWriteControlStore),
  Layer.provideMerge(recordingCredentialStore),
);

const interruptedConfigurationLayer = layer.pipe(
  Layer.provide(octocatVerifier),
  Layer.provideMerge(gatedCredentialStore),
  Layer.provideMerge(recordingControlStore),
);

describe("Connection verification", () => {
  it.effect("keeps a revoked Connection revoked when the Control store write fails", () =>
    Effect.gen(function* () {
      const connections = yield* ConnectionStore;
      const id = connectionIdOf("github", "octocat");
      const failure = yield* Effect.flip(
        connections.establish(
          { system: "github", source: ConnectionSource.cases.GitHubCli.make({}) },
          "octocat",
        ),
      );

      assert.strictEqual(failure._tag, "ConnectionFailure");
      assert.strictEqual((yield* connections.find(id))?.status, "revoked");
      assert.deepStrictEqual(yield* Ref.get(yield* ConfiguredCredentials), []);
    }).pipe(Effect.provide(failingWriteLayer)),
  );

  it.effect("finishes credential configuration when interrupted after the Control write", () =>
    Effect.gen(function* () {
      const connections = yield* ConnectionStore;
      const gate = yield* CredentialConfigurationGate;
      const id = connectionIdOf("github", "octocat");
      const establishing = yield* connections
        .establish({ system: "github", source: ConnectionSource.cases.GitHubCli.make({}) })
        .pipe(Effect.forkChild({ startImmediately: true }));

      yield* Deferred.await(gate.started);
      const interrupting = yield* Fiber.interrupt(establishing).pipe(
        Effect.forkChild({ startImmediately: true }),
      );
      yield* Deferred.succeed(gate.release, undefined);
      yield* Fiber.join(interrupting);

      assert.deepStrictEqual(yield* Ref.get(yield* EstablishedConnections), [id]);
      assert.deepStrictEqual(yield* Ref.get(yield* ConfiguredCredentials), [id]);
      assert.deepStrictEqual(yield* Ref.get(yield* RemovedConnections), []);
    }).pipe(Effect.provide(interruptedConfigurationLayer)),
  );
});
