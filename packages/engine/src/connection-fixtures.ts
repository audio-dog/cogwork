import {
  Connection,
  type ConnectionId,
  connectionIdOf,
  defaultControlStore,
  IssueTrackerError,
} from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";

import { ConnectionVerifier } from "./connection-verify";
import { ControlStore, type ControlStoreService } from "./control-store";
import { type CredentialStoreService } from "./credential-store";

export const github = Connection.make({
  id: connectionIdOf("github", "default"),
  system: "github",
  account: "default",
  status: "established",
});

export class RemovedConnections extends Context.Service<
  RemovedConnections,
  Ref.Ref<ReadonlyArray<ConnectionId>>
>()("@cogwork/engine/connection-fixtures/RemovedConnections") {
  static readonly layer = Layer.effect(RemovedConnections, Ref.make<ReadonlyArray<ConnectionId>>([]));
}

export class ConfiguredCredentials extends Context.Service<
  ConfiguredCredentials,
  Ref.Ref<ReadonlyArray<ConnectionId>>
>()("@cogwork/engine/connection-fixtures/ConfiguredCredentials") {
  static readonly layer = Layer.effect(ConfiguredCredentials, Ref.make<ReadonlyArray<ConnectionId>>([]));
}

export class EstablishedConnections extends Context.Service<
  EstablishedConnections,
  Ref.Ref<ReadonlyArray<ConnectionId>>
>()("@cogwork/engine/connection-fixtures/EstablishedConnections") {
  static readonly layer = Layer.effect(EstablishedConnections, Ref.make<ReadonlyArray<ConnectionId>>([]));
}

export class CredentialConfigurationGate extends Context.Service<
  CredentialConfigurationGate,
  {
    readonly started: Deferred.Deferred<void>;
    readonly release: Deferred.Deferred<void>;
  }
>()("@cogwork/engine/connection-fixtures/CredentialConfigurationGate") {
  static readonly layer = Layer.effect(
    CredentialConfigurationGate,
    Effect.all({ started: Deferred.make<void>(), release: Deferred.make<void>() }, { concurrency: 1 }),
  );
}

export class FailingConnectionWrite extends Context.Service<
  FailingConnectionWrite,
  Ref.Ref<{ readonly attempts: number; readonly connection: Connection }>
>()("@cogwork/engine/connection-fixtures/FailingConnectionWrite") {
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

export const controlStoreService = {
  health: "available",
  seed: defaultControlStore,
  picture: Effect.succeed(defaultControlStore),
  setDaemonLimit: () => Effect.succeed(defaultControlStore),
  establishConnection: () => Effect.succeed(defaultControlStore),
  revokeConnection: () => Effect.succeed(defaultControlStore),
  removeConnection: () => Effect.succeed(defaultControlStore),
  setHarnessEnabled: () => Effect.succeed(defaultControlStore),
  updateOperationSettings: () => Effect.succeed(defaultControlStore),
  installPlugin: () => Effect.succeed(defaultControlStore),
  uninstallPlugin: () => Effect.succeed(defaultControlStore),
  updateContributionSetting: () => Effect.succeed(defaultControlStore),
  withWrite: (effect) => effect,
} satisfies ControlStoreService;

export const controlStoreLayer = Layer.succeed(ControlStore, controlStoreService);

// Every method a credential-store stub must carry but these tests never reach.
export const unusedCredentialStore = {
  bearerToken: () => Effect.die("unexpected credential read"),
  resolveSource: () => Effect.die("unexpected credential source resolution"),
  persist: () => Effect.die("unexpected credential persist"),
  invalidate: () => Effect.void,
  providerKey: () => Effect.die("unexpected provider key"),
  persistProviderKey: () => Effect.die("unexpected provider key persist"),
  configureConnection: () => Effect.die("unexpected credential configure"),
  removeConnection: () => Effect.die("unexpected credential removal"),
} satisfies CredentialStoreService;

// The bug this covers: `GITHUB_TOKEN=Hello` resolves to a non-empty string, so the old establish
// path stamped the Connection "established" and the card went green. Nothing asked GitHub.
export const rejectingVerifier = Layer.succeed(ConnectionVerifier, {
  verify: () =>
    Effect.fail(new IssueTrackerError({ reason: "auth", message: "GitHub authentication failed (401)" })),
});

export const unavailableVerifier = Layer.succeed(ConnectionVerifier, {
  verify: () => Effect.fail(new IssueTrackerError({ reason: "unavailable", message: "Granola unavailable" })),
});
