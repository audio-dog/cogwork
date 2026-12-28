import { RunLedger } from "@cogwork/engine";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as SqlClient from "effect/sql/SqlClient";

import { bootedLedgerLayer, record, runPlan } from "./ledger-fixtures";

layer(
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-ledger-" });
    return bootedLedgerLayer(path.join(directory, "control.db"));
  }).pipe(Layer.unwrap, Layer.provide(NodeServices.layer)),
)((it) => {
  it.effect("keeps the encoded event bytes of a Run until an event is overwritten", () =>
    Effect.gen(function* () {
      const ledger = yield* RunLedger.CoreRunLedger;
      const sql = yield* SqlClient.SqlClient;
      const inserted = record("inserted", 1);
      const accepted = record("accepted", 1);
      const event = { seq: 0, type: "CUSTOM", name: null, data: '"é"', atMillis: 1001 };
      const eventBytes = sql`SELECT id, event_bytes FROM runs ORDER BY id`;
      yield* ledger.insertRun(inserted);
      yield* ledger.acceptRun(accepted, yield* runPlan("accepted"));
      yield* ledger.appendEvent(inserted.id, event);
      yield* ledger.appendEvent(inserted.id, { ...event, seq: 1, data: "{}" });
      yield* ledger.insertRun(inserted);

      assert.deepStrictEqual(yield* eventBytes, [
        { id: "accepted", event_bytes: 0 },
        { id: "inserted", event_bytes: 6 },
      ]);

      yield* ledger.appendEvent(inserted.id, { ...event, data: '"longer"' });
      assert.deepStrictEqual(yield* eventBytes, [
        { id: "accepted", event_bytes: 0 },
        { id: "inserted", event_bytes: null },
      ]);
    }),
  );
});
