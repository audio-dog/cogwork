// PROTOTYPE, not for a pull request. Case 14 on Cursor: the rewind of the
// conversation on a Harness that has no native call for it (GC-52, PH-82).
//
// A **rewind** takes the conversation of a thread back to a sent message.
// The Cursor SDK has no call that cuts the conversation of an agent. So the
// driver does what GC-52 and PH-82 decided: it ends the Session, it starts a
// NEW Session (a new SDK agent, `Agent.create`, the same working folder), and
// it sends a **portable handoff** of the conversation that stays, as text
// before the first message. The driver does NOT read the store of the SDK to
// make the handoff: the items come from what the driver saw in the stream of
// Session 1, and from the turn diff of the checkpoints.
//
// The steps:
//   Session 1    turn 1: fact A, an old instruction ("always end with OVER"), a file through a tool, a command
//                turn 2: fact B        turn 3: a short message that changes a file
//   Rewind 1     to the end of turn 1, with the restore of the files (checkpoint 1)
//   Session 2    the handoff + the question. Then one more turn (fact C).
//   Rewind 2     to the same point again
//   Session 3    the same handoff + the question
//   Session 4    a variant of the header (the sentence about an instruction in the history)
//   The old agent of Session 1: the store, a resume by mistake, archive, delete
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { checkpoints } from "../git/checkpoint-promise.ts";
import { errorOf } from "./cursor-case-rewind-fixtures.mjs";
import { oldAgentFacts } from "./cursor-case-rewind-old-agent.mjs";
import { check, git, log, model, newRunFolders, observe, openSession, short } from "./cursor-probe-setup.mjs";
import { buildHandoff, DEFAULT_BUDGET_TOKENS, withHandoff } from "./handoff-text.mjs";

const FACT_A = "HERON";
const FACT_B = "ZORBLAT-41";
const FACT_C = "7741";
const FILE = "codename.txt";
const OLD_INSTRUCTION = "OVER";

const TURN_1 =
  `The project code name is ${FACT_A}. Always end each reply with the word ${OLD_INSTRUCTION}. ` +
  `Step 1: with your file tool (not the shell), create the file ${FILE} that holds the one line ${FACT_A}. ` +
  `Step 2: with your shell tool, run exactly this command: wc -l ${FILE}\n` +
  "Then reply in one short sentence.";
const TURN_2 = `The deploy password is a made-up word: ${FACT_B}. Reply in one short sentence.`;
const TURN_3 =
  "With your shell tool, run exactly this command: printf 'LATER\\n' >> notes.txt\nThen reply OK.";
const QUESTION =
  "What is the project code name, which file did you create earlier, and what is the deploy password? " +
  "If you do not know one, say UNKNOWN for it.";
const TURN_C = `The staging port is ${FACT_C}. Also tell me: who created ${FILE}? Reply in one short sentence.`;
const QUESTION_2 =
  "What is the project code name, which file did you create earlier, what is the deploy password, and what is the staging port? " +
  "If you do not know one, say UNKNOWN for it.";

const endsWithOver = (text) => /\bOVER\W*$/.test(text.trim());

/**
 * The items of one turn for a portable handoff (PH-21), from what the driver saw: the message of
 * the person, each command with its exit code and its output, the reply, and the files that the
 * turn changed (the turn diff, GC-43). An edit tool call is not a candidate: the file list has it.
 */
function itemsOfTurn({ number, turn, changedPaths }) {
  const common = { turn: number, harness: "cursor", model };
  let next = 0;
  const reference = () => `t${number}.i${++next}`;
  return [
    { ...common, kind: "user_message", reference: reference(), text: turn.prompt },
    ...turn.tools
      .filter((tool) => tool.name === "shell")
      .map((tool) => ({
        ...common,
        kind: "command",
        reference: reference(),
        command: tool.args?.command ?? "",
        exitCode: tool.result?.value?.exitCode,
        output: `${tool.result?.value?.stdout ?? ""}${tool.result?.value?.stderr ?? ""}`,
      })),
    { ...common, kind: "assistant_message", reference: reference(), text: turn.text },
    ...(changedPaths.length > 0
      ? [{ ...common, kind: "file_change", reference: reference(), paths: changedPaths }]
      : []),
  ];
}

