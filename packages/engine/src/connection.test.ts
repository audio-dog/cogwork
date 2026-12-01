import { ConnectionReadiness, ConnectionSource, connectionIdOf } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";

import { ConnectionStore, connectionOverview, layer } from "./connection";
import { github, RemovedConnections, controlStoreLayer } from "./connection-fixtures";
import { acceptingLayer as acceptingVerifierLayer } from "./connection-verify";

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

const connectionStoreLayer = layer.pipe(
  Layer.provide(controlStoreLayer),
  Layer.provide(acceptingVerifierLayer),
  Layer.provideMerge(RemovedConnections.credentialStoreLayer),
);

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
    }).pipe(Effect.provide(connectionStoreLayer)),
  );
});
