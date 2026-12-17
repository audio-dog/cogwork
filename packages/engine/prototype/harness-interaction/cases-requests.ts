// PROTOTYPE (#1735), not for a pull request. Cases 8 to 11: requests.
import { existsSync } from "node:fs";
import { join } from "node:path";

import { type CaseBody, eventsNamed, logRecords, prompts, turnEnded } from "./cases-common";
import { sleep } from "./client";

const T = "t-1";

/** 8. A request in a turn: the live Session holds it, the log has two events, the answer reaches the Harness. */
export const case8: CaseBody = async ({ daemon, inputs, check, work, facts }) => {
  await daemon.call("send", { threadId: T, text: prompts.touch("r8.txt"), inputs: inputs("default") });
  const asking = await daemon.waitView(
    T,
    "a request in the turn",
    (view) => view?.requests.length > 0,
    90_000,
  );
  check("the request is of the turn", asking.requests[0].origin === "turn", asking.requests[0]);
  check("the thread is waiting for a person", asking.activity === "waiting for a person");
  await daemon.call("answer", { threadId: T, requestId: asking.requests[0].id, answer: { approved: true } });
  await daemon.waitView(T, "turn ended", turnEnded, 90_000);
  const feed = await daemon.feed(T);
  const names = feed.filter((item) => item.event?.type === "CUSTOM").map((item) => item.event.name);
  facts.customEvents = names;
  check(
    "the log has the two events",
    names.includes("cogwork.request.opened") && names.includes("cogwork.request.ended"),
  );
  check("no wait of the package", !JSON.stringify(feed).includes("adapter-request"));
  check("the answer reached the Harness", existsSync(join(work, "r8.txt")));
};

/** 9. A request when no turn runs, from a background Subagent in a mode that asks. */
export const case9: CaseBody = async ({ daemon, inputs, check, harness, work, facts }) => {
  await daemon.call("send", {
    threadId: T,
    text: prompts.subagentAsks(harness, "sub9.txt"),
    inputs: inputs("default"),
  });
  const seen: Array<{ origin: string; turn: boolean; activity: string; message: string }> = [];
  const answered = new Set<string>();
  const end = Date.now() + 150_000;
  while (Date.now() < end && !existsSync(join(work, "sub9.txt"))) {
    const view = await daemon.view(T);
    if (view === null) break;
    for (const request of view.requests) {
      if (answered.has(request.id)) continue;
      answered.add(request.id);
      seen.push({
        origin: request.origin,
        turn: view.turn !== null,
        activity: view.activity,
        message: request.message,
      });
      daemon.log.note("request", { request, turn: view.turn, activity: view.activity });
      await daemon.call("answer", { threadId: T, requestId: request.id, answer: { approved: true } });
    }
    await sleep(300);
  }
  facts.requests = seen;
  const noTurn = seen.filter((request) => !request.turn);
  check("a request came when no turn ran", noTurn.length > 0, seen);
  check(
    "the thread was waiting for a person",
    noTurn.every((request) => request.activity === "waiting for a person"),
  );
  check("the answer reached the Subagent", existsSync(join(work, "sub9.txt")));
  const opened = await eventsNamed(daemon, T, "cogwork.request.opened");
  check("the plugin wrote the request events", opened.length > 0, opened.length);
};

/** 10. A request from a handler that is not in a `chat()` call (the Tool host). */
export const case10: CaseBody = async ({ daemon, inputs, check, facts }) => {
  await daemon.call("send", { threadId: T, text: prompts.word("READY"), inputs: inputs() });
  await daemon.waitView(T, "turn ended", turnEnded);
  const pending = daemon.call("request", {
    threadId: T,
    request: { id: "tool-question-1", kind: "question", message: "Pick A or B." },
  });
  const asking = await daemon.waitView(
    T,
    "the Tool request is open",
    (view) => view?.requests.length > 0,
    10_000,
  );
  check("the request is of a Tool", asking.requests[0].origin === "tool");
  check("the thread is waiting for a person", asking.activity === "waiting for a person");
  await daemon.call("answer", {
    threadId: T,
    requestId: "tool-question-1",
    answer: { approved: true, text: "B" },
  });
  const answer = await pending;
  facts.answer = answer;
  check("the handler got the answer", answer?.text === "B", answer);
  const ended = await eventsNamed(daemon, T, "cogwork.request.ended");
  check("the plugin wrote the end of the request", ended.length > 0, ended[0]?.value);
};

/** 11. A Stop while a request waits ends the request and the turn. */
export const case11: CaseBody = async ({ daemon, inputs, check, work, data, facts }) => {
  const receipt = await daemon.call("send", {
    threadId: T,
    text: prompts.touch("s11.txt"),
    inputs: inputs("default"),
  });
  await daemon.waitView(T, "a request in the turn", (view) => view?.requests.length > 0, 90_000);
  const stopped = Date.now();
  await daemon.call("stop", { threadId: T });
  await daemon.waitView(
    T,
    "no request and no turn",
    (view) => view?.requests.length === 0 && turnEnded(view),
    20_000,
  );
  facts.stopMs = Date.now() - stopped;
  await sleep(2000);
  check("the Harness did not run the command", !existsSync(join(work, "s11.txt")));
  const feed = await daemon.feed(T);
  const ended = feed
    .filter((item) => item.event?.name === "cogwork.request.ended")
    .map((item) => item.event.value);
  check(
    "the request ended with a reason",
    ended.some((value) => value.reason === "stopped"),
    ended,
  );
  await daemon.stop();
  const settled = logRecords(data, T).filter(
    (record) => record.type === "harness.input.settled" && record.inputId === receipt.inputId,
  );
  facts.settled = settled;
  check(
    "the turn ended as aborted",
    settled.some((record) => JSON.stringify(record).includes("aborted")),
    settled,
  );
};
