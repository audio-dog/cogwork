// PROTOTYPE, not for a pull request. Case 16 with the scripted adapters: the
// `snapshots()` plugin of `@tanstack/ai-harness` (`@tanstack/ai-harness/plugins/coding`).
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import {
  check,
  defineHarness,
  describeRow,
  fact,
  load,
  log,
  logIdOf,
  openHost,
  readFeed,
  scriptedExternalAdapter,
  scriptedModelAdapter,
  section,
  shapeOfModelMessages,
  short,
  sleep,
  temporaryFolder,
  toolDefinition,
} from "./probe-setup.mjs";

const { snapshots } = await load("ai-harness", "./plugins/coding");

export const STEP_RECORD = "tanstack/snapshots:step";

/** A new Git repository in a temporary folder, with one commit. */
export function newRepository(prefix) {
  const work = temporaryFolder(prefix);
  const git = (...args) => execFileSync("git", args, { cwd: work, encoding: "utf8" });
  git("init", "-q");
  writeFileSync(join(work, "README.md"), "# probe\n");
  git("add", "-A");
  git("-c", "user.name=probe", "-c", "user.email=probe@example.com", "commit", "-q", "-m", "first");
  return work;
}

/** What the log and the feed hold of the snapshots plugin after a turn. */
export async function reportSnapshots({ opened, harness, threadId, dataDir }) {
  await sleep(300);
  const rows = opened.stores.rows(logIdOf({ logId: threadId }));
  const steps = rows.filter(({ record }) => record.type === STEP_RECORD);
  log(`ROWS of type ${STEP_RECORD}: ${steps.length}`);
  for (const row of steps) log(`  ${describeRow(row)}`);
  const pluginRows = rows.filter(
    ({ record }) => record.type.startsWith("tanstack/") || record.type === "harness.plugin.state",
  );
  log(`ROWS of the plugins (type tanstack/* or harness.plugin.state): ${pluginRows.length}`);
  for (const row of pluginRows) log(`  ${describeRow(row)}`);
  const feed = await readFeed(opened.host, harness, threadId, "0");
  const pluginEvents = feed.filter(
    ({ event }) => event.type === "CUSTOM" && /snapshots|file|plugin/i.test(String(event.name)),
  );
  log(`EVENTS of the plugins on the feed: ${pluginEvents.length}`);
  for (const { cursor, event } of pluginEvents)
    log(`  cursor ${cursor} ${event.name} ${short(event.value, 300)}`);
  const toolEvents = feed
    .filter(({ event }) => event.type.startsWith("TOOL_CALL"))
    .map(({ event }) => event.type);
  fact("the tool events on the feed", toolEvents);
  fact("the shadow repositories in dataDir", existsSync(dataDir) ? readdirSync(dataDir) : "no folder");
  return { steps, rows, feed };
}

