// PROTOTYPE (#1782), not for a pull request. The first case of each kind of
// the Harness test set: a steer, an approval request, and a background command.
import { existsSync } from "node:fs";
import { join } from "node:path";

import { type CaseBody, type CaseContext, type Mode, prompts, turnEnded, waitEvent } from "./cases-common";
import { LIGHT_MODEL } from "./cases-record";
import { alive, cogworkEvents, sleep } from "./client";

const T = "t-first";

/** The idle time of HT-5-01, so that "the process stays" needs a short wait only. */
export const HT5_IDLE_MS = 3000;
const BACKGROUND_SECONDS = 25;

const lightInputs = ({ harness, work }: CaseContext, permissionMode: Mode) => ({
  harness,
  cwd: work,
  permissionMode,
  model: LIGHT_MODEL[harness],
});

const replyText = (feed: ReadonlyArray<any>) =>
  feed
    .filter((item) => item.event?.type === "TEXT_MESSAGE_CONTENT")
    .map((item) => item.event.delta)
    .join("");

const countOf = (feed: ReadonlyArray<any>, type: string) => feed.filter((item) => item.event?.type === type).length;

const release = async ({ daemon }: CaseContext, reason: string) => {
  await daemon.call("release", { threadId: T, reason });
  await daemon.waitView(T, "no live Session", (view) => view === null, 20_000);
};

/** HT-2-01. A steer during a tool call joins the same turn: one process, one turn. The Harness reports that it took the steer. */
export const ht2_01: CaseBody = async (context) => {
  const { daemon, check } = context;
  const receipt = await daemon.call("send", {
    threadId: T,
    text: prompts.sleepThenReply(8, "ALPHA"),
    inputs: lightInputs(context, "bypassPermissions"),
  });
  await waitEvent(daemon, T, "cogwork.tool.started");
  const steer = await daemon.call("steer", {
    threadId: T,
    text: "A change: when the command ends, do not reply with ALPHA. Reply with exactly one word: BRAVO.",
  });
  check("the Harness reports that it took the steer", steer.taken === true, steer);
  const ended = await daemon.waitView(T, "turn ended", turnEnded);
  const feed = await daemon.feed(T);
  const events = cogworkEvents(feed).map((event) => event.name);
  check("one process", ended.process?.pid === receipt.pid && events.filter((name) => name === "cogwork.harness.process.started").length === 1);
  check("one turn", countOf(feed, "RUN_STARTED") === 1 && countOf(feed, "RUN_FINISHED") === 1, {
    started: countOf(feed, "RUN_STARTED"),
    finished: countOf(feed, "RUN_FINISHED"),
  });
  check("the log has the steer events in order", events.indexOf("cogwork.steer.sent") < events.indexOf("cogwork.steer.taken"), events);
  check("the reply is the word of the steer", /\bBRAVO\b/.test(replyText(feed)), replyText(feed).slice(0, 200));
  await release(context, "ht2-01");
};

/** HT-4-01. An approval request in a turn: the turn waits, and the action runs only after Approve. */
export const ht4_01: CaseBody = async (context) => {
  const { daemon, check, work, onRealHarness } = context;
  const file = join(work, "ht4.txt");
  const receipt = await daemon.call("send", {
    threadId: T,
    text: prompts.touch("ht4.txt"),
    inputs: lightInputs(context, "default"),
  });
  const asking = await daemon.waitView(T, "a request in the turn", (view) => view?.requests.length > 0, 90_000);
  const [request] = asking.requests;
  const isTheCommand = request.kind === "approval" && /touch ht4\.txt/.test(request.message);
  check("the request is an approval of the command, in the turn", isTheCommand && request.origin === "turn", request);
  check("the turn is open", asking.turn !== null && asking.activity === "waiting for a person", asking.activity);
  check("the process is alive", alive(receipt.pid));
  const waiting = cogworkEvents(await daemon.feed(T)).map((event) => event.name);
  check("the log has the request event", waiting.includes("cogwork.request.opened"), waiting);
  check("the action is not done", !waiting.includes("cogwork.tool.ended") && !existsSync(file), waiting);
  await daemon.call("answer", { threadId: T, requestId: request.id, answer: { approved: isTheCommand } });
  await daemon.waitView(T, "turn ended", turnEnded, 90_000);
  const after = cogworkEvents(await daemon.feed(T));
  const ended = after.find((event) => event.name === "cogwork.request.ended");
  check("the log has the answer event", ended?.value?.reason === "answered", ended?.value);
  const tool = after.find((event) => event.name === "cogwork.tool.ended");
  check("the action is done", tool?.value?.ok === true, tool?.value);
  if (onRealHarness) check("the real Harness made the file", existsSync(file));
  await release(context, "ht4-01");
};

/** HT-5-01. A background command stays after its turn: one `command` item, the thread is idle, the process stays, and an event between turns goes to the log. */
export const ht5_01: CaseBody = async (context) => {
  const { daemon, check, harness, mark } = context;
  const receipt = await daemon.call("send", {
    threadId: T,
    text: prompts.background(harness, BACKGROUND_SECONDS, "ht5"),
    inputs: lightInputs(context, "bypassPermissions"),
  });
  const held = await daemon.waitView(
    T,
    "turn ended with background work",
    (view) => turnEnded(view) && view.background.length > 0,
    90_000,
  );
  check("the list has one command item", held.background.length === 1 && held.background[0].kind === "command", held.background);
  check("the thread is idle, with no mark", held.activity === "idle" && held.background[0]?.holdsThread === false, held.activity);
  await sleep(HT5_IDLE_MS + 1500);
  const later = await daemon.view(T);
  check("the process stays after the idle time", later?.process?.pid === receipt.pid && alive(receipt.pid), later?.hold);
  mark("the-command-still-runs");
  await daemon.waitView(T, "background work ended", (view) => view !== null && view.background.length === 0, 60_000);
  await daemon.waitView(T, "the process stopped after the idle time", (view) => view === null, 40_000);
  const feed = await daemon.feed(T);
  const turnEnd = feed.findIndex((item) => item.event?.type === "RUN_FINISHED");
  const afterTurn = cogworkEvents(feed.slice(turnEnd + 1));
  const ended = afterTurn.find((event) => event.name === "cogwork.background.ended");
  check("the end of the item is in the log after the turn, with a cursor", turnEnd >= 0 && ended?.cursor !== undefined, ended);
};
