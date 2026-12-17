// PROTOTYPE, not for a pull request. Case 15 with the scripted external-style
// adapter: the main flow of `session.revert` of `@tanstack/ai-harness` on a durable store.
import { join } from "node:path";

import {
  PROMPTS,
  foldShape,
  printEvents,
  printRows,
  same,
  scriptedReply,
  threeTurns,
  transcriptShape,
} from "./cases-15-fixtures.mjs";
import {
  check,
  countByType,
  defineHarness,
  definePlugin,
  fact,
  logIdOf,
  makeFold,
  openHost,
  readFeed,
  scriptedExternalAdapter,
  section,
  shapeOfModelMessages,
  short,
  sleep,
  temporaryFolder,
} from "./probe-setup.mjs";

export async function caseMain() {
  const db = join(temporaryFolder("15-main"), "threads.db");
  const threadId = "thread-15-main";
  const logId = logIdOf({ logId: threadId });
  const calls = [];
  const pluginEvents = [];
  // A session plugin, to see if a plugin gets a signal at a revert.
  const watcher = definePlugin({
    name: "cogwork/revert-watcher",
    setup(ctx) {
      for (const name of ["harness.revert", "tanstack/revert", "revert"]) {
        try {
          ctx.on({ name }, (value) => pluginEvents.push({ name, value }));
        } catch (error) {
          pluginEvents.push({ name, error: String(error) });
        }
      }
    },
  });
  const harness = defineHarness({
    name: "probe/case-15",
    adapter: scriptedExternalAdapter(scriptedReply, calls),
    plugins: () => [watcher],
  });
  fact(
    "the store",
    `SQLite file ${db} (sqlite-stores.mjs: a port of the memory reference store to node:sqlite)`,
  );

  section("1. Three turns on host 1");
  let opened = openHost(db);
  let session = await opened.host.open(harness, { threadId });
  await threeTurns(session);
  const rowsAfterTurn3 = opened.stores.rows(logId);
  const transcript3 = await transcriptShape(session);
  fact("the transcript after turn 3", transcript3);
  fact("rows in the store after turn 3", {
    count: rowsAfterTurn3.length,
    byType: countByType(rowsAfterTurn3),
  });

  section("2. Client A follows the log by cursor, up to the end of turn 3");
  const clientA = makeFold("hide-at-revert");
  const clientNoRule = makeFold("none");
  const feed3 = await readFeed(opened.host, harness, threadId, "0");
  clientA.applyAll(feed3);
  clientNoRule.applyAll(feed3);
  const cursor3 = String(clientA.cursors.at(-1));
  fact("client A read", { events: feed3.length, lastCursor: cursor3 });
  check(
    "the fold of client A is equal to the transcript after turn 3",
    same(foldShape(clientA), transcript3),
  );

  section("3. session.revert to the end of turn 1");
  const target = transcript3[1][1];
  fact("the revert target (the id of the last message of turn 1)", target);
  const revertReceipt = await session.revert({ messageId: target });
  fact("the receipt of session.revert", revertReceipt);
  check("session.revert is accepted on an idle thread", revertReceipt.status === "accepted");
  await sleep(300);
  const rowsAfterRevert = opened.stores.rows(logId);
  printRows("NEW ROWS in the store after the revert", rowsAfterRevert.slice(rowsAfterTurn3.length));
  check(
    "keepLogRecords 'all': each row of turn 1, 2 and 3 is in the store, with no change",
    same(rowsAfterRevert.slice(0, rowsAfterTurn3.length), rowsAfterTurn3),
  );
  fact("rows before the revert / after the revert", [rowsAfterTurn3.length, rowsAfterRevert.length]);
  const revertBatches = opened.stores.batches.filter(({ types }) =>
    types.some((type) => type.includes("harness.revert")),
  );
  fact("the append calls of the revert", revertBatches);
  check(
    "the record harness.revert and the public event harness.revert are in TWO append calls",
    revertBatches.length === 2,
  );
  fact("the snapshot of the session after the revert", short(session.snapshot(), 500));
  const transcriptReverted = await transcriptShape(session);
  fact("session.transcript() while the revert stands", transcriptReverted);
  check("session.transcript() has only the messages of turn 1", transcriptReverted.length === 2);
  fact("what the plugin listener got", pluginEvents);

  section("4. What client A gets after its cursor");
  const feedRevert = await readFeed(opened.host, harness, threadId, cursor3);
  printEvents(`EVENTS after cursor ${cursor3}`, feedRevert);
  clientA.applyAll(feedRevert);
  clientNoRule.applyAll(feedRevert);
  check(
    "client A gets one event for the revert: CUSTOM harness.revert { messageId }",
    feedRevert.length === 1 &&
      feedRevert[0].event.name === "harness.revert" &&
      feedRevert[0].event.value.messageId === target,
    feedRevert.map((entry) => entry.event.name ?? entry.event.type),
  );
  check(
    "with the rule 'hide-at-revert', the fold of client A is equal to the transcript",
    same(foldShape(clientA), transcriptReverted),
    foldShape(clientA).map((row) => row[1]),
  );
  check(
    "with NO rule for harness.revert, the fold continues to show the 6 messages",
    foldShape(clientNoRule).length === 6,
  );

  section("5. A client that starts from cursor 0 while the revert stands");
  const feedFromZero = await readFeed(opened.host, harness, threadId, "0");
  const clientB = makeFold("hide-at-revert").applyAll(feedFromZero);
  const servedIds = [
    ...new Set(feedFromZero.flatMap(({ event }) => (event.messageId ? [event.messageId] : []))),
  ];
  fact("the assistant message ids in the events that client B got", servedIds);
  check(
    "client B gets the events of the removed turns, then the harness.revert event",
    servedIds.includes(transcript3[3][1]) &&
      servedIds.includes(transcript3[5][1]) &&
      feedFromZero.at(-1).event.name === "harness.revert",
  );
  check("the fold of client B is equal to the transcript", same(foldShape(clientB), transcriptReverted));
  check("the cursors of client B only increase", clientB.isMonotonic());
  const view = await opened.host.observe(harness, { threadId });
  check(
    "host.observe(...).transcript() also hides the messages",
    same(await transcriptShape(view), transcriptReverted),
  );

  section("6. A fork while the revert stands");
  const forkStanding = await opened.host.fork(harness, { threadId, newThreadId: "thread-15-fork-standing" });
  const forkStandingShape = await transcriptShape(forkStanding);
  fact("the transcript of the fork", forkStandingShape);
  check("the fork has only the messages of turn 1", forkStandingShape.length === 2);

  section("7. The fourth turn");
  const rowsBeforeTurn4 = opened.stores.rows(logId);
  await session.send(PROMPTS[3], {
    overrides: { modelOptions: { cogworkRewind: { toMessageId: target, note: "a probe value" } } },
  });
  await session.whenIdle();
  const rowsAfterTurn4 = opened.stores.rows(logId);
  printRows(
    "NEW ROWS of the fourth turn, to the first event of the run",
    rowsAfterTurn4.slice(rowsBeforeTurn4.length, rowsBeforeTurn4.length + 13),
  );
  fact(
    "the append calls at the start of the fourth turn",
    opened.stores.batches.filter((batch) => batch.seq > rowsBeforeTurn4.length).slice(0, 4),
  );
  const got = shapeOfModelMessages(calls[3].messages).map(([role, id, text]) => [role, id, text]);
  fact("the messages that the adapter got for turn 4", got);
  check(
    "the adapter of turn 4 gets turn 1 and the new message, and no message of turn 2 or 3",
    got.length === 3 && !JSON.stringify(got).includes("banana") && !JSON.stringify(got).includes("Say ok"),
  );
  fact("the keys of the options of the adapter call", Object.keys(calls[3]));
  fact("options.modelOptions of turn 4 (from session.send overrides)", calls[3].modelOptions);
  fact("options.metadata of turn 4", calls[3].metadata);
  const transcript4 = await transcriptShape(session);
  fact("the transcript after turn 4", transcript4);
  check(
    "keepLogRecords 'all': each earlier row is in the store, with no change",
    same(rowsAfterTurn4.slice(0, rowsAfterTurn3.length), rowsAfterTurn3),
  );
  fact("rows after turn 4", { count: rowsAfterTurn4.length, byType: countByType(rowsAfterTurn4) });
  const removedText = rowsAfterTurn4.filter(({ record }) => JSON.stringify(record).includes("banana"));
  fact(
    "rows that hold the text of the removed fact B",
    removedText.map((row) => `${row.seq}:${row.record.type}`),
  );

  section("8. Client A and a new client after turn 4");
  const feedTurn4 = await readFeed(opened.host, harness, threadId, String(clientA.cursors.at(-1)));
  printEvents(
    "EVENTS of the fourth turn that client A gets, to the first event of the run",
    feedTurn4.slice(0, 6),
  );
  clientA.applyAll(feedTurn4);
  check(
    "the fold of client A is equal to the transcript after turn 4",
    same(foldShape(clientA), transcript4),
  );
  check("the cursors of client A only increase", clientA.isMonotonic());
  const clientC = makeFold("hide-at-revert").applyAll(await readFeed(opened.host, harness, threadId, "0"));
  check(
    "the fold of a client from cursor 0 is equal to the transcript after turn 4",
    same(foldShape(clientC), transcript4),
  );
  fact("the harness.revert events that a client from cursor 0 gets", clientC.reverts);

  section("9. Do the hidden messages come back?");
  const forkAfter = await opened.host.fork(harness, { threadId, newThreadId: "thread-15-fork-after" });
  check("a fork after turn 4 has no removed message", same(await transcriptShape(forkAfter), transcript4));
  const forkAtRemoved = await opened.host
    .fork(harness, { threadId, newThreadId: "thread-15-fork-removed", at: transcript3[3][1] })
    .then(
      () => "the fork was made",
      (error) => `threw: ${error.message}`,
    );
  fact("a fork at the id of a removed message", forkAtRemoved);
  const unrevertAfter = await session.unrevert();
  fact("session.unrevert() after turn 4", unrevertAfter);
  check(
    "session.unrevert() after the next turn brings nothing back",
    same(await transcriptShape(session), transcript4),
  );
  const revertToRemoved = await session.revert({ messageId: transcript3[3][1] });
  fact("session.revert to the id of a removed message", revertToRemoved);
  check("a revert to a removed message is refused", revertToRemoved.status === "rejected");

  section("10. A daemon restart: a new host on the same store file");
  await opened.close();
  opened = openHost(db);
  session = await opened.host.open(harness, { threadId });
  const transcriptRestart = await transcriptShape(session);
  check(
    "after the restart, session.transcript() is the rewound conversation with turn 4",
    same(transcriptRestart, transcript4),
  );
  const feedRestart = await readFeed(opened.host, harness, threadId, "0");
  const clientD = makeFold("hide-at-revert").applyAll(feedRestart);
  check(
    "after the restart, the fold from cursor 0 is equal to the transcript",
    same(foldShape(clientD), transcript4),
  );
  const feedAfterRestart = await readFeed(opened.host, harness, threadId, String(clientA.cursors.at(-1)));
  printEvents("EVENTS that client A gets from its cursor after the restart", feedAfterRestart);
  await session.send("One more.");
  await session.whenIdle();
  const got5 = shapeOfModelMessages(calls[4].messages).map(([role, , text]) => [role, text]);
  fact("the messages that the adapter got for turn 5, on the new host", got5);
  check(
    "the adapter of turn 5 gets no removed message",
    got5.length === 5 && !JSON.stringify(got5).includes("banana"),
  );
  const rowsEnd = opened.stores.rows(logId);
  check(
    "after the restart and turn 5, each row of the removed turns is still in the store",
    same(rowsEnd.slice(0, rowsAfterTurn3.length), rowsAfterTurn3),
  );
  fact("rows at the end", { count: rowsEnd.length, snapshotAtSeq: opened.stores.snapshotSeq(logId) ?? null });
  await opened.close();
}

// ---------------------------------------------------------------------------
// 15-edges: undo of a revert, a revert forward, the first message, an unknown id.
// ---------------------------------------------------------------------------
