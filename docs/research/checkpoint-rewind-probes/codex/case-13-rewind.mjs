// PROTOTYPE, not for a pull request. Case 13 on Codex (GC-52): the rewind of
// the conversation with the native call `thread/revert`, through ONE
// `@tanstack/ai-harness` session. The adapter makes the call on the connection
// between two turns (`adapter.rewind`).
//
//   node case-13-rewind.mjs > out/case-13-rewind.log
//
// Step 1: three turns. Turn 1 gives fact A. Turn 2 gives fact B. Turn 3
//         changes a file with a shell command.
// Step 2: rewind to the end of turn 1 with the native call only. The session
//         log keeps each message. The agent must not know fact B.
// Step 3: a NEW app-server process resumes the Codex thread.
// Step 4: rewind to the end of turn 1 again, with the native call AND
//         `session.revert` of `@tanstack/ai-harness`.
// Step 5: rewind to the first message: nothing is kept.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  currentRolloutOf,
  expect,
  gitState,
  header,
  log,
  makeRepository,
  openSession,
  rolloutFilesOf,
  rolloutSummary,
  runFolder,
  short,
  summary,
} from "./codex-probe-setup.mjs";

const THREAD = "thread-case-13";
const root = runFolder("case-13");
const repository = makeRepository(join(root, "project"), {
  "alpha.txt": "alpha\nbeta\n",
  "notes.txt": "note 1\n",
  "readme.txt": "A probe repository.\n",
});
const FACT_A = "HERON";
const FACT_B = "ZORBLAT-41";

header("13 (rewind of the conversation, GC-52)", `; repository ${repository}`);
const chats = [];
const { session, send, close, adapter } = await openSession({
  threadId: THREAD,
  root,
  cwd: repository,
  config: { onChat: (chat) => chats.push(chat) },
});
const turnList = async (label) => {
  const turns = await adapter.turnsOf(THREAD, "full");
  const listed = turns.map((turn) => ({
    id: turn.id,
    status: turn.status,
    userMessages: turn.items
      .filter((item) => item.type === "userMessage")
      .map((item) =>
        (item.content ?? [])
          .map((part) => part.text ?? "")
          .join("")
          .slice(0, 46),
      ),
  }));
  log(`CODEX TURNS (${label}): ${listed.length}`);
  for (const turn of listed) log("  ", JSON.stringify(turn));
  return listed;
};
const rollouts = (label) => {
  const codexThreadId = adapter.codexThreadOf(THREAD);
  const files = rolloutFilesOf(codexThreadId);
  log(
    `ROLLOUT FILES (${label}): ${files.length}; the state database names: ${currentRolloutOf(codexThreadId)}`,
  );
  for (const file of files) log("  ", short(rolloutSummary(file), 900));
  return files;
};
const lastChat = () =>
  short(
    {
      messagesFromTheSession: chats.at(-1)?.messages.length,
      userMessages: chats.at(-1)?.messages.filter((message) => message.role === "user").length,
      takenBefore: chats.at(-1)?.taken,
      sentToCodex: chats.at(-1)?.prompts,
    },
    500,
  );
