import {
  Connection,
  type ConnectionId,
  connectionIdOf,
  defaultControlStore,
  IssueTrackerError,
} from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";

import { ConnectionVerifier } from "./connection-verify";
import { ControlStore, type ControlStoreService } from "./control-store";
import { CredentialStore, type CredentialStoreService } from "./credential-store";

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
  static readonly credentialStoreLayer = Layer.effect(
    CredentialStore,
    Effect.map(
      RemovedConnections,
      (removed) =>
        ({
          bearerToken: () => Effect.die("unexpected credential read"),
          resolveSource: () =>
            Effect.succeed({
              source: "stored-key" as const,
              token: Redacted.make("valid"),
              identity: null,
            }),
          persist: () => Effect.die("unexpected credential persist"),
          invalidate: () => Effect.void,
          providerKey: () => Effect.die("unexpected provider key"),
          persistProviderKey: () => Effect.die("unexpected provider key persist"),
          configureConnection: () => Effect.void,
          removeConnection: (connectionId: ConnectionId) =>
            Ref.update(removed, (current) => [...current, connectionId]),
        }) satisfies CredentialStoreService,
    ),
  ).pipe(Layer.provideMerge(RemovedConnections.layer));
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

// Every method a credential-store stub must carry but the Connection tests never reach.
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

export const rejectingVerifier = Layer.succeed(ConnectionVerifier, {
  verify: () =>
    Effect.fail(new IssueTrackerError({ reason: "auth", message: "GitHub authentication failed (401)" })),
});
