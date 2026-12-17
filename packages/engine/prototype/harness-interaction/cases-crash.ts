// PROTOTYPE (#1735), not for a pull request. Cases 13 to 15: the end of the
// process with no request.
import { existsSync } from "node:fs";
import { join } from "node:path";

import { type CaseBody, eventsNamed, prompts, turnEnded } from "./cases-common";
import { alive, descendants, sleep } from "./client";

const T = "t-1";

/** 13 and 14. SIGKILL of the Harness process during a turn, with background work and an open request; then the next message. */
export const case13: CaseBody = async ({ daemon, inputs, check, harness, facts }) => {
  const first = await daemon.call("send", {
    threadId: T,
    text: prompts.background(harness, 120, "c13"),
    inputs: inputs("bypassPermissions"),
  });
  await daemon.waitView(
    T,
    "background work runs",
    (view) => turnEnded(view) && view.background.length > 0,
    90_000,
  );
  await daemon.call("send", { threadId: T, text: prompts.touch("k13.txt"), inputs: inputs("default") });
  await daemon.waitView(
    T,
    "a request in the turn",
    (view) => view?.requests.length > 0 && view.turn !== null,
    90_000,
  );
  await sleep(1000);
  const below = descendants(first.pid);
  facts.below = below.map((row) => `${row.pid} ${row.command.slice(0, 60)}`);
  process.kill(first.pid, "SIGKILL");
  await daemon.waitView(T, "no live Session", (view) => view === null, 20_000);
  const [ended] = await eventsNamed(daemon, T, "cogwork.harness.process.ended");
  facts.ended = ended?.value;
  check(
    "PO-40: one event with the signal",
    JSON.stringify(ended?.value?.exit ?? {}).includes("SIGKILL"),
    ended?.value,
  );
  check("the background work is reported lost", (ended?.value?.lostBackground ?? []).length > 0);
  const feed = await daemon.feed(T);
  const requestEnded = [
    ...feed.filter((item) => item.event?.name === "cogwork.request.ended").map((item) => item.event.value),
    ...(await eventsNamed(daemon, T, "cogwork.request.ended")).map((event) => event.value),
  ];
  check("the open request ended", requestEnded.length > 0, requestEnded);
  check(
    "the turn failed",
    feed.some((item) => item.event?.type === "RUN_ERROR"),
  );
  await sleep(1500);
  const sleeps = below.filter((row) => /sleep/.test(row.command));
  facts.sleepsAliveAfter = sleeps.filter((row) => alive(row.pid)).map((row) => row.pid);
  check(
    "the module stopped the command that stayed (PO-41 change)",
    sleeps.length > 0 && sleeps.every((row) => !alive(row.pid)),
    sleeps,
  );
  check("no new process", (await daemon.call("live")).length === 0);
  // 14. The next message starts a new process that resumes the Session.
  const next = await daemon.call("send", {
    threadId: T,
    text: prompts.word("BACK"),
    inputs: inputs("bypassPermissions"),
  });
  await daemon.waitView(T, "the next turn ended", turnEnded, 90_000);
  const started = (await eventsNamed(daemon, T, "cogwork.harness.process.started")).map(
    (event) => event.value,
  );
  check("14: a new process", next.pid !== first.pid);
  check("14: it resumed the Session", typeof started.at(-1)?.resumed === "string", started.at(-1));
};

/** 15. Claude Code: "Always allow this session", a new process, the same command. */
export const case15: CaseBody = async ({ daemon, inputs, check, work, facts }) => {
  const asks = async (label: string, scope: "once" | "session") => {
    let asked = 0;
    const end = Date.now() + 90_000;
    while (Date.now() < end) {
      const view = await daemon.view(T);
      for (const request of view.requests) {
        asked++;
        daemon.log.note(`${label}: request`, request);
        await daemon.call("answer", {
          threadId: T,
          requestId: request.id,
          answer: { approved: true, scope },
        });
      }
      if (turnEnded(view)) break;
      await sleep(300);
    }
    return asked;
  };
  const command = "Run the shell command `touch s15.txt` one time. Then reply with exactly one word: DONE.";
  const first = await daemon.call("send", { threadId: T, text: command, inputs: inputs("default") });
  facts.firstAsked = await asks("turn 1", "session");
  await daemon.call("send", { threadId: T, text: command, inputs: inputs("default") });
  facts.secondAsked = await asks("turn 2, same process", "once");
  await daemon.call("release", { threadId: T, reason: "case 15" });
  await daemon.waitView(T, "no live Session", (view) => view === null, 20_000);
  const third = await daemon.call("send", { threadId: T, text: command, inputs: inputs("default") });
  facts.thirdAsked = await asks("turn 3, new process", "once");
  check("turn 1 asked", Number(facts.firstAsked) > 0);
  check("turn 2 did not ask in the same process", facts.secondAsked === 0, facts.secondAsked);
  check("a new process", third.pid !== first.pid);
  daemon.log.note(`after a resume, Claude Code asked again: ${Number(facts.thirdAsked) > 0}`);
  check("the file exists", existsSync(join(work, "s15.txt")));
};
