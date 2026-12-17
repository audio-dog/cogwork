import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createHarnessHost, logIdOf } from "@tanstack/ai-harness";
import { defineAIPersistence } from "@tanstack/ai-persistence";

import {
  agentHarness,
  agentTurnShape,
  inputMarker,
  replyMarker,
  resultMarker,
  type TurnShape,
} from "./thread-measure-adapter";
import { report } from "./thread-measure-host";
import { round } from "./thread-measure-recorder";
import { openThreadStore } from "./thread-measure-store";

interface RecordRow {
  readonly seq: number;
  readonly record: string;
}

const kindOf = (record: { readonly type: string; readonly event?: { readonly type?: string } }) =>
  record.type === "harness.event" ? `harness.event ${record.event?.type ?? ""}` : record.type;

const occurrences = (text: string, marker: string) => text.split(marker).length - 1;

function holders(rows: ReadonlyArray<RecordRow>, marker: string) {
  const counts = new Map<string, number>();
  for (const { record } of rows) {
    const found = occurrences(record, marker);
    if (found === 0) continue;
    const kind = kindOf(JSON.parse(record));
    counts.set(kind, (counts.get(kind) ?? 0) + found);
  }
  return Object.fromEntries(counts);
}

async function measureTurn(label: string, shape: TurnShape) {
  const directory = mkdtempSync(join(tmpdir(), "thread-measure-turn-"));
  const store = await openThreadStore(join(directory, "threads.db"));
  const host = createHarnessHost({
    persistence: defineAIPersistence({ stores: { log: store.log, sessions: store.sessions } }),
  });
  const harness = agentHarness(shape);
  const threadId = "thread-1";
  const session = await host.open(harness, { threadId });
  const started = performance.now();
  await session.send("Change the module and run the tests. ".repeat(8));
  await session.whenIdle();
  const turnMillis = performance.now() - started;
  const rows = await store.query<RecordRow>(
    `SELECT seq, record FROM thread_log_records WHERE log_id = '${logIdOf({ logId: threadId })}' ORDER BY seq`,
  );
  const byKind = new Map<string, { records: number; bytes: number }>();
  for (const { record } of rows) {
    const kind = kindOf(JSON.parse(record));
    const entry = byKind.get(kind) ?? { records: 0, bytes: 0 };
    byKind.set(kind, { records: entry.records + 1, bytes: entry.bytes + Buffer.byteLength(record) });
  }
  const totalBytes = rows.reduce((total, { record }) => total + Buffer.byteLength(record), 0);
  const content = {
    replyText: shape.textBytes,
    reasoning: shape.reasoningBytes,
    toolInputs: shape.toolCalls * shape.argumentBytes,
    toolResults: shape.toolCalls * shape.resultBytes,
  };
  const contentBytes = Object.values(content).reduce((total, bytes) => total + bytes, 0);
  await session.close();
  await host.close();
  await store.close();
  return {
    label,
    shape,
    turnMillis: round(turnMillis),
    records: rows.length,
    totalBytes,
    content,
    contentBytes,
    logBytesForEachContentByte: round(totalBytes / contentBytes),
    byKind: Object.fromEntries(
      [...byKind.entries()].toSorted(([, left], [, right]) => right.bytes - left.bytes),
    ),
    replyTextHeldBy: holders(rows, replyMarker(1)),
    toolInputHeldBy: holders(rows, inputMarker(1, 7)),
    toolResultHeldBy: holders(rows, resultMarker(1, 7)),
  };
}

const variants: ReadonlyArray<readonly [string, TurnShape]> = [
  ["harness: the Harness ran the tools; no wait between deltas", agentTurnShape],
  ["engine: the engine runs the tools; no wait between deltas", { ...agentTurnShape, toolRunner: "engine" }],
  ["paced: the Harness ran the tools; 10 ms between two deltas", { ...agentTurnShape, deltaDelayMillis: 10 }],
  [
    "cumulative: as harness, with the text so far in each text delta",
    { ...agentTurnShape, cumulativeContent: true },
  ],
];

const selected = process.argv.slice(2).find((argument) => !argument.startsWith("--"));
for (const [label, shape] of variants) {
  if (selected !== undefined && !label.startsWith(selected)) continue;
  report(await measureTurn(label, shape));
}
process.exit(0);
