// PROTOTYPE (#1735), not for a pull request. A small daemon: the Harness
// interaction module on the log store of #1522, on a scratch Data folder.
// One JSON command on each line of stdin; one JSON answer on each line of
// stdout. The case runner (`cases.ts`) drives it, stops it, and starts it again.
//
//   tsx daemon.ts <data folder>
import { mkdirSync } from "node:fs";
import { join } from "node:path";

import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as NodeStream from "@effect/platform-node/NodeStream";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as SqlClient from "effect/sql/SqlClient";
import * as Stream from "effect/Stream";

import { bootControlStoreLayer } from "../../src/control-store";
import * as ThreadIndexStore from "../../src/thread-index-store";
import * as ThreadLogStore from "../../src/thread-log-store";
import * as Interaction from "./harness-interaction";

const dataDir = process.argv[2] ?? join(import.meta.dirname, "data", "default");
mkdirSync(dataDir, { recursive: true });
const storePath = join(dataDir, "control.db");

const out = (value: unknown) => process.stdout.write(`${JSON.stringify(value)}\n`);

const storeLayer = Layer.mergeAll(ThreadLogStore.layer, ThreadIndexStore.layer).pipe(
  Layer.provide(ThreadLogStore.listenersLayer),
  Layer.provideMerge(bootControlStoreLayer(storePath, { backupDirectory: `${storePath}.backups` })),
  Layer.provideMerge(NodeServices.layer),
);

// PO-46: one daemon runs on one Data folder, so at boot the new host takes
// each log at once. It does not wait for the time limit of the owner.
const takeLogs = Layer.effectDiscard(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const owned = yield* sql<{
      log_id: string;
    }>`SELECT log_id FROM thread_log_owners WHERE released = 0 AND owner_id IS NOT NULL`;
    yield* sql`UPDATE thread_log_owners SET expires_at = 0 WHERE released = 0`;
    yield* sql`UPDATE thread_log_hosts SET expires_at = 0`;
    console.error(`[prototype] boot: took ${owned.length} logs at once (PO-46)`);
  }),
);

const configLayer = Layer.succeed(Interaction.InteractionConfigService, {
  dataDir,
  idleMs: Number(process.env.PROTOTYPE_IDLE_MS ?? 120_000),
  env: Object.fromEntries(
    Object.entries(process.env).filter(
      (entry): entry is [string, string] => entry[1] !== undefined && !entry[0].startsWith("PROTOTYPE_"),
    ),
  ),
});

const mainLayer = Interaction.layer.pipe(
  Layer.provide(configLayer),
  Layer.provide(takeLogs),
  Layer.provideMerge(storeLayer),
);

const handle = (interaction: Interaction.HarnessInteraction["Service"], command: Record<string, any>) => {
  const { threadId } = command;
  switch (command.op) {
    case "send":
      return interaction.send(threadId, command.text, command.inputs, command.inputId);
    case "steer":
      return interaction.steer(threadId, command.text, command.inputId);
    case "stop":
      return interaction.stop(threadId);
    case "answer":
      return interaction.answer(threadId, command.requestId, command.answer);
    case "markItem":
      return interaction.markItem(threadId, command.itemId, command.holds ?? true);
    case "stopItem":
      return interaction.stopItem(threadId, command.itemId);
    case "request":
      return interaction.request(threadId, command.request);
    case "release":
      return interaction.release(threadId, command.reason ?? "release");
    case "archive":
      return interaction.archive(threadId);
    case "markArchived":
      return interaction.markArchived(threadId);
    case "view":
      return interaction.view(threadId);
    case "feed":
      return interaction.feed(threadId, command.from, command.ms ?? 1000);
    case "continueAfterRestart":
      return interaction.setContinueAfterRestart(threadId, command.value);
    case "live":
      return Effect.succeed(interaction.liveThreads());
    default:
      return Effect.fail(new Error(`unknown op ${command.op}`));
  }
};

const program = Effect.gen(function* () {
  const interaction = yield* Interaction.HarnessInteraction;
  const report = yield* interaction.boot;
  out({ event: "booted", pid: process.pid, report });
  yield* NodeStream.fromReadable<Uint8Array>({ evaluate: () => process.stdin }).pipe(
    Stream.decodeText(),
    Stream.splitLines,
    Stream.filter((line) => line.trim() !== ""),
    Stream.runForEach((line) => {
      const command = JSON.parse(line) as Record<string, any>;
      return (handle(interaction, command) as Effect.Effect<unknown, unknown>).pipe(
        Effect.matchCause({
          onSuccess: (result) => out({ id: command.id, ok: true, result }),
          onFailure: (cause) => out({ id: command.id, ok: false, error: String(cause).slice(0, 2000) }),
        }),
        Effect.forkChild,
      );
    }),
  );
  console.error("[prototype] stdin ended: the daemon stops");
});

NodeRuntime.runMain(program.pipe(Effect.provide(mainLayer), Effect.scoped) as Effect.Effect<void, unknown>);
