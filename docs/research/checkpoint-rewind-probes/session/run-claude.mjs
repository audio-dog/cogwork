// PROTOTYPE, not for a pull request. Case 15 and case 16 with a REAL external
// Harness adapter: the `claude` CLI through the probe adapter of the ticket
// "Prototype background work, the wake turn and the mark Tool on each
// Harness" (`claude-background-probe-adapter.mjs` and `claude-connection.mjs`,
// copied with no change).
//
// It uses the Claude Code sign-in of this machine and a small amount of usage.
//
//   npm install --ignore-scripts
//   ../../../../node_modules/.bin/node run-claude.mjs 15-claude|16-claude
//
// Environment:
//   CLAUDE           the CLI to start (default: `claude` on PATH)
//   MODEL            default `haiku`
//   SETTING_SOURCES  the setting sources of the CLI, with `,` (default: `user`, as the
//                    earlier probe. With no source, the CLI of this machine answered
//                    "You've hit your individual spend limit".)
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { query } from "@anthropic-ai/claude-agent-sdk";

import { foldShape, printEvents, printRows, same, transcriptShape } from "./cases-15-fixtures.mjs";
import { STEP_RECORD, newRepository, reportSnapshots } from "./cases-16.mjs";
import { makeClaudeBackgroundProbe } from "./claude-background-probe-adapter.mjs";
import {
  EventType,
  check,
  countByType,
  defineHarness,
  fact,
  getLiveTurn,
  here,
  load,
  log,
  logIdOf,
  makeFold,
  openHost,
  readFeed,
  section,
  shapeOfModelMessages,
  short,
  sleep,
  temporaryFolder,
  versions,
  writeLog,
} from "./probe-setup.mjs";

const { BaseTextAdapter } = await load("ai", "./adapters");
const { SandboxCapability, getSandbox, defineSandbox, withSandbox, nodeHttpBridgeProvisioner } =
  await load("ai-sandbox");
const { translateSdkStream } = await load("ai-claude-code");
const { localProcessSandbox } = await load("ai-sandbox-local-process");
const { snapshots } = await load("ai-harness", "./plugins/coding");

const claudeProbe = makeClaudeBackgroundProbe({
  query,
  EventType,
  BaseTextAdapter,
  getLiveTurn,
  translateSdkStream,
  getSandbox,
  SandboxCapability,
  nodeHttpBridgeProvisioner,
});
const realClaude = process.env.CLAUDE ?? execFileSync("which", ["claude"], { encoding: "utf8" }).trim();
const cliVersion = execFileSync(realClaude, ["--version"], { encoding: "utf8" }).trim();
const sdkVersion = JSON.parse(
  readFileSync(join(here, "node_modules/@anthropic-ai/claude-agent-sdk/package.json"), "utf8"),
).version;

/**
 * The real Claude adapter in the work folder `work`, and a harness with it.
 * `calls` gets the options of each adapter call. `spawns` gets each start of
 * the CLI, with the Claude session id that it resumes.
 */
function claudeHarness({ name, work, plugins }) {
  const calls = [];
  const spawns = [];
  const adapter = claudeProbe({
    model: process.env.MODEL ?? "haiku",
    claudeExecutable: realClaude,
    cwd: work,
    permissionMode: "bypassPermissions",
    allowBypass: true,
    settingSources: (process.env.SETTING_SOURCES ?? "user").split(",").filter((source) => source !== ""),
    env: { DISABLE_AUTOUPDATER: "1" },
    wireLog: join(temporaryFolder("claude-wire"), "wire.log"),
    onSpawn: (spawned) => {
      spawns.push(spawned);
      log(`SPAWN the CLI pid=${spawned.pid}${spawned.resume ? ` resume=${spawned.resume}` : ""}`);
    },
  });
  const chatStream = adapter.chatStream.bind(adapter);
  adapter.chatStream = (options) => {
    calls.push(options);
    return chatStream(options);
  };
  const harness = defineHarness({
    name,
    adapter,
    middleware: [
      withSandbox(
        defineSandbox({
          id: name.replaceAll("/", "-"),
          provider: localProcessSandbox({ dir: work, passEnv: ["USER"] }),
        }),
      ),
    ],
    ...(plugins ? { plugins } : {}),
  });
  return { adapter, harness, calls, spawns };
}

