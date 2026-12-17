// PROTOTYPE for cogwork issue 1744. Case 14: `host.fork` of `@tanstack/ai-harness` on a thread
// that has its lineage in the `metadata` of the index entry (SS-40, PH-A3).
//
//   node host-fork.mjs
//
// It uses the packages of the Cogwork workspace (with the Cogwork patches) and the scripted
// adapter of `@tanstack/ai/testing`: the subject is the log, and no Harness runs.
import { join } from "node:path";

import { HERE, record } from "./lib.mjs";

const PACKAGES = join(HERE, "..", "..", "..", "packages", "engine", "node_modules", "@tanstack");
const { fakeText } = await import(join(PACKAGES, "ai", "dist", "esm", "testing.js"));
const H = await import(join(PACKAGES, "ai-harness", "dist", "esm", "index.js"));
const P = await import(join(PACKAGES, "ai-persistence", "dist", "esm", "index.js"));

const persistence = P.memoryPersistence();
const { log, sessions } = persistence.stores;
const fake = fakeText();
const assistant = H.defineHarness({ name: "prototype/assistant", adapter: fake });
const host = H.createHarnessHost({ persistence });

const textOf = (message) =>
  typeof message.content === "string" ? message.content : JSON.stringify(message.content);
const brief = (messages) =>
  messages.map((message) => ({ id: message.id, role: message.role, text: textOf(message).slice(0, 60) }));
const feedOf = async (threadId) => {
  const view = await host.observe(assistant, { threadId });
  const events = [];
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 300);
  try {
    for await (const item of view.events({ from: "0", signal: abort.signal })) events.push(item);
  } catch {
    // The abort ends the read.
  }
  clearTimeout(timer);
  return events;
};
const count = (values) =>
  values.reduce((totals, value) => ({ ...totals, [value]: (totals[value] ?? 0) + 1 }), {});

// The source thread: a thread of Cogwork with its lineage in `metadata` (SS-40), and three turns.
const now = Date.now();
const lineage = { project: "project-1", lineage: { parent: "root-0", relation: "subagent" } };
await sessions.upsert({
  threadId: "source-1",
  members: [],
  createdAt: now,
  updatedAt: now,
  title: "The source thread",
  metadata: { cogwork: lineage },
});
const source = await host.open(assistant, { threadId: "source-1" });
const turns = [
  ["Fact one: the codename is HELIOTROPE-47.", "OK, one."],
  ["Fact two: the build number is 7731.", "OK, two."],
  ["Fact three: the deploy region is eu-north-9.", "OK, three."],
];
for (const [message, reply] of turns) {
  fake.setResponses([{ thinking: "Think.", text: reply }]);
  await source.send(message);
}
const transcript = await source.transcript();
const at = transcript[3].id;

const result = { sourceTranscript: brief(transcript), forkPoint: { id: at, text: textOf(transcript[3]) } };

// The fork, up to the reply of the second turn.
let fork;
try {
  fork = await host.fork(assistant, { threadId: "source-1", newThreadId: "fork-1", at });
} catch (error) {
  result.forkError = { name: error.name, message: error.message };
}
if (fork) {
  const copied = await fork.transcript();
  result.forkTranscript = brief(copied);
  result.forkHoldsTheConversationUpToTheMessage =
    copied.length === 4 && copied.every((message, index) => textOf(message) === textOf(transcript[index]));
  result.messageIdsAreTheSame = copied.every((message, index) => message.id === transcript[index].id);
  result.forkEntry = await sessions.get({ threadId: "fork-1" });
  result.sourceEntryAfter = await sessions.get({ threadId: "source-1" });

  // What the log and the feed of the fork hold before a turn: this is what the timeline fold reads.
  const records = await log.read({ logId: H.logIdOf({ logId: "fork-1" }), after: 0 });
  result.forkLogRecordsBeforeATurn = count(
    records.map((entry) => entry.type ?? entry.record?.type ?? entry.kind ?? "?"),
  );
  const feed = await feedOf("fork-1");
  result.forkFeedBeforeATurn = count(
    feed.map((item) => `${item.event.type}${item.event.name ? `:${item.event.name}` : ""}`),
  );
  result.sourceFeed = count(
    (await feedOf("source-1")).map(
      (item) => `${item.event.type}${item.event.name ? `:${item.event.name}` : ""}`,
    ),
  );

  // A turn in the fork.
  fake.setResponses([{ text: "A reply in the fork." }]);
  try {
    await fork.send("Which facts do you know?");
    const after = await fork.transcript();
    result.turnInTheFork = { ran: true, transcript: brief(after) };
    // The scripted adapter does not show the messages that it got. It counts the tokens of the
    // prompt, so a new thread with the same message is the control.
    fake.setResponses([{ text: "A reply in the control." }]);
    const control = await host.open(assistant, { threadId: "control-1" });
    await control.send("Which facts do you know?");
    const promptTokens = async (threadId) => (await sessions.get({ threadId }))?.usage?.promptTokens;
    result.promptTokens = {
      fork: await promptTokens("fork-1"),
      newThreadWithTheSameMessage: await promptTokens("control-1"),
    };
    result.adapterGotTheEarlierMessages =
      result.promptTokens.fork > result.promptTokens.newThreadWithTheSameMessage;
  } catch (error) {
    result.turnInTheFork = { ran: false, error: { name: error.name, message: error.message } };
  }
  result.sourceTranscriptAfter = (await source.transcript()).length;

  // Cogwork then writes the lineage of the fork under its own key (SS-40).
  try {
    await host.sessions.update({
      harness: assistant,
      threadId: "fork-1",
      update: (entry) => ({
        metadata: {
          ...entry?.metadata,
          cogwork: { project: "project-1", lineage: { parent: "source-1", relation: "fork", at } },
        },
      }),
    });
    result.forkEntryWithLineage = await sessions.get({ threadId: "fork-1" });
  } catch (error) {
    result.lineageWriteError = { name: error.name, message: error.message };
  }
}

// A fork to a second harness definition: the package refuses it.
const other = H.defineHarness({ name: "prototype/other", adapter: fake });
try {
  await host.fork(other, { threadId: "source-1", newThreadId: "fork-2", at });
  result.forkToASecondDefinition = "passed";
} catch (error) {
  result.forkToASecondDefinition = { name: error.name, message: error.message };
}
// A message id that the thread does not have.
try {
  await host.fork(assistant, { threadId: "source-1", newThreadId: "fork-3", at: "no-such-message" });
  result.forkAtAnUnknownMessage = "passed";
} catch (error) {
  result.forkAtAnUnknownMessage = { name: error.name, message: error.message };
}

await host.close();
result.pass = result.forkHoldsTheConversationUpToTheMessage === true && result.turnInTheFork?.ran === true;
console.log(`${result.pass ? "PASS" : "FAIL"} 14-host-fork`);
console.log(JSON.stringify(result, null, 1));
record("host-fork.14", result);
process.exit(0);
