import {
  type CaseBody,
  type CaseContext,
  logRecords,
  prompts,
  summarizeRecords,
  turnEnded,
} from "./cases-common";
// PROTOTYPE (#1735), not for a pull request. Cases 16 to 21: a daemon stop and
// the next start.
import { alive, descendants, sleep } from "./client";

const T = "t-1";

const takenIn = async (context: CaseContext) =>
  (await context.daemon.feed(T, 800)).some((item) => item.event?.name === "cogwork.input.taken");

const waitTaken = async (context: CaseContext) => {
  const end = Date.now() + 90_000;
  while (Date.now() < end) {
    if (await takenIn(context)) return;
    await sleep(500);
  }
  throw new Error("the Harness did not take the input");
};

const sigterm = async (context: CaseContext) => {
  const started = Date.now();
  context.daemon.signal("SIGTERM");
  const exit = await context.daemon.exited;
  context.log.note("daemon stopped", { ...exit, ms: Date.now() - started });
  return Date.now() - started;
};

const customs = (records: Array<Record<string, any>>, name: string) =>
  records
    .filter((record) => record.type === "harness.event" && record.event?.name === name)
    .map((record) => record.event.value);

/** 16 and 17. SIGTERM of the daemon during a turn; the next start continues the turn. */
export const case16: CaseBody = async (context) => {
  const { inputs, check, data, facts } = context;
  const receipt = await context.daemon.call("send", {
    threadId: T,
    text: prompts.sleepThenReply(20, "DONE"),
    inputs: inputs("bypassPermissions"),
  });
  await waitTaken(context);
  await sleep(4000);
  facts.stopMs = await sigterm(context);
  const before = logRecords(data, T);
  const settled = before.filter(
    (record) => record.type === "harness.input.settled" && record.inputId === receipt.inputId,
  );
  check("16: the turn has no settlement", settled.length === 0, settled);
  check(
    "16: no cancel in the log",
    !/cancel|aborted/i.test(JSON.stringify(before.filter((record) => record.type !== "harness.event"))),
  );
  check("16: the Harness process ended", !alive(receipt.pid));
  const daemon = await context.restart();
  const booted = await daemon.booted;
  facts.boot = booted.report;
  await daemon.waitView(T, "17: the turn continued and ended", turnEnded, 120_000);
  await daemon.stop();
  const after = logRecords(data, T);
  facts.records = summarizeRecords(after);
  const inputsSent = customs(after, "cogwork.harness.input");
  check(
    "17: the continuation message went to the Harness",
    inputsSent.length === 2 && inputsSent[1].continuation === true,
    inputsSent,
  );
  const runs = after.filter(
    (record) => record.type === "harness.run.node" && record.inputId === receipt.inputId,
  );
  const settledAfter = after.filter(
    (record) => record.type === "harness.input.settled" && record.inputId === receipt.inputId,
  );
  check(
    "17: one turn with two operations",
    runs.length === 2 &&
      settledAfter.length === 1 &&
      customs(after, "harness.operation.resumed").length === 1,
    { runs: runs.map((record) => record.runId), settled: settledAfter.map((record) => record.outcome) },
  );
  check("17: the boot wrote the event of PO-40", JSON.stringify(after).includes("the daemon stopped"));
};

/** 18. The daemon stops before the Harness takes the input: the first input goes again. */
export const case18: CaseBody = async (context) => {
  const { inputs, check, data, facts } = context;
  await context.daemon.call("send", {
    threadId: T,
    text: "Do not run any command. Reply with exactly one word: FIRSTMESSAGE.",
    inputs: inputs("bypassPermissions"),
  });
  await sleep(4000);
  check("the Harness did not take the input yet", !(await takenIn(context)));
  await sigterm(context);
  const daemon = await context.restart({ PROTOTYPE_HOLD_INPUT_MS: "0" });
  await daemon.waitView(T, "the turn ran on the new process", turnEnded, 120_000);
  const feed = await daemon.feed(T);
  const text = feed
    .filter((item) => item.event?.type === "TEXT_MESSAGE_CONTENT")
    .map((item) => item.event.delta)
    .join(" ");
  await daemon.stop();
  const records = logRecords(data, T);
  const sent = customs(records, "cogwork.harness.input");
  facts.sent = sent;
  check(
    "the first input went again, not the continuation",
    sent.length === 1 && sent[0].continuation === false,
    sent,
  );
  check("the agent answered the first message", /FIRSTMESSAGE/.test(text), text);
};

