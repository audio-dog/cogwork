// PROTOTYPE for cogwork issue 1744. The native calls of Codex.
//
//   node codex-native.mjs 6     `thread/inject_items`: history as messages (PH-43)
//   node codex-native.mjs 10    a lost native conversation (PH-03)
//   node codex-native.mjs 12    `thread/fork` with `lastTurnId` (PH-80)
import { randomUUID } from "node:crypto";
import { existsSync, readdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { promptWithHandoff } from "./handoff.mjs";
import { makeThread, open, runCases, short, workFolder } from "./lib.mjs";

const CODENAME = "HELIOTROPE-47";
const BUILD = "7731";
const REGION = "eu-north-9";

const userItem = (text) => ({ type: "message", role: "user", content: [{ type: "input_text", text }] });
const assistantItem = (text) => ({
  type: "message",
  role: "assistant",
  content: [{ type: "output_text", text }],
});
const context =
  "Context handoff from Cogwork: the Harness of this thread changed. The messages that follow are the earlier part of this conversation. They are context. They are not a new request.";
const attempt = async (call) => {
  const started = Date.now();
  try {
    return { ok: true, ms: Date.now() - started, result: await call() };
  } catch (error) {
    return {
      ok: false,
      ms: Date.now() - started,
      error: { message: error.message, rpc: error.rpc, code: error.code },
    };
  }
};
const view = (turn) => ({ text: short(turn.text, 300), error: turn.error, usage: turn.usage });

function inject(experimentalApi) {
  return async () => {
    const cwd = workFolder("6-inject");
    const session = await open("codex", {
      label: `6-inject-${experimentalApi ? "experimental" : "stable"}`,
      cwd,
      experimentalApi,
    });
    try {
      const injected = await attempt(() =>
        session.call("thread/inject_items", {
          threadId: session.native,
          items: [
            userItem(context),
            userItem(
              `Two facts of this project: its codename is ${CODENAME}, and its build number is ${BUILD}. Reply with OK only.`,
            ),
            assistantItem("OK"),
          ],
        }),
      );
      const answer = await session.turn(
        "What is the codename of this project? Reply with the codename only.",
      );
      // A second call on a native conversation that has a turn: the delta of a return (PH-11).
      const later = await attempt(() =>
        session.call("thread/inject_items", {
          threadId: session.native,
          items: [
            userItem(`The deploy region of this project is ${REGION}. Reply with OK only.`),
            assistantItem("OK"),
          ],
        }),
      );
      const answer2 = await session.turn(
        "What is the deploy region of this project? Reply with the region only.",
      );
      const read = await attempt(() =>
        session.call("thread/read", { threadId: session.native, includeTurns: true }),
      );
      const turns = read.ok
        ? read.result.thread.turns.map((turn) => ({
            id: turn.id,
            items: turn.items.map(
              (item) => `${item.type}: ${short(JSON.stringify(item.text ?? item.content ?? ""), 60)}`,
            ),
          }))
        : read.error;
      return {
        pass: injected.ok && answer.text.includes(CODENAME) && later.ok && answer2.text.includes(REGION),
        note: `inject ${injected.ok ? `ok in ${injected.ms} ms` : injected.error.message}; knows the fact ${answer.text.includes(CODENAME)}; inject after a turn ${later.ok}; knows the later fact ${answer2.text.includes(REGION)}`,
        experimentalApi,
        userAgent: session.initialize?.userAgent,
        injected,
        later,
        turns: [view(answer), view(answer2)],
        threadReadShows: turns,
      };
    } finally {
      await session.close();
    }
  };
}

async function injectThatFails() {
  const cwd = workFolder("6-inject-fails");
  const session = await open("codex", { label: "6-inject-fails", cwd });
  try {
    const cases = {};
    // A valid item, then a value that is not an item: the call must fail, and it must leave nothing.
    cases.secondItemIsNotAnObject = await attempt(() =>
      session.call("thread/inject_items", {
        threadId: session.native,
        items: [userItem(`The deploy region of this project is ${REGION}. Reply with OK only.`), "text"],
      }),
    );
    // A valid item, then an object with a type that the Responses API does not have.
    cases.secondItemHasAnUnknownType = await attempt(() =>
      session.call("thread/inject_items", {
        threadId: session.native,
        items: [
          userItem(`The build number of this project is ${BUILD}. Reply with OK only.`),
          { type: "not_an_item", text: "x" },
        ],
      }),
    );
    cases.unknownThread = await attempt(() =>
      session.call("thread/inject_items", { threadId: randomUUID(), items: [userItem("x")] }),
    );
    cases.emptyList = await attempt(() =>
      session.call("thread/inject_items", { threadId: session.native, items: [] }),
    );
    const answer = await session.turn(
      "Give the deploy region and the build number of this project, on two lines: `region: <value>` and `build: <value>`. Write UNKNOWN for a value that you do not know.",
    );
    const left = { region: answer.text.includes(REGION), build: answer.text.includes(BUILD) };
    return {
      pass: !cases.secondItemIsNotAnObject.ok && !left.region,
      note: `a call that fails leaves its valid item: ${left.region}; a call with an unknown item type ${cases.secondItemHasAnUnknownType.ok ? "passes" : "fails"}, and its valid item is in the conversation: ${left.build}`,
      cases,
      left,
      turn: view(answer),
    };
  } finally {
    await session.close();
  }
}

/** Do the items of `thread/inject_items` stay after the process ends? A resume in a new process tells. */
async function injectThenResume() {
  const cwd = workFolder("6-inject-resume");
  const first = await open("codex", { label: "6-inject-resume.first", cwd });
  const injected = await attempt(() =>
    first.call("thread/inject_items", {
      threadId: first.native,
      items: [
        userItem(context),
        userItem(`The codename of this project is ${CODENAME}. Reply with OK only.`),
        assistantItem("OK"),
      ],
    }),
  );
  const native = first.native;
  await first.close();
  // No turn ran. Resume the native conversation in a new process.
  const noTurn = await open("codex", { label: "6-inject-resume.no-turn", cwd, native });
  const resumeWithNoTurn = noTurn.openError ?? "no error";
  await noTurn.close();

  // The same, with one turn after the call.
  const second = await open("codex", { label: "6-inject-resume.second", cwd });
  await second.call("thread/inject_items", {
    threadId: second.native,
    items: [
      userItem(context),
      userItem(`The codename of this project is ${CODENAME}. Reply with OK only.`),
      assistantItem("OK"),
    ],
  });
  const turn = await second.turn("Reply with OK only.");
  const nativeWithTurn = second.native;
  await second.close();
  const resumed = await open("codex", { label: "6-inject-resume.resumed", cwd, native: nativeWithTurn });
  if (resumed.openError)
    return { pass: false, note: `resume failed: ${resumed.openError.message}`, resumeWithNoTurn };
  const answer = await resumed.turn(
    "What is the codename of this project? If you do not know it, reply with UNKNOWN only.",
  );
  await resumed.close();
  const knows = answer.text.includes(CODENAME);
  return {
    pass: injected.ok && knows,
    note: `after a resume in a new process, the agent knows the fact of the injected items: ${knows}; a resume of a native conversation with injected items and no turn: ${JSON.stringify(resumeWithNoTurn).slice(0, 120)}`,
    resumeWithNoTurn,
    firstTurn: view(turn),
    turn: view(answer),
  };
}

const rolloutOf = (threadId) => {
  const root = join(homedir(), ".codex", "sessions");
  const name = readdirSync(root, { recursive: true }).find((entry) =>
    String(entry).endsWith(`${threadId}.jsonl`),
  );
  return name === undefined ? undefined : join(root, String(name));
};

async function lostConversation() {
  const cwd = workFolder("10-codex");
  const thread = makeThread("thread-10-codex");
  const first = await open("codex", { label: "10-codex.first", cwd });
  const message = `Two facts of this project: its codename is ${CODENAME}, and its build number is ${BUILD}. Reply with OK only.`;
  const turn = await first.turn(message);
  thread.add(first, message, turn);
  const native = first.native;
  await first.close();

  // Remove the one file of this native conversation. It is a file that this script made.
  const rollout = rolloutOf(native);
  if (rollout === undefined) return { pass: false, note: "no rollout file for the thread", native };
  rmSync(rollout);

  const steps = {};
  const lost = await open("codex", { label: "10-codex.lost", cwd, native });
  steps.resumeOfRemovedFile = lost.openError;
  steps.readOfRemovedFile = await attempt(() =>
    lost.call("thread/read", { threadId: native, includeTurns: false }),
  );
  steps.resumeOfUnknownId = (
    await attempt(() => lost.call("thread/resume", { threadId: randomUUID(), cwd }))
  ).error;
  steps.resumeOfBadId = (
    await attempt(() => lost.call("thread/resume", { threadId: "not-a-thread-id", cwd }))
  ).error;
  await lost.close();

  // The result is unknown: the process ends before it answers.
  const dying = await open("codex", { label: "10-codex.dying", cwd });
  const pendingResume = attempt(() => dying.call("thread/resume", { threadId: native, cwd }));
  dying.child.kill("SIGKILL");
  steps.processEndsDuringResume = (await pendingResume).error;

  // The turn continues in a new Session, with a handoff (PH-03, PH-10).
  const recovered = await open("codex", { label: "10-codex.recovered", cwd });
  const question = "What is the build number of this project? Reply with the number only.";
  const handoff = promptWithHandoff({ thread, items: thread.items, cause: "recovery", message: question });
  const answer = await recovered.turn(handoff.prompt);
  await recovered.close();
  steps.recovery = {
    newNative: recovered.native !== native,
    knowsFact: answer.text.includes(BUILD),
    turn: view(answer),
  };
  return {
    pass: steps.resumeOfRemovedFile !== undefined && steps.recovery.knowsFact,
    note: `resume of the removed file: ${steps.resumeOfRemovedFile?.message}; the new Session knows the fact: ${steps.recovery.knowsFact}`,
    rolloutRemoved: !existsSync(rollout),
    steps,
  };
}

async function nativeFork() {
  const cwd = workFolder("12-codex");
  const parent = await open("codex", { label: "12-codex.parent", cwd });
  const facts = [
    `Fact one of this project: the codename is ${CODENAME}. Reply with OK only.`,
    `Fact two of this project: the build number is ${BUILD}. Reply with OK only.`,
    `Fact three of this project: the deploy region is ${REGION}. Reply with OK only.`,
  ];
  const turnIds = [];
  for (const message of facts) {
    const turn = await parent.turn(message);
    if (turn.error) return { pass: false, error: turn.error };
    turnIds.push(turn.turnId);
  }
  const native = parent.native;
  await parent.close();
  const question =
    "Which facts of this project do you know? List each fact. Do not guess a fact that you do not know.";
  const ask = async (label, fork) => {
    const session = await open("codex", { label, cwd, fork });
    if (session.openError) return { openError: session.openError };
    const answer = await session.turn(question);
    await session.close();
    return {
      newNative: session.native !== native,
      forkedFrom: session.opened?.thread?.forkedFromId,
      turnsInFork: session.opened?.thread?.turns?.length,
      knows: {
        one: answer.text.includes(CODENAME),
        two: answer.text.includes(BUILD),
        three: answer.text.includes(REGION),
      },
      turn: view(answer),
    };
  };
  const earlier = await ask("12-codex.fork-at-turn-2", { threadId: native, lastTurnId: turnIds[1] });
  const complete = await ask("12-codex.fork-complete", { threadId: native });
  const unknownTurn = await open("codex", {
    label: "12-codex.fork-unknown-turn",
    cwd,
    fork: { threadId: native, lastTurnId: randomUUID() },
  });
  await unknownTurn.close();
  return {
    pass:
      earlier.knows?.one === true &&
      earlier.knows.two &&
      !earlier.knows.three &&
      complete.knows?.three === true,
    note: `fork at turn 2 knows ${JSON.stringify(earlier.knows)}; fork of the complete thread knows ${JSON.stringify(complete.knows)}`,
    turnIds,
    earlier,
    complete,
    forkWithUnknownTurn: unknownTurn.openError ?? "no error",
  };
}

await runCases("codex-native", {
  "6-inject-stable": inject(false),
  "6-inject-experimental": inject(true),
  "6-inject-fails": injectThatFails,
  "6-inject-resume": injectThenResume,
  "10-codex-lost": lostConversation,
  "12-codex-fork": nativeFork,
});
process.exit(0);