// ---------------------------------------------------------------------------
// 16-scripted: the scripted external-style adapter "edits" one file.
// ---------------------------------------------------------------------------
export async function caseSnapshotsScripted() {
  const work = newRepository("16-scripted-work");
  const dataDir = temporaryFolder("16-scripted-snapshots");
  const db = join(temporaryFolder("16-scripted"), "threads.db");
  const threadId = "thread-16-scripted";
  const note = join(work, "note.txt");
  const calls = [];
  const harness = defineHarness({
    name: "probe/case-16-scripted",
    adapter: scriptedExternalAdapter(
      (_options, call) =>
        call === 0
          ? {
              text: "Done. I made note.txt.",
              tools: [
                {
                  name: "Write",
                  input: { file_path: note, content: "hello\n" },
                  output: "File created",
                  // The "CLI" writes the file itself, as an external Harness does.
                  effect: () => writeFileSync(note, "hello\n"),
                },
              ],
            }
          : { text: `Reply ${call + 1}.` },
      calls,
    ),
    plugins: () => [snapshots({ root: work, dataDir })],
  });
  const opened = openHost(db);
  const session = await opened.host.open(harness, { threadId });

  section("1. One turn: the external-style adapter changes one file");
  await session.send("Make the file note.txt with the text hello.");
  await session.whenIdle();
  check("the file is in the work folder", existsSync(note));
  fact("the transcript", shapeOfModelMessages(await session.transcript()));
  const { steps } = await reportSnapshots({ opened, harness, threadId, dataDir });
  check(`the log has NO ${STEP_RECORD} record`, steps.length === 0);
  fact("the plugin state in the snapshot of the session", session.snapshot().plugins);

  section("2. session.revert to the user message: does it restore the file?");
  const transcript = await session.transcript();
  const before = opened.stores.rows(logIdOf({ logId: threadId })).length;
  const receipt = await session.revert({ messageId: transcript[0].id });
  fact("session.revert", receipt);
  await sleep(300);
  for (const row of opened.stores.rows(logIdOf({ logId: threadId })).slice(before))
    log(`  ${describeRow(row)}`);
  check("the revert is accepted", receipt.status === "accepted");
  check("the file is STILL in the work folder: the revert restored no file", existsSync(note));
  fact("session.unrevert", await session.unrevert());

  section("3. The /undo command of the plugin");
  const undo = await session.runCommand({ name: "undo" }).then(
    (result) => result,
    (error) => `threw: ${error.message}`,
  );
  fact("the result of /undo", short(undo, 300));
  fact("the transcript after /undo", shapeOfModelMessages(await session.transcript()));
  check("the file is STILL in the work folder after /undo", existsSync(note));
  await opened.close();
}

// ---------------------------------------------------------------------------
// 16-control: a model-provider style adapter. `chat()` runs the tool itself.
// ---------------------------------------------------------------------------
export async function caseSnapshotsControl() {
  const work = newRepository("16-control-work");
  const dataDir = temporaryFolder("16-control-snapshots");
  const db = join(temporaryFolder("16-control"), "threads.db");
  const threadId = "thread-16-control";
  const note = join(work, "note.txt");
  const calls = [];
  // A tool that the session runs. It is not a workspace tool of the package.
  const writeNote = toolDefinition({
    name: "write_note",
    description: "Write note.txt",
    inputSchema: { type: "object", properties: {} },
  }).server(async () => {
    writeFileSync(note, "hello\n");
    return { ok: true };
  });
  const harness = defineHarness({
    name: "probe/case-16-control",
    adapter: scriptedModelAdapter(
      (_options, call) =>
        call === 0 ? { toolCalls: [{ name: "write_note", input: {} }] } : { text: `Done ${call}.` },
      calls,
    ),
    tools: [writeNote],
    plugins: () => [snapshots({ root: work, dataDir })],
  });
  const opened = openHost(db);
  const session = await opened.host.open(harness, { threadId });

  section("1. One turn: the model calls a tool, and chat() runs it (a tool phase)");
  await session.send("Make the file note.txt with the text hello.");
  await session.whenIdle();
  fact("model calls in the turn", calls.length);
  check("the file is in the work folder", existsSync(note));
  fact("the transcript", shapeOfModelMessages(await session.transcript()));
  const { steps } = await reportSnapshots({ opened, harness, threadId, dataDir });
  check(
    `the log has one ${STEP_RECORD} record with note.txt`,
    steps.length === 1 && steps[0].record.files.includes("note.txt"),
  );

  section("2. session.revert to the user message: does it restore the file?");
  const transcript = await session.transcript();
  const before = opened.stores.rows(logIdOf({ logId: threadId })).length;
  const receipt = await session.revert({ messageId: transcript[0].id });
  fact("session.revert", receipt);
  await sleep(300);
  for (const row of opened.stores.rows(logIdOf({ logId: threadId })).slice(before))
    log(`  ${describeRow(row)}`);
  check("the revert removed the file: it used the snapshots", !existsSync(note));
  fact("session.unrevert", await session.unrevert());
  check("the unrevert brought the file back", existsSync(note));
  await opened.close();
}
