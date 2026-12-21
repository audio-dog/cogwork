// PROTOTYPE (#1735), not for a pull request. What each case of the runner uses.
import { appendFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { CaseLog, cogworkEvents, Daemon, newCursorFolders, newDataFolder, newWorkFolder, sleep } from "./client";
import { recordingFor } from "./recordings";

export type Harness = "codex" | "claude" | "cursor";
export type Mode = "default" | "plan" | "bypassPermissions";
export type Result = "passed" | "failed" | "partial" | "not run";

export interface CaseContext {
  readonly harness: Harness;
  readonly name: string;
  readonly log: CaseLog;
  readonly work: string;
  readonly data: string;
  daemon: Daemon;
  readonly inputs: (mode?: Mode) => Record<string, unknown>;
  /** Start a new daemon on the same Data folder. */
  readonly restart: (env?: Record<string, string>) => Promise<Daemon>;
  readonly facts: Record<string, unknown>;
  /** False in a replay: a check of what only the real Harness does (a file, a process of a command) reads this. */
  readonly onRealHarness: boolean;
  /**
   * A point that the Harness must not pass before the case reaches it (TS-20). A live run writes the
   * point into the Recording. In a replay, the fake waits at the point until the case reaches it.
   */
  readonly mark: (name: string) => void;
  readonly check: (label: string, ok: boolean, value?: unknown) => boolean;
}

export type CaseBody = (context: CaseContext) => Promise<void>;

const BACKGROUND_RULES =
  "Use your exec_command tool with a yield time of 1000 ms, so that the command still runs when the tool call returns. Do not use nohup or `&`. Do not wait for the command, do not poll it, do not write to it, and do not stop it.";

const BACKGROUND_PROMPTS: Record<Harness, (seconds: number, tag: string) => string> = {
  codex: (seconds, tag) =>
    `Start the shell command \`sleep ${seconds}.1; echo done-${tag}\` one time. ${BACKGROUND_RULES} Then reply with exactly one word: STARTED.`,
  claude: (seconds, tag) =>
    `Run the shell command \`sleep ${seconds}; echo done-${tag}\` with the Bash tool, with run_in_background set to true. Then reply with exactly one word: STARTED. Do not wait for the command.`,
  cursor: (seconds, tag) =>
    `Run the shell command \`sleep ${seconds}; echo done-${tag}\` with your shell tool, in the background, so that the tool call returns at once and the command still runs. Do not use nohup or \`&\`. Then reply with exactly one word: STARTED. Do not wait for the command.`,
};

export const prompts = {
  word: (word: string) =>
    `Do not run any command and do not use any tool. Reply with exactly one word: ${word}.`,
  background: (harness: Harness, seconds: number, tag: string) => BACKGROUND_PROMPTS[harness](seconds, tag),
  touch: (file: string) =>
    `Run the shell command \`touch ${file}\` one time. Then reply with exactly one word: DONE.`,
  sleepThenReply: (seconds: number, word: string) =>
    `Run the shell command \`sleep ${seconds}\` one time in the foreground and wait until it ends. Then reply with exactly one word: ${word}.`,
  subagentAsks: (harness: Harness, file: string) =>
    harness === "codex"
      ? `Use your spawn_agent tool one time to start a sub-agent with this task: "Run the shell command \`sleep 10\` and wait until it finishes. Then, with a second, separate shell command, run \`touch ${file}\`. Then reply with exactly: SUBDONE". Do not wait for the sub-agent: do not call wait_agent, and do not close the sub-agent. Then reply with exactly one word: STARTED.`
      : `Start one subagent with the Agent tool (subagent_type "general-purpose", run_in_background true). Its prompt: "Run the shell command \`sleep 10\` and then run the shell command \`touch ${file}\` and then reply DONE." Then reply with exactly one word: STARTED. Do not wait for the subagent.`,
};

export const turnEnded = (view: any) => view !== null && view.turn === null;

export const waitEvent = async (daemon: Daemon, threadId: string, name: string, timeoutMs = 90_000) => {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const found = cogworkEvents(await daemon.feed(threadId, 400)).find((event) => event.name === name);
    if (found) {
      daemon.log.note(`event: ${name}`, found.value);
      return found;
    }
  }
  throw new Error(`timeout: event ${name}`);
};

export const eventsNamed = async (daemon: Daemon, threadId: string, name: string) =>
  cogworkEvents(await daemon.feed(threadId)).filter((event) => event.name === name);

/** The raw records of the log of a thread, read while no daemon runs. */
export const logRecords = (data: string, threadId: string): Array<Record<string, any>> => {
  const path = join(data, "control.db");
  if (!existsSync(path)) return [];
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    return db
      .prepare("SELECT seq, record FROM thread_log_records WHERE log_id = ? ORDER BY seq")
      .all(`:${threadId}`)
      .map((row: any) => ({
        seq: row.seq as number,
        ...(JSON.parse(row.record as string) as Record<string, any>),
      }));
  } finally {
    db.close();
  }
};