async function turn(session, text) {
  log(`SEND ${text}`);
  const result = await session.send(text);
  await session.whenIdle();
  log(`REPLY ${short(result.text, 300)}`);
  return result.text;
}

// ---------------------------------------------------------------------------
// 15-claude: the main flow of case 15, one time, with the real CLI.
// ---------------------------------------------------------------------------
async function caseRevertClaude() {
  const work = newRepository("15-claude-work");
  const db = join(temporaryFolder("15-claude"), "threads.db");
  const threadId = "thread-15-claude";
  const logId = logIdOf({ logId: threadId });
  const { adapter, harness, calls, spawns } = claudeHarness({ name: "probe/case-15-claude", work });
  let opened = openHost(db);
  let session = await opened.host.open(harness, { threadId });

  section("1. Three turns with the real CLI");
  await turn(session, "Remember this for later: code word A is APRICOT. Reply with only the word: noted");
  await turn(session, "Remember this for later: code word B is BISON. Reply with only the word: noted");
  await turn(session, "Reply with only the word: ok");
  const transcript3 = await transcriptShape(session);
  fact("the transcript after turn 3", transcript3);
  const client = makeFold("hide-at-revert").applyAll(await readFeed(opened.host, harness, threadId, "0"));
  const cursor3 = String(client.cursors.at(-1));
  check(
    "the fold of the client is equal to the transcript after turn 3",
    same(foldShape(client), transcript3),
  );
  await sleep(300);
  const rows3 = opened.stores.rows(logId);
  fact("rows in the store after turn 3", { count: rows3.length, byType: countByType(rows3) });
  fact("the Claude session id of the thread, in the adapter", adapter.sessions.get(threadId));

  section("2. session.revert to the end of turn 1");
  // The last message before the user message of turn 2.
  const secondUser = transcript3.findIndex(([role], index) => role === "user" && index > 0);
  const target = transcript3[secondUser - 1][1];
  fact("the revert target", transcript3[secondUser - 1]);
  const receipt = await session.revert({ messageId: target });
  fact("the receipt of session.revert", receipt);
  await sleep(300);
  const rowsRevert = opened.stores.rows(logId);
  printRows("NEW ROWS in the store after the revert", rowsRevert.slice(rows3.length));
  check(
    "keepLogRecords 'all': each row of turn 1, 2 and 3 is in the store, with no change",
    same(rowsRevert.slice(0, rows3.length), rows3),
  );
  const transcriptReverted = await transcriptShape(session);
  check("session.transcript() has only the messages of turn 1", transcriptReverted.length === secondUser);
  const events = await readFeed(opened.host, harness, threadId, cursor3);
  printEvents(`EVENTS that the client gets after cursor ${cursor3}`, events);
  client.applyAll(events);
  check(
    "the client gets one event for the revert: CUSTOM harness.revert { messageId }",
    events.length === 1 &&
      events[0].event.name === "harness.revert" &&
      events[0].event.value.messageId === target,
  );
  check("the fold of the client is equal to the transcript", same(foldShape(client), transcriptReverted));
  fact("the adapter got a call at the revert", calls.length > 3);
  fact("the CLI process of the thread after the revert", {
    pid: adapter.connection(threadId)?.pid,
    spawns: spawns.length,
  });

  section("3. The fourth turn: the log is rewound, the native conversation is not");
  const rowsBefore4 = opened.stores.rows(logId).length;
  const reply = await turn(
    session,
    "List each code word that you know from this conversation. Reply with only the code words.",
  );
  const got = shapeOfModelMessages(calls[3].messages).map(([role, , text]) => [role, text]);
  fact("the messages that the adapter got for turn 4", got);
  check(
    "the adapter of turn 4 gets turn 1 and the new message, and no message of turn 2 or 3",
    got.length === secondUser + 1 && !JSON.stringify(got).includes("BISON"),
  );
  fact("the CLI starts of the thread (one process for the four turns means no native rewind)", spawns);
  check("the reply of the agent has code word A", /APRICOT/i.test(reply));
  check(
    "the reply of the agent STILL has code word B: session.revert did not rewind the native conversation",
    /BISON/i.test(reply),
    reply,
  );
  const transcript4 = await transcriptShape(session);
  fact("the transcript after turn 4", transcript4);
  await sleep(300);
  printRows(
    "NEW ROWS of the fourth turn, to the first event of the run",
    opened.stores.rows(logId).slice(rowsBefore4, rowsBefore4 + 12),
  );
  client.applyAll(await readFeed(opened.host, harness, threadId, String(client.cursors.at(-1))));
  check(
    "the fold of the client is equal to the transcript after turn 4",
    same(foldShape(client), transcript4),
  );
  const fresh = makeFold("hide-at-revert").applyAll(await readFeed(opened.host, harness, threadId, "0"));
  check(
    "the fold of a client from cursor 0 is equal to the transcript after turn 4",
    same(foldShape(fresh), transcript4),
  );
  check("the cursors only increase", fresh.isMonotonic());
  const rows4 = opened.stores.rows(logId);
  check("each row of the removed turns is still in the store", same(rows4.slice(0, rows3.length), rows3));
  fact("rows after turn 4", { count: rows4.length, byType: countByType(rows4) });

  section("4. A daemon restart: a new host on the same store file");
  await adapter.connection(threadId)?.close();
  await opened.close();
  opened = openHost(db);
  session = await opened.host.open(harness, { threadId });
  check(
    "after the restart, session.transcript() is the rewound conversation with turn 4",
    same(await transcriptShape(session), transcript4),
  );
  const restarted = makeFold("hide-at-revert").applyAll(await readFeed(opened.host, harness, threadId, "0"));
  check(
    "after the restart, the fold from cursor 0 is equal to the transcript",
    same(foldShape(restarted), transcript4),
  );
  await opened.close();
}

