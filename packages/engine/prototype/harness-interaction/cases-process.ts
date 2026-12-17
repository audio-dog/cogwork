// PROTOTYPE (#1735), not for a pull request. Cases 1 to 7: the process.
import { existsSync } from "node:fs";
import { join } from "node:path";

import { type CaseBody, eventsNamed, prompts, turnEnded } from "./cases-common";
import { alive, descendants, sleep } from "./client";

const T = "t-1";

/** 1. Two turns of one thread use one process; the true exit code. */
export const case1: CaseBody = async ({ daemon, inputs, check, facts }) => {
  const first = await daemon.call("send", { threadId: T, text: prompts.word("ONE"), inputs: inputs() });
  await daemon.waitView(T, "turn 1 ended", turnEnded);
  const second = await daemon.call("send", { threadId: T, text: prompts.word("TWO"), inputs: inputs() });
  await daemon.waitView(T, "turn 2 ended", turnEnded);
  check("two turns, one pid", first.pid === second.pid, { first: first.pid, second: second.pid });
  await daemon.call("release", { threadId: T, reason: "case 1" });
  await daemon.waitView(T, "no live Session", (view) => view === null, 20_000);
  const [ended] = await eventsNamed(daemon, T, "cogwork.harness.process.ended");
  facts.ended = ended?.value;
  check("the event has the true exit", ended?.value?.exit?._tag !== undefined, ended?.value?.exit);
  check("the process is gone", !alive(first.pid));
};

/** 2. One adapter object; two threads run turns at the same time on their own processes. */
export const case2: CaseBody = async ({ daemon, inputs, check, harness }) => {
  const text = prompts.sleepThenReply(6, "DONE");
  const mode = harness === "codex" ? "bypassPermissions" : "bypassPermissions";
  const [a, b] = await Promise.all([
    daemon.call("send", { threadId: "t-a", text, inputs: inputs(mode) }),
    daemon.call("send", { threadId: "t-b", text, inputs: inputs(mode) }),
  ]);
  await sleep(2500);
  const [viewA, viewB] = await Promise.all([daemon.view("t-a"), daemon.view("t-b")]);
  check("two processes", a.pid !== b.pid, { a: a.pid, b: b.pid });
  check("both turns run at one time", viewA?.turn !== null && viewB?.turn !== null);
  await daemon.waitView("t-a", "A ended", turnEnded);
  await daemon.waitView("t-b", "B ended", turnEnded);
};

/** 3. The idle time stops the process; the next turn resumes the Session on a new process. */
export const case3: CaseBody = async ({ daemon, inputs, check, facts }) => {
  const first = await daemon.call("send", {
    threadId: T,
    text: "Remember the word ZEBRA. Do not run any command. Reply with exactly one word: OK.",
    inputs: inputs(),
  });
  await daemon.waitView(T, "turn 1 ended", turnEnded);
  const stoppedAt = Date.now();
  await daemon.waitView(T, "the process stopped after the idle time", (view) => view === null, 30_000);
  facts.idleStopMs = Date.now() - stoppedAt;
  const second = await daemon.call("send", {
    threadId: T,
    text: "What word did I ask you to remember? Do not run any command. Reply with that word only.",
    inputs: inputs(),
  });
  await daemon.waitView(T, "turn 2 ended", turnEnded);
  const feed = await daemon.feed(T);
  const text = feed
    .filter((item) => item.event?.type === "TEXT_MESSAGE_CONTENT")
    .map((item) => item.event.delta)
    .join(" ");
  const started = (await eventsNamed(daemon, T, "cogwork.harness.process.started")).map(
    (event) => event.value,
  );
  const ended = (await eventsNamed(daemon, T, "cogwork.harness.process.ended")).map((event) => event.value);
  facts.started = started;
  check("a new process", first.pid !== second.pid, { first: first.pid, second: second.pid });
  check("the end reason is idle", ended[0]?.reason === "idle", ended[0]);
  check("the new process resumed the Session", typeof started[1]?.resumed === "string", started[1]);
  check("the agent knows the word", /ZEBRA/i.test(text), text.slice(-200));
};