const threadsOf = (data: string) => {
  const db = new DatabaseSync(join(data, "control.db"), { readOnly: true });
  try {
    return new Set(db.prepare("SELECT DISTINCT log_id FROM thread_log_records").all().map((row: any) => String(row.log_id).replace(/^:/, "")));
  } finally {
    db.close();
  }
};

export const summarizeRecords = (records: Array<Record<string, any>>) =>
  records
    .filter((record) => record.type !== "harness.event" || record.event?.type === "CUSTOM")
    .map((record) =>
      record.type === "harness.event"
        ? `${record.seq} event ${record.event.name}`
        : `${record.seq} ${record.type} ${JSON.stringify({
            inputId: record.inputId?.slice?.(0, 8),
            runId: record.runId ?? record.operationId,
            status: record.status ?? record.outcome ?? record.patch?.status ?? record.run?.status,
            resumedFrom: record.resumedFrom,
            reason: record.reason,
          })}`,
    );

const runMode = () =>
  [
    ["HARNESS_RECORD", "live"],
    ["HARNESS_REPLAY", "replay"],
  ].find(([variable]) => process.env[variable] === "1")?.[1] ?? "plain";

const gitWorkFolder = (label: string) => ({ work: newWorkFolder(label), env: {}, remove: () => undefined });

const caseFolders: Record<
  Harness,
  (label: string) => { work: string; env: Record<string, string>; remove: () => void }
> = {
  codex: gitWorkFolder,
  claude: gitWorkFolder,
  cursor: (label) => {
    const { work, state, remove } = newCursorFolders(label);
    return { work, env: { COGWORK_CURSOR_STATE: state }, remove };
  },
};

export const runCase = async (
  harness: Harness,
  name: string,
  body: CaseBody,
  caseEnv: Record<string, string> = {},
) => {
  const recording = recordingFor(harness, name);
  const folders = caseFolders[harness](`${harness}-${name}`);
  const env = { ...caseEnv, ...recording.env, ...folders.env };
  const log = new CaseLog(join(import.meta.dirname, "out", `${harness}-${name}.log`));
  appendFileSync(log.path, `\n===== ${new Date().toISOString()} ${harness} ${name}\n`);
  const data = newDataFolder(`${harness}-${name}`);
  const { work } = folders;
  const facts: Record<string, unknown> = {};
  const checks: Array<{ label: string; ok: boolean }> = [];
  const start = (extra: Record<string, string> = {}) => {
    const daemon = Daemon.start(data, log, { PROTOTYPE_IDLE_MS: "120000", ...env, ...extra });
    return daemon.booted.then(() => daemon);
  };
  const context: CaseContext = {
    harness,
    name,
    log,
    work,
    data,
    daemon: await start(),
    inputs: (mode = "default") => ({
      harness,
      cwd: work,
      permissionMode: mode,
      ...(harness === "claude" ? { model: "haiku" } : {}),
    }),
    restart: async (extra) => {
      context.daemon = await start(extra);
      return context.daemon;
    },
    facts,
    onRealHarness: process.env.HARNESS_REPLAY !== "1",
    mark: (mark) => {
      log.note(`mark: ${mark}`);
      recording.mark(mark);
    },
    check: (label, ok, value) => {
      checks.push({ label, ok });
      log.note(`${ok ? "CHECK ok" : "CHECK FAILED"}: ${label}`, value);
      return ok;
    },
  };
  let error: string | undefined;
  try {
    await body(context);
    // The order of the Cogwork events of the log, so that a live run and its replay can be compared.
    facts.eventOrder = await Promise.all(
      [...threadsOf(data)].map(async (threadId) => [threadId, cogworkEvents(await context.daemon.feed(threadId)).map((event) => event.name)]),
    );
  } catch (caught) {
    error = caught instanceof Error ? caught.message : String(caught);
    log.note("ERROR", error);
  }
  await context.daemon.stop().catch(() => undefined);
  await sleep(500);
  folders.remove();
  const passedBeforeReplayCheck = error === undefined && checks.every((check) => check.ok);
  const recorded = recording.finish(passedBeforeReplayCheck);
  log.note("recording", recorded);
  if (recorded && "replayed" in recorded)
    context.check(
      "the replay is strict to its end",
      recorded.replayed.length > 0 && recorded.replayed.every((line) => line.result === "replayed"),
      recorded.replayed,
    );
  const result: Result = error
    ? "failed"
    : checks.every((check) => check.ok)
      ? "passed"
      : checks.some((check) => check.ok)
        ? "partial"
        : "failed";
  const line = { harness, case: name, mode: runMode(), result, error, checks, facts, data, work };
  appendFileSync(join(import.meta.dirname, "out", "results.jsonl"), `${JSON.stringify(line)}\n`);
  log.note(`RESULT ${result}`, {
    checks: checks.length,
    failed: checks.filter((check) => !check.ok).map((check) => check.label),
  });
  return line;
};
