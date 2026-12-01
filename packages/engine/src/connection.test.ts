import { ConnectionReadiness, ConnectionSource, connectionIdOf } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";

import { ConnectionStore, connectionOverview, layer } from "./connection";
import { github, RemovedConnections, controlStoreLayer } from "./connection-fixtures";
import { acceptingLayer as acceptingVerifierLayer } from "./connection-verify";
import { CredentialStore, type CredentialStoreService } from "./credential-store";

describe("Connection overview", () => {
  it("renders an established Connection as ready", () => {
    const overview = connectionOverview(
      [github],
      new Map([[github.id, ConnectionReadiness.cases.Ready.make({})]]),
    );

    const card = overview.connections.find((item) => item.system === "github");
    assert.strictEqual(card?.connection?.id, "github/default");
    assert.strictEqual(card?.readiness._tag, "Ready");
  });
});

describe("Connection establishment", () => {
  it.effect("does not revalidate or remove a configured credential", () =>
    Effect.gen(function* () {
      const connections = yield* ConnectionStore;
      const connection = yield* connections.establish({
        system: "linear",
        account: "acme",
        source: ConnectionSource.cases.ApiKey.make({ key: Redacted.make("valid") }),
      });

      assert.strictEqual(connection.id, connectionIdOf("linear", "acme"));
      assert.deepStrictEqual(yield* Ref.get(yield* RemovedConnections), []);
    }).pipe(
      Effect.provide(
        layer.pipe(
          Layer.provide(controlStoreLayer),
          Layer.provide(acceptingVerifierLayer),
          Layer.provideMerge(
            Layer.effect(
              CredentialStore,
              Effect.gen(function* () {
                const removed = yield* RemovedConnections;
                return {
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
                  removeConnection: (connectionId) =>
                    Ref.update(removed, (current) => [...current, connectionId]),
                } satisfies CredentialStoreService;
              }),
            ).pipe(Layer.provideMerge(RemovedConnections.layer)),
          ),
        ),
      ),
    ),
  );
});
