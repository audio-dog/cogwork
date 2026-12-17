// PROTOTYPE, not for a pull request. Case 15 with the scripted external-style
// adapter: the edges of `session.revert`, a thread that is not idle, and a truncation.
import { join } from "node:path";

import {
  same,
  transcriptShape,
  foldShape,
  PROMPTS,
  threeTurnHarness,
  threeTurns,
  printRows,
  printEvents,
} from "./cases-15-fixtures.mjs";
import {
  check,
  countByType,
  defineHarness,
  fact,
  getLiveTurn,
  log,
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

export async function caseEdges() {
  const db = join(temporaryFolder("15-edges"), "threads.db");
  const threadId = "thread-15-edges";
  const logId = logIdOf({ logId: threadId });
  const calls = [];
  const harness = threeTurnHarness("probe/case-15-edges", calls);
  const opened = openHost(db);
  const session = await opened.host.open(harness, { threadId });
  await threeTurns(session);
  const full = await transcriptShape(session);
  const idOf = (index) => full[index][1];
  const client = makeFold("hide-at-revert").applyAll(await readFeed(opened.host, harness, threadId, "0"));
  const follow = async (title) => {
    const entries = await readFeed(opened.host, harness, threadId, String(client.cursors.at(-1)));
    printEvents(title, entries);
    client.applyAll(entries);
  };

  section("1. session.unrevert undoes a revert (a redo of the hidden messages)");
  await session.revert({ messageId: idOf(1) });
  const rowsBefore = opened.stores.rows(logId).length;
  fact("session.unrevert()", await session.unrevert());
  await sleep(300);
  printRows("NEW ROWS of the unrevert", opened.stores.rows(logId).slice(rowsBefore));
  const afterUnrevert = await transcriptShape(session);
  check("after unrevert, the transcript has the 6 messages again", same(afterUnrevert, full));
  await follow("EVENTS of the revert and the unrevert");
  check(
    "the fold with the rule 'hide-at-revert' does NOT get the messages back: it shows 2",
    foldShape(client).length === 2,
    "harness.revert { messageId: null } does not say which messages come back",
  );
  const fresh = makeFold("hide-at-revert").applyAll(await readFeed(opened.host, harness, threadId, "0"));
  check("a new fold from cursor 0 is wrong too after an unrevert: it shows 2", foldShape(fresh).length === 2);

  section("2. A second revert, to a later message, while a revert stands");
  await session.revert({ messageId: idOf(1) });
  const forward = await session.revert({ messageId: idOf(3) });
  fact("revert to the end of turn 1, then revert to the end of turn 2", forward);
  await sleep(300);
  const afterForward = await transcriptShape(session);
  fact("the transcript", afterForward);
  check(
    "a revert to a hidden message is accepted: the messages of turn 2 come back",
    forward.status === "accepted" && afterForward.length === 4,
  );
  printEvents(
    "EVENTS of the two reverts",
    await readFeed(opened.host, harness, threadId, String(client.cursors.at(-1))),
  );

  section("3. A revert to a user message, and to the first message");
  const toUser = await session.revert({ messageId: idOf(2) });
  fact("revert to the user message of turn 2", toUser);
  fact("the transcript (the user message stays, with no reply)", await transcriptShape(session));
  const toFirst = await session.revert({ messageId: idOf(0) });
  fact("revert to the first message of the thread", toFirst);
  const afterFirst = await transcriptShape(session);
  fact("the transcript", afterFirst);
  check("session.revert cannot remove the first message: it stays", afterFirst.length === 1);
  const unknown = await session.revert({ messageId: "no-such-message" });
  fact("revert to an unknown id", unknown);
  check("an unknown id is refused with 'unknown_message'", unknown.reason === "unknown_message");
  const empty = await Promise.resolve()
    .then(() => session.revert({ messageId: null }))
    .then(
      (receipt) => receipt,
      (error) => `threw: ${error.message}`,
    );
  fact("revert with messageId null", empty);

  section("4. The next turn after a revert to a user message");
  await session.send("A new message after the rewind.");
  await session.whenIdle();
  const got = shapeOfModelMessages(calls.at(-1).messages).map(([role, , text]) => [role, text]);
  fact("the messages that the adapter got", got);
  check(
    "the adapter gets two user messages in sequence",
    got.length === 2 && got.every(([role]) => role === "user"),
  );
  fact("session.unrevert() after the turn", await session.unrevert());
  fact("the transcript at the end", await transcriptShape(session));
  await opened.close();
}

// ---------------------------------------------------------------------------
// 15-busy: a revert while a turn runs, with a queued input, with an open request.
// ---------------------------------------------------------------------------
export async function caseBusy() {
  const db = join(temporaryFolder("15-busy"), "threads.db");
  const threadId = "thread-15-busy";
  const calls = [];
  let gate;
  let askRequest = false;
  const started = [];
  const harness = defineHarness({
    name: "probe/case-15-busy",
    adapter: scriptedExternalAdapter(
      (options, call) => ({
        text: `Reply ${call + 1}.`,
        before: async () => {
          started.push(call);
          if (askRequest) {
            askRequest = false;
            const liveTurn = getLiveTurn(options.capabilities, { optional: true });
            const answer = await liveTurn.request({
              kind: "approval",
              message: "Approve Bash: touch a.txt",
              schema: {
                type: "object",
                properties: { approved: { type: "boolean" } },
                required: ["approved"],
              },
            });
            log("the adapter got the answer", answer);
          }
          if (gate) await gate.promise;
        },
      }),
      calls,
    ),
  });
  const opened = openHost(db);
  const session = await opened.host.open(harness, { threadId });
  await session.send("Turn one.");
  await session.whenIdle();
  const target = (await session.transcript())[1].id;
  const until = async (isTrue) => {
    for (let tries = 0; tries < 100 && !isTrue(); tries += 1) await sleep(20);
  };

  section("1. A revert while a turn runs");
  gate = Promise.withResolvers();
  const second = session.send("Turn two.");
  await until(() => started.includes(1));
  fact("the status of the session", session.snapshot().status);
  const whileRunning = await session.revert({ messageId: target });
  fact("session.revert while the turn runs", whileRunning);
  check(
    "the package refuses the revert with 'busy'",
    whileRunning.status === "rejected" && whileRunning.reason === "busy",
  );
  const unrevertRunning = await session.unrevert();
  fact("session.unrevert while the turn runs", unrevertRunning);

  section("2. A revert while a turn runs and an input is in the queue");
  const queued = session.send("Turn three, in the queue.");
  const queuedReceipt = await queued.receipt;
  fact("the receipt of the second input", queuedReceipt);
  fact("the snapshot", { status: session.snapshot().status, queuedTurns: session.snapshot().queuedTurns });
  const withQueue = await session.revert({ messageId: target });
  fact("session.revert with a queued input", withQueue);
  check(
    "the package refuses the revert with 'busy'",
    withQueue.status === "rejected" && withQueue.reason === "busy",
  );
  gate.resolve();
  gate = undefined;
  await second;
  await queued;
  await session.whenIdle();
  fact("the transcript after the two turns: nothing was removed", (await session.transcript()).length);

  section("3. A revert while a request of the turn is open");
  askRequest = true;
  const fourth = session.send("Turn four, with a request.");
  const wait = await session.waitForRun({ runId: fourth.id });
  fact("the open request", { waitId: wait.waitId, kind: wait.kind, message: wait.message });
  fact("the snapshot", {
    status: session.snapshot().status,
    pendingWaits: session.snapshot().pendingWaits.length,
  });
  const withRequest = await session.revert({ messageId: target });
  fact("session.revert with an open request", withRequest);
  check(
    "the package refuses the revert with 'busy'",
    withRequest.status === "rejected" && withRequest.reason === "busy",
  );
  await session.answer({ questionId: wait.waitId, value: { approved: true } });
  await fourth;
  await session.whenIdle();

  section("4. A revert in the same tick as a send");
  // The send is accepted first. The revert comes before the turn starts.
  const racing = session.send("Turn five, sent just before a revert.");
  const raced = await session.revert({ messageId: target });
  fact("session.revert just after session.send, with no await between them", raced);
  await racing;
  await session.whenIdle();
  const afterRace = shapeOfModelMessages(await session.transcript()).map(([role, , text]) => [role, text]);
  fact("the transcript after the two", afterRace);
  fact(
    "the messages that the adapter got for turn five",
    shapeOfModelMessages(calls.at(-1).messages).map(([role, , text]) => [role, text]),
  );
  check(
    "the revert is accepted, the turn runs first, and then the revert hides the new turn too",
    raced.status === "accepted" && afterRace.length === 2 && calls.at(-1).messages.length === 9,
  );
  fact("session.unrevert", await session.unrevert());

  section("5. A revert on the idle thread");
  const idle = await session.revert({ messageId: target });
  fact("session.revert on the idle thread", idle);
  check("the revert is accepted when the thread is idle", idle.status === "accepted");
  check("the transcript has only turn 1", (await session.transcript()).length === 2);

  section("6. A send while the revert stands, with no await: the order of the two");
  const afterRevert = session.send("The turn after the rewind.");
  await afterRevert;
  await session.whenIdle();
  const got = shapeOfModelMessages(calls.at(-1).messages).map(([role, , text]) => [role, text]);
  fact("the messages that the adapter got", got);
  check("the adapter gets turn 1 and the new message", got.length === 3);
  await opened.close();
}

// ---------------------------------------------------------------------------
// 15-truncate: the control for SS-20. `keepLogRecords: 'since-snapshot'` is the
// setting that deletes records. Cogwork does not use it.
// ---------------------------------------------------------------------------
export async function caseTruncate() {
  const db = join(temporaryFolder("15-truncate"), "threads.db");
  const threadId = "thread-15-truncate";
  const logId = logIdOf({ logId: threadId });
  const calls = [];
  const harness = threeTurnHarness("probe/case-15-truncate", calls);
  // A snapshot after each byte of new records, so the truncation runs in the probe.
  const options = { keepLogRecords: "since-snapshot", saveSnapshotAfter: { bytes: 1, ms: 50 } };
  let opened = openHost(db, options);
  let session = await opened.host.open(harness, { threadId });
  await threeTurns(session);
  const transcript3 = await transcriptShape(session);
  await session.revert({ messageId: transcript3[1][1] });
  await session.send(PROMPTS[3]);
  await session.whenIdle();
  await sleep(500);
  const rows = opened.stores.rows(logId);
  fact("rows in the store at the end", {
    count: rows.length,
    firstSeq: rows[0]?.seq,
    byType: countByType(rows),
  });
  fact("the snapshot of the package is at position", opened.stores.snapshotSeq(logId));
  check(
    "with 'since-snapshot', the rows of the removed turns are NOT in the store",
    !rows.some(({ record }) => JSON.stringify(record).includes("banana")),
  );
  const sameHost = makeFold("hide-at-revert").applyAll(await readFeed(opened.host, harness, threadId, "0"));
  fact(
    "on the SAME host, a client from cursor 0 gets the events from the memory of the host",
    `${sameHost.cursors.length} events, the fold shows ${foldShape(sameHost).length} messages`,
  );
  // A daemon restart: the memory of the host is gone, and the store has no row.
  await opened.close();
  opened = openHost(db, options);
  session = await opened.host.open(harness, { threadId });
  const transcript4 = await transcriptShape(session);
  check(
    "after a restart, session.transcript() is the rewound conversation with turn 4",
    transcript4.length === 4,
  );
  const feed = await readFeed(opened.host, harness, threadId, "0");
  printEvents("EVENTS that a client from cursor 0 gets after the restart, the first 3", feed.slice(0, 3));
  check("a client from cursor 0 gets a harness.gap event first", feed[0]?.event.name === "harness.gap");
  const fresh = makeFold("hide-at-revert").applyAll(feed);
  check(
    "after the restart, the fold from cursor 0 is NOT equal to the transcript: the events of each turn are gone",
    !same(foldShape(fresh), transcript4),
    `the fold shows ${foldShape(fresh).length} messages, the transcript ${transcript4.length}`,
  );
  await opened.close();
}
