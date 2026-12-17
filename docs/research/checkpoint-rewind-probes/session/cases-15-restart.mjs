// PROTOTYPE, not for a pull request. Case 15, the daemon restart between the
// rewind and the fourth turn, for two ways to rewind the log:
//
// - `15-restart`: `session.revert` of `@tanstack/ai-harness`.
// - `15-own-cut`: a cut that a Cogwork plugin makes itself, with
//   `ctx.emit` (its own event) and `ctx.session.replaceTranscript`.
//
// Phase 1 is a child process that ends with SIGKILL. Phase 2 is this process.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import {
  PROMPTS,
  foldShape,
  printEvents,
  printRows,
  same,
  threeTurns,
  transcriptShape,
} from "./cases-15-fixtures.mjs";
import {
  check,
  createPluginEvent,
  defineHarness,
  definePlugin,
  fact,
  here,
  logIdOf,
  makeFold,
  openHost,
  readFeed,
  scriptedExternalAdapter,
  section,
  shapeOfModelMessages,
  sleep,
  temporaryFolder,
} from "./probe-setup.mjs";

const threadId = "thread-15-restart";
const logId = logIdOf({ logId: threadId });

function scriptedReply(options, call) {
  const replies = ["Noted. Fact A is apple.", "Noted. Fact B is banana.", "Ok."];
  const got = options.messages.map((message) => message.role[0]).join("");
  return { text: replies[call] ?? `Reply. The adapter got ${options.messages.length} messages (${got}).` };
}

// --- The cut that a Cogwork plugin makes itself ---
/** The event of the plugin. On the feed it is `harness.plugin.event` with this name. */
const Rewound = createPluginEvent("cogwork/rewind:rewound");
/**
 * A session plugin that cuts the transcript. `rewind(toMessageId)` keeps the
 * messages up to that message, or no message for `null`. It emits its event
 * first, then it writes the transcript: `LogWriter.commit` writes "the
 * pending events, the transcript change" in one batch.
 */
function rewindPlugin() {
  let api;
  return {
    plugin: definePlugin({
      name: "cogwork/rewind",
      setup(ctx) {
        api = ctx;
      },
    }),
    async rewind(toMessageId) {
      const transcript = await api.session.transcript();
      const at =
        toMessageId === null ? -1 : transcript.findLastIndex((message) => message.id === toMessageId);
      if (toMessageId !== null && at < 0) throw new Error(`no message ${toMessageId}`);
      api.emit(Rewound, {
        toMessageId,
        removedMessageIds: transcript.slice(at + 1).map((message) => message.id),
      });
      await api.session.replaceTranscript(transcript.slice(0, at + 1));
    },
  };
}

function harnessFor(way, calls) {
  const rewinder = way === "own-cut" ? rewindPlugin() : undefined;
  const harness = defineHarness({
    name: `probe/case-15-${way}`,
    adapter: scriptedExternalAdapter(scriptedReply, calls),
    ...(rewinder ? { plugins: () => [rewinder.plugin] } : {}),
  });
  return { harness, rewinder };
}
const foldRule = (way) => (way === "own-cut" ? "cogwork-rewind" : "hide-at-revert");
const isRewindEvent = (way) => (record) =>
  record.type === "harness.event" &&
  (way === "own-cut"
    ? record.event.name === "harness.plugin.event" && record.event.value.name === Rewound.name
    : record.event.name === "harness.revert");

/** Phase 1, in a child process: three turns, the rewind, then the process is killed. */
export async function restartPhaseOne() {
  const [way, db, statePath, delayMs] = process.argv.slice(3);
  const { harness, rewinder } = harnessFor(way, []);
  const opened = openHost(db);
  const session = await opened.host.open(harness, { threadId });
  await threeTurns(session);
  const client = makeFold(foldRule(way)).applyAll(await readFeed(opened.host, harness, threadId, "0"));
  const transcript = await transcriptShape(session);
  // The state goes to the file before the rewind, so the kill can come with no delay.
  writeFileSync(statePath, JSON.stringify({ cursor: String(client.cursors.at(-1)), transcript }));
  const target = transcript[1][1];
  const result =
    way === "own-cut" ? await rewinder.rewind(target) : await session.revert({ messageId: target });
  // A negative delay: the kill is in the same tick in which the rewind resolved.
  if (Number(delayMs) >= 0) await sleep(Number(delayMs));
  writeFileSync(`${statePath}.result`, JSON.stringify(result ?? "resolved"));
  // No close of the host and no close of the file: the daemon is killed.
  process.kill(process.pid, "SIGKILL");
}

/**
 * One restart. `delayMs` < 0: the kill is in the tick in which the rewind
 * resolved. `expectEvent`: the public event of the rewind is in the store.
 */
