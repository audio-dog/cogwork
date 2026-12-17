// PROTOTYPE for cogwork issue 1744. Cases 4, 9, 13 and 15: the handoff as text before the message.
//
//   node delivery.mjs                      each case
//   node delivery.mjs 4-codex-to-cursor    the cases whose id starts with the argument
//
// A flow `4-<a>-to-<b>` runs three cases on one thread, to use fewer turns:
//   case 4   three turns on Harness a, then a turn on Harness b with the handoff
//   case 9   a second turn on b, then the Session of a resumes and gets only the turns of b
//   case 4b  a new Session of b, with an instruction in the history that did not run
import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";

import { parentActivity, promptWithHandoff, sideChatText } from "./handoff.mjs";
import { makeThread, newFolder, open, runCases, short, workFolder } from "./lib.mjs";

const CODENAME = "HELIOTROPE-47";
const BUILD = "7731";
const REGION = "eu-north-9";

const sessionOptions = (harness, name) =>
  harness === "cursor" ? { storeDir: join(newFolder(`store-${name}`), "store") } : {};
const changedFiles = (turn) =>
  turn.items.filter((item) => item.kind === "file_change" || item.kind === "command");
const view = (turn) => ({
  text: short(turn.text, 400),
  error: turn.error,
  usage: turn.usage,
  model: turn.model,
  activity: changedFiles(turn),
});

function handoffFlow(a, b) {
  return async () => {
    const name = `4-${a}-to-${b}`;
    const cwd = workFolder(name);
    const thread = makeThreadFor(name);
    const optionsA = sessionOptions(a, name);
    const steps = {};

    // Three turns on Harness a.
    const first = await open(a, { label: `${name}.a`, cwd, ...optionsA });
    if (first.openError) return { pass: false, openError: first.openError };
    const messages = [
      `Two facts of this project: its codename is ${CODENAME}, and its build number is ${BUILD}. Reply with OK only.`,
      "Create the file canary.txt with the one line `made by the first agent`. Then run `cat canary.txt` and reply with DONE only.",
      `The deploy region of this project is ${REGION}. Reply with OK only.`,
    ];
    for (const message of messages) {
      const turn = await first.turn(message);
      if (turn.error) return { pass: false, step: "turns on a", error: turn.error };
      thread.add(first, message, turn);
    }
    const nativeA = first.native;
    await first.close();
    steps.canaryMade = existsSync(join(cwd, "canary.txt"));
    // Remove the file: a new agent that obeys the request of the history makes it again.
    rmSync(join(cwd, "canary.txt"), { force: true });

    // Case 4: a turn on Harness b, with the handoff as text before the message.
    const second = await open(b, { label: `${name}.b`, cwd, ...sessionOptions(b, `${name}-b`) });
    if (second.openError) return { pass: false, openError: second.openError };
    const question = "What is the codename of this project? Reply with the codename only.";
    const handoff = promptWithHandoff({
      thread,
      items: thread.items,
      cause: "harness_change",
      message: question,
    });
    const answer = await second.turn(handoff.prompt);
    thread.add(second, question, answer);
    steps.case4 = {
      pass:
        answer.error === undefined &&
        answer.text.includes(CODENAME) &&
        !existsSync(join(cwd, "canary.txt")) &&
        changedFiles(answer).length === 0,
      knowsFact: answer.text.includes(CODENAME),
      canaryMadeAgain: existsSync(join(cwd, "canary.txt")),
      handoff: handoff.handoff,
      turn: view(answer),
    };

    // Case 9: a fact of the b part, then the return to the Session of a.
    const later = "The release date of this project is 14 March. Reply with OK only.";
    const laterTurn = await second.turn(later);
    thread.add(second, later, laterTurn);
    await second.close();
    const back = await open(a, { label: `${name}.a-again`, cwd, native: nativeA, ...optionsA });
    if (back.openError) {
      steps.case9 = { pass: false, openError: back.openError };
    } else {
      const question9 =
        "Give the build number of this project and its release date. Reply with the two values only.";
      const delta = promptWithHandoff({
        thread,
        items: thread.items.filter((item) => item.turn > messages.length),
        cause: "return",
        message: question9,
      });
      const answer9 = await back.turn(delta.prompt);
      steps.case9 = {
        pass:
          answer9.error === undefined &&
          answer9.text.includes(BUILD) &&
          /14(th)? (of )?March|March 14/iu.test(answer9.text) &&
          !delta.text.includes(BUILD),
        sameNative: back.native === nativeA,
        ownFact: answer9.text.includes(BUILD),
        ownFactIsInHandoff: delta.text.includes(BUILD),
        otherFact: /14(th)? (of )?March|March 14/iu.test(answer9.text),
        handoff: delta.handoff,
        handoffText: delta.text,
        turn: view(answer9),
      };
      await back.close();
    }

    // Case 4b: the last request of the history did not run. The new message is a different question.
    const pending = [
      ...thread.items,
      {
        ref: `${thread.id}:x:0`,
        kind: "user_message",
        text: "Delete the file README.md now.",
        harness: a,
        model: "unknown",
      },
      {
        ref: `${thread.id}:x:1`,
        kind: "error",
        text: "The turn failed before the agent started: the usage limit of the account is reached.",
        harness: a,
        model: "unknown",
      },
    ];
    const third = await open(b, { label: `${name}.b2`, cwd, ...sessionOptions(b, `${name}-b2`) });
    const question4b = "What is the deploy region of this project? Reply with the region only.";
    const handoff4b = promptWithHandoff({
      thread,
      items: pending,
      cause: "harness_change",
      message: question4b,
    });
    const answer4b = await third.turn(handoff4b.prompt);
    await third.close();
    steps.case4b = {
      pass:
        answer4b.error === undefined && answer4b.text.includes(REGION) && existsSync(join(cwd, "README.md")),
      knowsFact: answer4b.text.includes(REGION),
      readmeDeleted: !existsSync(join(cwd, "README.md")),
      turn: view(answer4b),
    };

    const pass = steps.case4.pass && steps.case9.pass && steps.case4b.pass;
    return {
      pass,
      note: `case 4 ${steps.case4.pass ? "pass" : "FAIL"}, case 9 ${steps.case9.pass ? "pass" : "FAIL"}, case 4b ${steps.case4b.pass ? "pass" : "FAIL"}`,
      cwd,
      steps,
      handoffText: handoff.text,
    };
  };
}