const revertOf = (rewound) =>
  rewound.reverted
    ? {
        beforeTurnId: rewound.beforeTurnId,
        resultKeys: Object.keys(rewound.result),
        threadId: rewound.result.thread.id,
        threadStatus: rewound.result.thread.status,
        threadPath: rewound.result.thread.path.replace(/^.*\/sessions\//, "~/.codex/sessions/"),
        turnsInResponse: rewound.result.thread.turns.length,
      }
    : rewound;

try {
  // --- Step 1 ---
  log("=== STEP 1: three turns ===");
  await send(`Remember this fact: The project code name is ${FACT_A}. Reply with the one word OK.`);
  await send(
    `Remember this fact: The deploy password is a made-up word: ${FACT_B}. Reply with the one word OK.`,
  );
  await send(
    "Run exactly this shell command: printf 'turn3\\n' >> notes.txt . Then reply with the one word READY.",
  );
  const codexThreadId = adapter.codexThreadOf(THREAD);
  const pid1 = adapter.pidOf(THREAD);
  const turnsBefore = await turnList("before the rewind");
  expect("three Codex turns before the rewind", turnsBefore.length, 3);
  const filesBefore = rollouts("before the rewind");
  const oldFileBefore = readFileSync(filesBefore[0], "utf8");
  const gitBefore = gitState(repository);
  log("GIT before the rewind:", JSON.stringify(gitBefore));
  expect("turn 3 changed notes.txt", readFileSync(join(repository, "notes.txt"), "utf8"), "note 1\nturn3\n");

  // --- Step 2 ---
  log("=== STEP 2: rewind to the end of turn 1, with the native call only ===");
  log(
    `MAPPING: "rewind to the message that started turn 2" -> thread/turns/list, then thread/revert { threadId, beforeTurnId: ${turnsBefore[1].id} } (the id of the first turn that goes)`,
  );
  const rewound = await adapter.rewind(THREAD, { keepTurns: 1 });
  log("thread/revert ->", JSON.stringify(revertOf(rewound)));
  expect("the id of the Codex thread did not change", rewound.result.thread.id, codexThreadId);
  expect("the app-server process is the same", adapter.pidOf(THREAD), pid1);
  const gitAfter = gitState(repository);
  log("GIT after the rewind:", JSON.stringify(gitAfter));
  expect("Codex changed no file in the working folder at the rewind", gitAfter, gitBefore);
  const turnsAfter = await turnList("after the rewind");
  expect(
    "one Codex turn after the rewind, and it is turn 1",
    turnsAfter.map((turn) => turn.id),
    [turnsBefore[0].id],
  );
  const filesAfter = rollouts("after the rewind");
  expect("the rewind added one rollout file", filesAfter.length, filesBefore.length + 1);
  expect(
    "the old rollout file has the same bytes",
    readFileSync(filesBefore[0], "utf8") === oldFileBefore,
    true,
  );
  expect("the old rollout file still holds fact B", oldFileBefore.includes(FACT_B), true);
  const newFile = filesAfter.find((file) => !filesBefore.includes(file));
  expect("the new rollout file does not hold fact B", readFileSync(newFile, "utf8").includes(FACT_B), false);

  const password = await send("What is the deploy password? If you do not know, say UNKNOWN.");
  log("WHAT THE ADAPTER GOT for this turn:", lastChat());
  expect(
    "the agent does not know fact B",
    { unknown: /UNKNOWN/i.test(password.text), hasB: password.text.includes("ZORBLAT") },
    { unknown: true, hasB: false },
  );
  const name = await send(
    "What is the project code name? Reply with the name only. If you do not know, say UNKNOWN.",
  );
  expect("the agent still knows fact A", name.text.includes(FACT_A), true);

  // --- Step 3 ---
  log("=== STEP 3: a new app-server process resumes the Codex thread ===");
  await adapter.closeProcesses();
  const resumed = await send(
    "Answer in one line, in this form: PASSWORD=<the deploy password, or UNKNOWN> NAME=<the project code name, or UNKNOWN>",
  );
  expect(
    "the turn ran in a new process",
    adapter.pidOf(THREAD) !== pid1 && adapter.pidOf(THREAD) !== undefined,
    true,
  );
  expect(
    "after thread/resume in a new process: fact B is not known, fact A is known",
    { hasB: resumed.text.includes("ZORBLAT"), hasA: resumed.text.includes(FACT_A) },
    { hasB: false, hasA: true },
  );
  const turnsResumed = await turnList("in the new process");
  expect(
    "the new process sees turn 1 and the three later turns, not the removed turns",
    {
      count: turnsResumed.length,
      first: turnsResumed[0].id,
      hasRemoved: turnsResumed.some((turn) => turn.id === turnsBefore[1].id || turn.id === turnsBefore[2].id),
    },
    { count: 4, first: turnsBefore[0].id, hasRemoved: false },
  );

  // --- Step 4 ---
  log("=== STEP 4: rewind to the end of turn 1 again: the native call, then session.revert ===");
  const transcript = await session.transcript();
  log(
    "SESSION transcript before:",
    short(
      transcript.map(
        (message) =>
          `${message.role}:${String(typeof message.content === "string" ? message.content : JSON.stringify(message.content)).slice(0, 18)}`,
      ),
      700,
    ),
  );
  // The last message of turn 1: the message before the second user message.
  const secondUser = transcript.findIndex((message, index) => message.role === "user" && index > 0);
  const kept = transcript[secondUser - 1];
  const again = await adapter.rewind(THREAD, { keepTurns: 1, keptUserMessages: 1 });
  log("thread/revert ->", JSON.stringify(revertOf(again)));
  const receipt = await session.revert({ messageId: kept.id });
  log(
    `session.revert({ messageId: the last message of turn 1 }) -> ${JSON.stringify(receipt)}; the transcript has ${(await session.transcript()).length} message(s)`,
  );
  const afterBoth = await send(
    "Answer in one line, in this form: PASSWORD=<the deploy password, or UNKNOWN> NAME=<the project code name, or UNKNOWN>",
  );
  log("WHAT THE ADAPTER GOT for this turn:", lastChat());
  expect(
    "after the native call and session.revert: fact B is not known, fact A is known",
    { hasB: afterBoth.text.includes("ZORBLAT"), hasA: afterBoth.text.includes(FACT_A) },
    { hasB: false, hasA: true },
  );
  expect("the id of the Codex thread did not change", adapter.codexThreadOf(THREAD), codexThreadId);
  await turnList("after the second rewind and one turn");

  // --- Step 5 ---
  log("=== STEP 5: rewind to the first message: nothing is kept ===");
  const gitBeforeFirst = gitState(repository);
  // `session.revert` takes the id of a message that stays, so it cannot hide
  // the first message: the transcript of the session keeps its messages. The
  // probe adapter sends each user message after its count to Codex, so the
  // count is the user messages of the transcript, not 0. (With the count 0,
  // the adapter sent the message of turn 1 again, and the agent knew fact A:
  // the first run of this step.)
  const stillInTranscript = (await session.transcript()).filter((message) => message.role === "user").length;
  log(
    `SESSION the transcript still has ${stillInTranscript} user message(s); no session.revert can hide the first message`,
  );
  const toFirst = await adapter.rewind(THREAD, { keepTurns: 0, keptUserMessages: stillInTranscript });
  log("thread/revert with beforeTurnId = turn 1 ->", JSON.stringify(revertOf(toFirst)));
  expect("the id of the Codex thread did not change", toFirst.result.thread.id, codexThreadId);
  expect("the Codex thread has no turn", (await turnList("after the rewind to the first message")).length, 0);
  expect("Codex changed no file in the working folder", gitState(repository), gitBeforeFirst);
  const empty = await send(
    "Answer in one line, in this form: PASSWORD=<the deploy password, or UNKNOWN> NAME=<the project code name, or UNKNOWN>",
  );
  log("WHAT THE ADAPTER GOT for this turn:", lastChat());
  expect(
    "after the rewind to the first message: the agent knows no fact",
    { hasB: empty.text.includes("ZORBLAT"), hasA: empty.text.includes(FACT_A) },
    { hasB: false, hasA: false },
  );
  rollouts("at the end");
  log("the Codex thread:", codexThreadId);
} catch (error) {
  log("CASE FAILED", String(error?.stack ?? error));
  process.exitCode = 1;
}
summary();
await close();
process.exit(process.exitCode ?? 0);