async function restartVariant(way, delayMs, expectEvent) {
  const folder = temporaryFolder(`15-${way}`);
  const db = join(folder, "threads.db");
  const statePath = join(folder, "phase-1.json");
  section(
    delayMs < 0
      ? "The daemon is killed in the tick in which the rewind resolved"
      : `The daemon is killed ${delayMs} ms after the rewind resolved`,
  );
  const child = spawnSync(
    process.execPath,
    [join(here, "run.mjs"), "15-restart:phase-1", way, db, statePath, String(delayMs)],
    { encoding: "utf8" },
  );
  check(
    "phase 1 made the rewind and was killed",
    child.signal === "SIGKILL" && existsSync(`${statePath}.result`),
    child.stderr,
  );
  const state = JSON.parse(readFileSync(statePath, "utf8"));
  fact("phase 1: the result of the rewind, and the cursor of the client after turn 3", {
    result: JSON.parse(readFileSync(`${statePath}.result`, "utf8")),
    cursor: state.cursor,
  });

  const calls = [];
  const { harness } = harnessFor(way, calls);
  const opened = openHost(db);
  const rows = opened.stores.rows(logId);
  printRows(
    `ROWS in the store after cursor ${state.cursor}, before the new host writes`,
    rows.filter((row) => row.seq > Number(state.cursor)),
  );
  const hasEvent = rows.some(({ record }) => isRewindEvent(way)(record));
  check(
    expectEvent
      ? "the store has the public event of the rewind"
      : "FINDING: the store does NOT have the public event of the rewind",
    hasEvent === expectEvent,
  );

  const owner = opened.stores.owner(logId);
  fact("the ownership of the log that the killed host left", {
    released: owner.released === 1,
    expiresInMs: owner.expires_at - Date.now(),
  });
  const session = await opened.host.open(harness, { threadId });
  const transcript = await transcriptShape(session);
  fact("session.transcript() on the new host", transcript);
  check("after the restart, the transcript has only turn 1: the rewind is durable", transcript.length === 2);
  // The client of phase 1 had the fold of turn 1 to 3. Build it again, then continue.
  const client = makeFold(foldRule(way));
  client.applyAll(
    (await readFeed(opened.host, harness, threadId, "0")).filter(
      (entry) => Number(entry.cursor) <= Number(state.cursor),
    ),
  );
  const afterCursor = await readFeed(opened.host, harness, threadId, state.cursor);
  printEvents(
    `EVENTS that the client gets after cursor ${state.cursor}, before the fourth turn`,
    afterCursor,
  );
  client.applyAll(afterCursor);
  const isEqualBefore = same(foldShape(client), transcript);
  check(
    expectEvent
      ? "before the fourth turn, the fold of the client is equal to the transcript"
      : "FINDING: before the fourth turn, the fold of the client is NOT equal to the transcript",
    isEqualBefore === expectEvent,
    `the fold shows ${foldShape(client).length} messages, the transcript ${transcript.length}`,
  );

  // A host that was killed did not always release the log. A send on the new
  // host then waits in the input lane: the probe waits for the end of the
  // ownership (3 s in the probe, 30 s by default) before it sends.
  const waitMs = owner.released === 1 ? 0 : Math.max(0, owner.expires_at - Date.now()) + 300;
  if (waitMs > 0) await sleep(waitMs);
  await session.send(PROMPTS[3]);
  await session.whenIdle();
  const got = shapeOfModelMessages(calls[0].messages).map(([role, , text]) => [role, text]);
  fact("the messages that the adapter got for turn 4", got);
  check(
    "the adapter of turn 4 gets no removed message",
    got.length === 3 && !JSON.stringify(got).includes("banana"),
  );
  const transcript4 = await transcriptShape(session);
  const turn4 = await readFeed(opened.host, harness, threadId, String(client.cursors.at(-1)));
  printEvents("EVENTS of the fourth turn, to the first event of the run", turn4.slice(0, 7));
  client.applyAll(turn4);
  const fresh = makeFold(foldRule(way)).applyAll(await readFeed(opened.host, harness, threadId, "0"));
  const detail = `the client fold shows ${foldShape(client).length} messages, the fold from cursor 0 shows ${foldShape(fresh).length}, the transcript ${transcript4.length}`;
  const isEqualAfter = same(foldShape(client), transcript4) && same(foldShape(fresh), transcript4);
  check(
    expectEvent
      ? "after the fourth turn, the fold of the client and a fold from cursor 0 are equal to the transcript"
      : "FINDING: after the fourth turn, no fold is equal to the transcript: the removed messages show",
    expectEvent
      ? isEqualAfter
      : !same(foldShape(client), transcript4) && !same(foldShape(fresh), transcript4),
    detail,
  );
  check("the cursors only increase", fresh.isMonotonic());
  await opened.close();
}

