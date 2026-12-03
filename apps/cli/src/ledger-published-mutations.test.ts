import { DaemonEventBus, RunLedger } from "@cogwork/engine";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, layer } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Ref from "effect/Ref";
import * as Statement from "effect/sql/Statement";

import { bootedLedgerLayer, record, runId } from "./ledger-fixtures";

describe("published sqlite RunLedger mutations", () => {
  class StatementLog extends Context.Service<StatementLog, Ref.Ref<ReadonlyArray<string>>>()(
    "@cogwork/cli/ledger-published-mutations.test/StatementLog",
  ) {
    static readonly layer = Layer.effect(StatementLog, Ref.make<ReadonlyArray<string>>([]));
    static readonly captureLayer = Layer.effect(
      Statement.CurrentTransformer,
      Effect.map(
        StatementLog,
        (statements): Statement.Transformer =>
          (statement) =>
            Ref.update(statements, (entries) => [...entries, statement.compile()[0]]).pipe(
              Effect.as(statement),
            ),
      ),
    ).pipe(Layer.provideMerge(StatementLog.layer));
  }

  layer(
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const dir = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-ledger-statements-" });
      const storePath = path.join(dir, "control.db");
      return RunLedger.publishingLayer.pipe(
        Layer.provideMerge(bootedLedgerLayer(storePath)),
        Layer.provideMerge(StatementLog.captureLayer),
        Layer.provide(DaemonEventBus.layer),
      );
    }).pipe(Layer.unwrap, Layer.provide(NodeServices.layer)),
  )((it) => {
    it.effect("publishes with two statements and never selects event payloads", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger.RunLedger;
        const statements = yield* StatementLog;
        const id = runId("statement-count");
        yield* ledger.insertRun(record(id, 1000));
        yield* Effect.forEach(
          Array.from({ length: 100 }, (_, seq) => seq),
          (seq) =>
            ledger.appendEvent(id, {
              seq,
              type: "TEXT_MESSAGE_CONTENT",
              name: null,
              data: '{"delta":"x"}',
              atMillis: 1001 + seq,
            }),
          { discard: true, concurrency: 1 },
        );
        const mutationStart = (yield* Ref.get(statements)).length;

        yield* ledger.updateRun(id, {
          status: "succeeded",
          usage: null,
          endedAtMillis: 2000,
        });

        const mutationStatements = (yield* Ref.get(statements)).slice(mutationStart);
        assert.strictEqual(mutationStatements.length, 2);
        assert.isFalse(mutationStatements.some((statement) => statement.includes("run_events")));
      }),
    );
  });
});