/** 19. A thread that is archived does not continue. */
export const case19: CaseBody = async (context) => {
  const { inputs, check, data, facts } = context;
  const receipt = await context.daemon.call("send", {
    threadId: T,
    text: prompts.sleepThenReply(30, "DONE"),
    inputs: inputs("bypassPermissions"),
  });
  await waitTaken(context);
  await context.daemon.call("markArchived", { threadId: T });
  await sigterm(context);
  const daemon = await context.restart();
  facts.boot = (await daemon.booted).report;
  await sleep(8000);
  check("no live Session", (await daemon.view(T)) === null);
  await daemon.stop();
  const records = logRecords(data, T);
  const settled = records.filter(
    (record) => record.type === "harness.input.settled" && record.inputId === receipt.inputId,
  );
  facts.settled = settled;
  check("one input went to the Harness", customs(records, "cogwork.harness.input").length === 1);
  check(
    "the turn was settled and not run again",
    settled.length === 1 && JSON.stringify(settled).includes("does not continue"),
    settled,
  );
};

/** 20. Three continuations in a row, each less than 5 minutes after the one before: the thread stops. */
export const case20: CaseBody = async (context) => {
  const { inputs, check, data, facts } = context;
  await context.daemon.call("send", {
    threadId: T,
    text: prompts.sleepThenReply(40, "DONE"),
    inputs: inputs("bypassPermissions"),
  });
  await waitTaken(context);
  await sleep(2000);
  await sigterm(context);
  for (let restart = 1; restart <= 3; restart++) {
    const daemon = await context.restart({ PROTOTYPE_HOLD_INPUT_MS: "60000" });
    await daemon.waitView(T, `continuation ${restart} runs`, (view) => view?.turn !== null, 60_000);
    await sleep(1500);
    await sigterm(context);
  }
  const daemon = await context.restart({ PROTOTYPE_HOLD_INPUT_MS: "60000" });
  facts.boot = (await daemon.booted).report;
  await sleep(6000);
  const view = await daemon.view(T);
  facts.view = view;
  await daemon.stop();
  const records = logRecords(data, T);
  facts.records = summarizeRecords(records);
  const settled = records.filter((record) => record.type === "harness.input.settled");
  check(
    "the thread stopped at the fourth continuation",
    JSON.stringify(settled).includes("continuation_limit"),
    settled,
  );
  check("no turn runs", view === null || view.turn === null, view);
};

/** 21. SIGKILL of the daemon during a turn with a background command. */
export const case21: CaseBody = async (context) => {
  const { inputs, check, harness, facts } = context;
  const first = await context.daemon.call("send", {
    threadId: T,
    text: prompts.background(harness, 120, "c21"),
    inputs: inputs("bypassPermissions"),
  });
  await context.daemon.waitView(
    T,
    "background work runs",
    (view) => turnEnded(view) && view.background.length > 0,
    90_000,
  );
  await context.daemon.call("send", {
    threadId: T,
    text: prompts.sleepThenReply(30, "DONE"),
    inputs: inputs("bypassPermissions"),
  });
  await context.daemon.waitView(T, "turn 2 runs", (view) => view?.turn !== null, 30_000);
  await sleep(5000);
  const tree = [{ pid: first.pid, command: "the Harness process" }, ...descendants(first.pid)];
  facts.tree = tree.map((row) => `${row.pid} ${row.command.slice(0, 70)}`);
  context.daemon.signal("SIGKILL");
  await context.daemon.exited;
  await sleep(2000);
  facts.aliveAfterKill = tree
    .filter((row) => alive(row.pid))
    .map((row) => `${row.pid} ${row.command.slice(0, 70)}`);
  const restarted = Date.now();
  const daemon = await context.restart();
  facts.boot = (await daemon.booted).report;
  await daemon.waitView(T, "the turn runs on the new host", (view) => view?.turn !== null, 60_000);
  facts.takeMs = Date.now() - restarted;
  facts.aliveAfterBoot = tree.filter((row) => alive(row.pid)).map((row) => row.pid);
  check(
    "no process of the old daemon is alive",
    (facts.aliveAfterBoot as Array<number>).length === 0,
    facts.aliveAfterBoot,
  );
  check("the new host took the log with no wait", Number(facts.takeMs) < 20_000, facts.takeMs);
  await daemon.waitView(T, "the turn ended", turnEnded, 120_000);
};