export async function caseRestart() {
  // 300 ms: more than the 100 ms for which the host merges streamed text.
  await restartVariant("revert", 300, true);
  // The worst case: the process is killed in the tick in which `session.revert` resolved.
  await restartVariant("revert", -1, false);
}

// ---------------------------------------------------------------------------
// 15-own-cut: a Cogwork plugin cuts the transcript and emits its own event.
// ---------------------------------------------------------------------------
export async function caseOwnCut() {
  const db = join(temporaryFolder("15-own-cut-main"), "threads.db");
  const calls = [];
  const { harness, rewinder } = harnessFor("own-cut", calls);
  let opened = openHost(db);
  let session = await opened.host.open(harness, { threadId });

  section("1. Three turns, then the plugin cuts the transcript to the end of turn 1");
  await threeTurns(session);
  const transcript3 = await transcriptShape(session);
  const client = makeFold("cogwork-rewind").applyAll(await readFeed(opened.host, harness, threadId, "0"));
  const rowsBefore = opened.stores.rows(logId);
  await rewinder.rewind(transcript3[1][1]);
  await sleep(300);
  const rowsAfter = opened.stores.rows(logId);
  printRows("NEW ROWS in the store after the cut", rowsAfter.slice(rowsBefore.length));
  const cutBatches = opened.stores.batches.filter((batch) => batch.seq > rowsBefore.length);
  fact("the append calls of the cut", cutBatches);
  check(
    "the cut is TWO append calls: the public event first, then the transcript change",
    cutBatches.length === 2 &&
      cutBatches[0].types[0] === "event:harness.plugin.event" &&
      cutBatches[1].types[0] === "harness.transcript",
  );
  check(
    "each row of turn 1, 2 and 3 is in the store, with no change",
    same(rowsAfter.slice(0, rowsBefore.length), rowsBefore),
  );
  const transcriptCut = await transcriptShape(session);
  check("session.transcript() has only the messages of turn 1", transcriptCut.length === 2);
  const events = await readFeed(opened.host, harness, threadId, String(client.cursors.at(-1)));
  printEvents("EVENTS that the client gets after its cursor", events);
  client.applyAll(events);
  check("the fold of the client is equal to the transcript", same(foldShape(client), transcriptCut));
  fact("session.unrevert() after the cut", await session.unrevert());
  check(
    "session.unrevert() brings nothing back: no revert stands",
    (await session.transcript()).length === 2,
  );
  const toRemoved = await session.revert({ messageId: transcript3[3][1] });
  check("session.revert to a removed message is refused", toRemoved.reason === "unknown_message", toRemoved);

  section("2. The fourth turn, and a restart");
  await session.send(PROMPTS[3]);
  await session.whenIdle();
  const got = shapeOfModelMessages(calls[3].messages).map(([role, , text]) => [role, text]);
  fact("the messages that the adapter got for turn 4", got);
  check(
    "the adapter of turn 4 gets turn 1 and the new message",
    got.length === 3 && !JSON.stringify(got).includes("banana"),
  );
  await opened.close();
  opened = openHost(db);
  session = await opened.host.open(harness, { threadId });
  const transcript4 = await transcriptShape(session);
  const fresh = makeFold("cogwork-rewind").applyAll(await readFeed(opened.host, harness, threadId, "0"));
  check(
    "after the restart, a fold from cursor 0 is equal to the transcript",
    same(foldShape(fresh), transcript4),
  );
  check("the cursors only increase", fresh.isMonotonic());

  section("3. A cut to no message (a rewind to the first sent message)");
  await rewinder.rewind(null);
  await sleep(300);
  fact("the transcript", await transcriptShape(session));
  check("the transcript is empty", (await session.transcript()).length === 0);
  await session.send("The first message again, edited.");
  await session.whenIdle();
  const gotFirst = shapeOfModelMessages(calls.at(-1).messages).map(([role, , text]) => [role, text]);
  fact("the messages that the adapter got", gotFirst);
  check("the adapter gets only the new message", gotFirst.length === 1);
  const freshEnd = makeFold("cogwork-rewind").applyAll(await readFeed(opened.host, harness, threadId, "0"));
  check(
    "a fold from cursor 0 is equal to the transcript",
    same(foldShape(freshEnd), await transcriptShape(session)),
  );
  fact("rows at the end: no row was deleted", opened.stores.rows(logId).length);
  await opened.close();

  // The same kill as in `15-restart`.
  await restartVariant("own-cut", -1, true);
}