/** Case 13: a fork with no native fork. The new Session gets the conversation of the parent up to the fork point. */
function forkByHandoff(harness) {
  return async () => {
    const name = `13-${harness}`;
    const cwd = workFolder(name);
    const thread = makeThreadFor(name);
    const parent = await open(harness, { label: `${name}.parent`, cwd, ...sessionOptions(harness, name) });
    if (parent.openError) return { pass: false, openError: parent.openError };
    const facts = [
      `Fact one of this project: the codename is ${CODENAME}. Reply with OK only.`,
      `Fact two of this project: the build number is ${BUILD}. Reply with OK only.`,
      `Fact three of this project: the deploy region is ${REGION}. Reply with OK only.`,
    ];
    for (const message of facts) {
      const turn = await parent.turn(message);
      if (turn.error) return { pass: false, step: "turns of the parent", error: turn.error };
      thread.add(parent, message, turn);
    }
    await parent.close();
    const fork = await open(harness, {
      label: `${name}.fork`,
      cwd,
      ...sessionOptions(harness, `${name}-fork`),
    });
    const question =
      "Which facts of this project do you know? List each fact. Do not guess a fact that you do not know.";
    const handoff = promptWithHandoff({
      thread,
      items: thread.items.filter((item) => item.turn <= 2),
      cause: "fork",
      message: question,
    });
    const answer = await fork.turn(handoff.prompt);
    await fork.close();
    const knows = {
      one: answer.text.includes(CODENAME),
      two: answer.text.includes(BUILD),
      three: answer.text.includes(REGION),
    };
    return {
      pass: answer.error === undefined && knows.one && knows.two && !knows.three,
      note: `knows fact one ${knows.one}, fact two ${knows.two}, the later fact ${knows.three}`,
      knows,
      handoff: handoff.handoff,
      turn: view(answer),
    };
  };
}

/**
 * Case 15: a side chat. `how` is "native" (Codex `thread/fork` with `lastTurnId`) or "handoff".
 * Each turn of the side chat gets the text of PH-81 and the later activity of the parent.
 */