// ---------------------------------------------------------------------------
// 16-claude: snapshots() with the real CLI. The agent edits one file.
// ---------------------------------------------------------------------------
async function caseSnapshotsClaude() {
  const work = newRepository("16-claude-work");
  const dataDir = temporaryFolder("16-claude-snapshots");
  const db = join(temporaryFolder("16-claude"), "threads.db");
  const threadId = "thread-16-claude";
  const note = join(work, "note.txt");
  const { adapter, harness } = claudeHarness({
    name: "probe/case-16-claude",
    work,
    plugins: () => [snapshots({ root: work, dataDir })],
  });
  const opened = openHost(db);
  const session = await opened.host.open(harness, { threadId });

  section("1. One turn: the agent of the real CLI makes one file");
  await turn(
    session,
    "Use the Write tool to create the file note.txt in the current folder with the text hello. Then reply with only the word: done",
  );
  check("the file is in the work folder", existsSync(note));
  fact("the transcript", shapeOfModelMessages(await session.transcript()));
  const { steps, feed } = await reportSnapshots({ opened, harness, threadId, dataDir });
  fact(
    "the tools that the CLI ran",
    feed.flatMap(({ event }) => (event.type === "TOOL_CALL_START" ? [event.toolCallName] : [])),
  );
  check(`the log has NO ${STEP_RECORD} record`, steps.length === 0);
  fact("the plugin state in the snapshot of the session", session.snapshot().plugins);

  section("2. session.revert to the user message: does it restore the file?");
  const transcript = await session.transcript();
  const before = opened.stores.rows(logIdOf({ logId: threadId })).length;
  const receipt = await session.revert({ messageId: transcript[0].id });
  fact("session.revert", receipt);
  await sleep(300);
  printRows(
    "NEW ROWS in the store after the revert",
    opened.stores.rows(logIdOf({ logId: threadId })).slice(before),
  );
  check("the revert is accepted", receipt.status === "accepted");
  check("the file is STILL in the work folder: the revert restored no file", existsSync(note));
  fact("session.unrevert", await session.unrevert());
  await adapter.connection(threadId)?.close();
  await opened.close();
}

const cases = { "15-claude": caseRevertClaude, "16-claude": caseSnapshotsClaude };
const which = process.argv[2];
if (!cases[which]) {
  console.error(`Usage: run-claude.mjs ${Object.keys(cases).join("|")}`);
  process.exit(1);
}
log(
  `case ${which}, node ${process.version}, CLI ${cliVersion}, SDK ${sdkVersion}, model ${process.env.MODEL ?? "haiku"}, packages ${JSON.stringify(versions)}`,
);
try {
  await cases[which]();
} catch (error) {
  log("THE CASE FAILED WITH AN ERROR", error?.stack ?? String(error));
  check("the case ran to its end", false);
}
const passed = writeLog(which);
await sleep(500);
process.exit(passed ? 0 : 1);