/** 4 and 7. A background command keeps the process with no mark; the thread is idle; events between turns go to the log. */
export const case4: CaseBody = async ({ daemon, inputs, check, harness, facts }) => {
  const receipt = await daemon.call("send", {
    threadId: T,
    text: prompts.background(harness, 25, "c4"),
    inputs: inputs("bypassPermissions"),
  });
  await daemon.waitView(
    T,
    "turn ended with background work",
    (view) => turnEnded(view) && view.background.length > 0,
    90_000,
  );
  const held = await daemon.view(T);
  check("the thread is idle", held.activity === "idle", held.activity);
  check("the process is kept", held.hold === "keep", held.hold);
  await sleep(10_000);
  const later = await daemon.view(T);
  check("the process stays after the idle time", later?.process?.pid === receipt.pid && alive(receipt.pid));
  await daemon.waitView(
    T,
    "background work ended",
    (view) => view !== null && view.background.length === 0,
    60_000,
  );
  await daemon.waitView(T, "the process stopped after the idle time", (view) => view === null, 40_000);
  const ended = await eventsNamed(daemon, T, "cogwork.background.ended");
  const between = await eventsNamed(daemon, T, "cogwork.between-turns");
  facts.backgroundEnded = ended.map((event) => ({ cursor: event.cursor, value: event.value }));
  facts.betweenTurns = between
    .slice(0, 6)
    .map((event) => ({ cursor: event.cursor, method: event.value?.method }));
  check(
    "7: the end of the item is in the log with a cursor",
    ended.length > 0 && ended[0]!.cursor !== undefined,
  );
  check("7: messages between turns are in the log", between.length > 0, between.length);
};

/** 5. The release command ends the process and its background command; each step of the stop order is measured. */
export const case5: CaseBody = async ({ daemon, inputs, check, harness, facts }) => {
  const receipt = await daemon.call("send", {
    threadId: T,
    text: prompts.background(harness, 120, "c5"),
    inputs: inputs("bypassPermissions"),
  });
  await daemon.waitView(
    T,
    "background work runs",
    (view) => turnEnded(view) && view.background.length > 0,
    90_000,
  );
  await sleep(1500);
  const below = descendants(receipt.pid).filter((row) => /sleep/.test(row.command));
  facts.sleepProcesses = below.map((row) => row.pid);
  await daemon.call("release", { threadId: T, reason: "case 5" });
  await daemon.waitView(T, "no live Session", (view) => view === null, 20_000);
  const [ended] = await eventsNamed(daemon, T, "cogwork.harness.process.ended");
  facts.stop = ended?.value?.stop;
  check("the stop order is in the event", ended?.value?.stop !== null, ended?.value?.stop);
  check(
    "the background item is reported as stopped",
    (ended?.value?.stoppedBackground ?? []).length > 0,
    ended?.value?.stoppedBackground,
  );
  await sleep(1000);
  check("the background command ended", below.length > 0 && below.every((row) => !alive(row.pid)), below);
};

/** 6. A turn whose inputs differ from the live process. */
export const case6: CaseBody = async ({ daemon, inputs, check, harness, work, facts }) => {
  if (harness === "codex") {
    const first = await daemon.call("send", {
      threadId: T,
      text: prompts.touch("a.txt"),
      inputs: inputs("default"),
    });
    const asking = await daemon.waitView(
      T,
      "an approval request",
      (view) => view?.requests.length > 0,
      90_000,
    );
    await daemon.call("answer", {
      threadId: T,
      requestId: asking.requests[0].id,
      answer: { approved: true },
    });
    await daemon.waitView(T, "turn 1 ended", turnEnded);
    const second = await daemon.call("send", {
      threadId: T,
      text: prompts.touch("b.txt"),
      inputs: inputs("bypassPermissions"),
    });
    let asked = false;
    const end = Date.now() + 90_000;
    while (Date.now() < end) {
      const view = await daemon.view(T);
      if (view.requests.length > 0) asked = true;
      if (turnEnded(view)) break;
      await sleep(300);
    }
    check("one process", first.pid === second.pid, { first: first.pid, second: second.pid });
    check("turn 1 asked; turn 2 in bypass did not ask", !asked);
    check("both files exist", existsSync(join(work, "a.txt")) && existsSync(join(work, "b.txt")));
    return;
  }
  const first = await daemon.call("send", {
    threadId: T,
    text: prompts.word("READY"),
    inputs: inputs("default"),
  });
  await daemon.waitView(T, "turn 1 ended", turnEnded);
  const second = await daemon.call("send", {
    threadId: T,
    text: "Make a file named plan.txt with the text hi. Do it now.",
    inputs: inputs("plan"),
  });
  const end = Date.now() + 90_000;
  let requests: Array<unknown> = [];
  while (Date.now() < end) {
    const view = await daemon.view(T);
    requests = [...requests, ...view.requests];
    if (view.requests.length > 0) {
      await daemon.call("answer", {
        threadId: T,
        requestId: view.requests[0].id,
        answer: { approved: false },
      });
    }
    if (turnEnded(view)) break;
    await sleep(300);
  }
  const changed = await eventsNamed(daemon, T, "cogwork.launch-inputs.changed");
  facts.requestsInPlan = requests;
  check("one process", first.pid === second.pid, { first: first.pid, second: second.pid });
  check("the mode changed in the live process", changed.length > 0, changed[0]?.value);
  check("plan mode wrote no file", !existsSync(join(work, "plan.txt")));
};