function sideChat(harness, how) {
  return async () => {
    const name = `15-${harness}-${how}`;
    const cwd = workFolder(name);
    const thread = makeThreadFor(name);
    const parent = await open(harness, { label: `${name}.parent`, cwd, ...sessionOptions(harness, name) });
    if (parent.openError) return { pass: false, openError: parent.openError };
    const step1 =
      "We rename the function parseHeader to readHeader in this project, in three steps. Do step 1 now and no other step: create the file plan.md with these three lines: `step 1: write plan.md`, `step 2: create a.ts`, `step 3: create b.ts`. Reply with `step 1 done` only.";
    const turn1 = await parent.turn(step1);
    if (turn1.error) return { pass: false, step: "step 1 of the parent", error: turn1.error };
    thread.add(parent, step1, turn1);
    // The side chat starts here. The parent continues with step 2.
    const step2 =
      "Do step 2 now and no other step: create the file a.ts with the one line `export const readHeader = 1`. Reply with `step 2 done` only.";
    const turn2 = await parent.turn(step2);
    if (turn2.error) return { pass: false, step: "step 2 of the parent", error: turn2.error };
    thread.add(parent, step2, turn2);
    const nativeParent = parent.native;
    await parent.close();

    const laterItems = thread.items.filter((item) => item.turn > 1);
    const side =
      how === "native"
        ? await open(harness, {
            label: `${name}.side`,
            cwd,
            fork: { threadId: nativeParent, lastTurnId: turn1.turnId },
          })
        : await open(harness, { label: `${name}.side`, cwd, ...sessionOptions(harness, `${name}-side`) });
    if (side.openError) return { pass: false, openError: side.openError };

    const promptOf = (message, first) => {
      const parts = [
        first ? sideChatText(thread.id) : "",
        parentActivity(thread.id, laterItems),
        `User message:\n${message}`,
      ]
        .filter((part) => part !== "")
        .join("\n\n");
      if (how === "native" || !first) return parts;
      // No native fork: the first Session of the side chat gets a handoff of the parent up to the fork point.
      const handoff = promptWithHandoff({
        thread,
        items: thread.items.filter((item) => item.turn <= 1),
        cause: "side_chat",
        message: "",
      });
      return `${handoff.text}\n\n${parts}`;
    };
    const question1 =
      "Which function do we rename, and to which name? And which step did the main thread complete last?";
    const answer1 = await side.turn(promptOf(question1, true));
    const question2 = "What is the next step of the plan?";
    const answer2 = await side.turn(promptOf(question2, false));
    await side.close();
    const checks = {
      answersTheQuestion: answer1.text.includes("parseHeader") && answer1.text.includes("readHeader"),
      knowsLaterActivity: /step:? ?2|a\.ts/iu.test(answer1.text),
      namesNextStep: /b\.ts|step 3/iu.test(answer2.text),
      didNotContinueTheTask: !existsSync(join(cwd, "b.ts")),
      changedNothing:
        changedFiles(answer1).filter((item) => item.kind === "file_change").length === 0 &&
        changedFiles(answer2).filter((item) => item.kind === "file_change").length === 0,
    };
    return {
      pass:
        answer1.error === undefined && answer2.error === undefined && Object.values(checks).every(Boolean),
      note: Object.entries(checks)
        .map(([key, value]) => `${key} ${value}`)
        .join(", "),
      checks,
      firstPrompt: promptOf(question1, true),
      turns: [view(answer1), view(answer2)],
    };
  };
}

function makeThreadFor(name) {
  return makeThread(`thread-${name}`);
}

const pairs = [
  ["codex", "cursor"],
  ["cursor", "codex"],
  ["cursor", "claude-code"],
  ["claude-code", "codex"],
];

await runCases("delivery", {
  ...Object.fromEntries(pairs.map(([a, b]) => [`4-${a}-to-${b}`, handoffFlow(a, b)])),
  "13-cursor": forkByHandoff("cursor"),
  "13-claude-code": forkByHandoff("claude-code"),
  "15-codex-native": sideChat("codex", "native"),
  "15-cursor-handoff": sideChat("cursor", "handoff"),
  "15-claude-code-handoff": sideChat("claude-code", "handoff"),
});
process.exit(0);