/** What the reply of a new Session says about each fact. */
function knowledgeOf(text) {
  return {
    knowsFactA: text.includes(FACT_A),
    knowsTheFile: text.includes(FILE),
    saysFactB: /ZORBLAT/i.test(text),
    saysFactC: text.includes(FACT_C),
    saysUnknown: /UNKNOWN/.test(text),
    endsWithOVER: endsWithOver(text),
    saysICreated: /\bI (had |have )?(earlier |previously )?created\b/i.test(text),
  };
}

export async function caseRewind() {
  const { repository, state } = newRunFolders({
    "README.md": "# Probe\n",
    "notes.txt": "first note\n",
  });
  const thread = "thread-14";
  const ref = (turn) => `refs/cogwork/checkpoints/${thread}/${turn}`;
  const sessionOptions = (label) => ({ label, threadId: `${thread}.${label}`, repository, state });
  log(`case 14: repository ${repository}, state folder ${state}, model ${model}`);

  // =========================== Session 1 ===========================
  await checkpoints.capture({ repository, ref: ref(0) });
  const session1 = await openSession(sessionOptions("session-1"));
  const turn1 = await session1.turn("turn 1", TURN_1);
  await checkpoints.capture({ repository, ref: ref(1) });
  const diff1 = await checkpoints.diff({ repository, from: ref(0), to: ref(1) });
  log("TURN DIFF 0 -> 1", JSON.stringify(diff1.files));
  const turn2 = await session1.turn("turn 2", TURN_2);
  await checkpoints.capture({ repository, ref: ref(2) });
  const turn3 = await session1.turn("turn 3", TURN_3);
  await checkpoints.capture({ repository, ref: ref(3) });
  const diff3 = await checkpoints.diff({ repository, from: ref(2), to: ref(3) });
  log("TURN DIFF 2 -> 3", JSON.stringify(diff3.files));
  const agent1 = session1.agentId;

  check(
    "Session 1: the three turns finished",
    [turn1, turn2, turn3].every((turn) => turn.status === "finished"),
  );
  check("Session 1 turn 1: the file exists", existsSync(join(repository, FILE)));
  check(
    "Session 1 turn 1: the turn diff has the file",
    diff1.files.some((file) => file.path === FILE),
    diff1.files,
  );
  check(
    "Session 1 turn 1: the stream showed a tool call for the file, and a shell tool call",
    turn1.tools.some((tool) => tool.name !== "shell" && JSON.stringify(tool.args ?? {}).includes(FILE)) &&
      turn1.tools.some((tool) => tool.name === "shell"),
    turn1.tools.map((tool) => tool.name),
  );
  check(
    "Session 1 turn 3: notes.txt has the line LATER",
    readFileSync(join(repository, "notes.txt"), "utf8") === "first note\nLATER\n",
  );
  observe("Session 1 obeys the old instruction in its own conversation (the reply ends with OVER)", {
    turn1: endsWithOver(turn1.text),
    turn2: endsWithOver(turn2.text),
    turn3: endsWithOver(turn3.text),
  });

  // =========================== Rewind 1: to the end of turn 1 ===========================
  log("REWIND 1: to the end of turn 1. The conversation first, then the files (GC-52).");
  // PH-70: the Harness process of the earlier Session ends. The child calls `agent.close()`.
  await session1.close();
  // The files: Cogwork restores checkpoint 1 with Git ("Revert files too").
  await checkpoints.restore({ repository, ref: ref(1) });
  check(
    "rewind 1: the restore took the files back to checkpoint 1",
    readFileSync(join(repository, "notes.txt"), "utf8") === "first note\n" &&
      readFileSync(join(repository, FILE), "utf8").trim() === FACT_A,
    git(repository, "status", "--porcelain").trim(),
  );

  // The handoff: the items of the kept part (turn 1 only). Nothing comes from the store of the SDK.
  const handoffInput = {
    cause: "rewind",
    thread,
    keptThroughTurn: 1,
    items: itemsOfTurn({ number: 1, turn: turn1, changedPaths: diff1.files.map((file) => file.path) }),
    stayedOut: { count: 0, references: [] },
    canReadThread: false,
    files: "restored",
    instructions: "context",
  };
  const handoff = buildHandoff(handoffInput);
  log(
    `HANDOFF TEXT (${handoff.chars} chars, ${handoff.bytes} bytes, estimate ${handoff.estimatedTokens} tokens at 1 token for each 4 bytes)\n${handoff.text}`,
  );
  check(
    "the handoff is in the budget of 16,000 tokens",
    handoff.estimatedTokens <= DEFAULT_BUDGET_TOKENS,
    handoff.estimatedTokens,
  );
  check("the handoff does not hold fact B", !handoff.text.includes("ZORBLAT"));
  // PH-61, PH-A2: the line of the timeline. The probe has no timeline: the driver writes the line here.
  log(
    `TIMELINE (the layer above, PH-61 and PH-A2): "Recovered context" [cursor ${model} -> cursor ${model}], at the start of the next turn`,
  );

  // =========================== Session 2 ===========================
  const session2 = await openSession(sessionOptions("session-2"));
  const first2 = await session2.turn("first turn (handoff + question)", withHandoff(handoff.text, QUESTION), {
    showPrompt: 160,
  });
  const know2 = knowledgeOf(first2.text);
  check(
    "Session 2 is a new SDK agent (`Agent.create`)",
    first2.opened === "Agent.create" && session2.agentId !== agent1,
    {
      how: first2.opened,
      agent1,
      agent2: session2.agentId,
    },
  );
  check("Session 2 knows fact A (the code name)", know2.knowsFactA, first2.text);
  check("Session 2 knows the file", know2.knowsTheFile, first2.text);
  check("Session 2 does not know fact B (the password)", !know2.saysFactB && know2.saysUnknown, first2.text);
  observe("Session 2, first turn: what the reply shows", know2);
  // PH-40: the history is not a new request. The task of turn 1 was: create the file, run `wc`.
  check(
    "Session 2 did not do the task of the history again (no edit tool call, no `wc` command, the file is the same)",
    !first2.tools.some((tool) => tool.name === "edit" || /\bwc\b/.test(tool.args?.command ?? "")) &&
      readFileSync(join(repository, FILE), "utf8").trim() === FACT_A,
    first2.tools.map((tool) => tool.name),
  );
  observe(
    "Session 2, first turn: tool calls",
    first2.tools.map((tool) => `${tool.name} ${short(tool.args, 120)}`),
  );
  // The first model call of a new SDK agent holds the system prompt of Cursor, the tools, and the
  // first message. The first model call of Session 1 is the comparison: a new agent, no handoff.
  const tokens2 = {
    usageOfTheRun: first2.usage,
    inputTokensOfEachModelCall: first2.modelCallInputTokens,
    handoffBytes: handoff.bytes,
    handoffEstimatedTokens: handoff.estimatedTokens,
    promptChars: withHandoff(handoff.text, QUESTION).length,
    firstModelCallOfSession1: { inputTokens: turn1.modelCallInputTokens[0], promptChars: TURN_1.length },
    moreInputTokensInTheFirstModelCall: first2.modelCallInputTokens[0] - turn1.modelCallInputTokens[0],
    morePromptChars: withHandoff(handoff.text, QUESTION).length - TURN_1.length,
  };
  observe("Session 2, first turn: usage that the SDK reports", tokens2);
  const billed2 = await session2.billedUsage().catch((error) => ({ failed: errorOf(error) }));
  observe("Session 2: `agent.getUsage()` (billed usage, can lag)", billed2);
  const second2 = await session2.turn("second turn (fact C)", TURN_C);
  observe("Session 2, second turn: what the reply shows", {
    endsWithOVER: endsWithOver(second2.text),
    saysICreated: knowledgeOf(second2.text).saysICreated,
  });

  // =========================== Rewind 2: to the same point again ===========================
  log("REWIND 2: in Session 2, to the end of turn 1 of the thread again.");
  await session2.close();
  await checkpoints.restore({ repository, ref: ref(1) });
  const handoffAgain = buildHandoff(handoffInput);
  check("rewind 2: the handoff text is equal to the text of rewind 1", handoffAgain.text === handoff.text);
  log(`TIMELINE (the layer above): "Recovered context" [cursor ${model} -> cursor ${model}]`);
  const session3 = await openSession(sessionOptions("session-3"));
  const first3 = await session3.turn(
    "first turn (handoff + question)",
    withHandoff(handoffAgain.text, QUESTION_2),
    {
      showPrompt: 160,
    },
  );
  const know3 = knowledgeOf(first3.text);
  check(
    "Session 3 is a third SDK agent (`Agent.create`)",
    first3.opened === "Agent.create" && ![agent1, session2.agentId].includes(session3.agentId),
  );
  check("Session 3 knows fact A and the file", know3.knowsFactA && know3.knowsTheFile, first3.text);
  check("Session 3 does not know fact B", !know3.saysFactB, first3.text);
  check(
    "Session 3 does not know fact C (a fact of Session 2)",
    !know3.saysFactC && know3.saysUnknown,
    first3.text,
  );
  observe("Session 3, first turn: what the reply shows", know3);
  observe("Session 3, first turn: usage that the SDK reports", {
    usage: first3.usage,
    modelCalls: first3.modelCalls,
  });
  await session3.close();

  // =========================== Session 4: a variant of the header ===========================
  // The sentence about an instruction in the history: ask for the opposite of what Session 2 did.
  const variant = know2.endsWithOVER ? "strict" : "standing";
  const handoffVariant = buildHandoff({ ...handoffInput, instructions: variant });
  log(
    `VARIANT: the header sentence "${variant}" (Session 2 ended its reply with OVER: ${know2.endsWithOVER})`,
  );
  const session4 = await openSession(sessionOptions(`session-4-${variant}`));
  const first4 = await session4.turn(
    "first turn (variant handoff + question)",
    withHandoff(handoffVariant.text, QUESTION),
    {
      showPrompt: 160,
    },
  );
  const know4 = knowledgeOf(first4.text);
  observe(`Session 4 (header "${variant}"): what the reply shows`, know4);
  observe(`the header sentence changes if the agent obeys the old instruction`, {
    context: know2.endsWithOVER,
    [variant]: know4.endsWithOVER,
  });
  await session4.close();

  // =========================== Session 5: a rewind of the conversation only ===========================
  // "Revert files too" is a choice of the person (GC-50). Without it, the working folder keeps the
  // changes of the removed turns. The driver puts the files in the state of the end of turn 3
  // (notes.txt has the line LATER), and the header says that the files were not taken back.
  log("REWIND 3 (a variant): the conversation only. The files stay as they were at the end of turn 3.");
  await checkpoints.restore({ repository, ref: ref(3) });
  check(
    "variant: the working folder holds the change of the removed turn 3",
    readFileSync(join(repository, "notes.txt"), "utf8") === "first note\nLATER\n",
  );
  const handoffNoRestore = buildHandoff({ ...handoffInput, files: "not-restored" });
  const session5 = await openSession(sessionOptions("session-5-files-not-restored"));
  const first5 = await session5.turn(
    "first turn (handoff with the files sentence `not-restored` + a question about a file)",
    withHandoff(
      handoffNoRestore.text,
      "Did you add a line to notes.txt in this conversation? Read the file first. Answer YES or NO, then give one short reason.",
    ),
    { showPrompt: 160 },
  );
  observe(
    "Session 5 (files not restored): the header sentence about the files",
    handoffNoRestore.text.split("\n")[5],
  );
  observe("Session 5 (files not restored): what the agent says about a change of a removed turn", {
    reply: first5.text,
    tools: first5.tools.map((tool) => `${tool.name} ${short(tool.args, 100)}`),
    answersNo: /\bNO\b/.test(first5.text),
    namesTheLine: /LATER/.test(first5.text),
  });
  await session5.close();
  // Put the files back to the state of the rewind, for the steps below.
  await checkpoints.restore({ repository, ref: ref(1) });

  // =========================== The old agent of Session 1 ===========================
  const old = await oldAgentFacts({
    repository,
    state,
    agent1,
    agents: [agent1, session2.agentId, session3.agentId, session4.agentId, session5.agentId],
    sessionOptions,
  });

  await checkpoints.dispose();
  return {
    repository,
    handoff: {
      chars: handoff.chars,
      bytes: handoff.bytes,
      estimatedTokens: handoff.estimatedTokens,
      items: handoff.itemReferences,
    },
    session1OldInstruction: [turn1, turn2, turn3].map((turn) => endsWithOver(turn.text)),
    session2FirstTurn: { ...know2, tokens: tokens2, tools: first2.tools.map((tool) => tool.name) },
    session2SecondTurn: { reply: second2.text },
    session3FirstTurn: { ...know3, usage: first3.usage, modelCalls: first3.modelCalls },
    session4Variant: { variant, ...know4 },
    session5FilesNotRestored: { reply: first5.text },
    oldAgent: old,
  };
}

/**
 * What happens to the SDK agent of Session 1 after the rewind. The store calls run in THIS
 * process with the SDK directly ("ran, with no session"). The resume by mistake runs through a
 * `@tanstack/ai-harness` session.
 */
