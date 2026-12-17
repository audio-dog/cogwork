// PROTOTYPE for cogwork issue 1744. The native calls of Claude Code, on the Claude Agent SDK.
//
//   node claude-native.mjs 5     a native slash command as the first message (PH-42)
//   node claude-native.mjs 10    a lost native conversation (PH-03)
//   node claude-native.mjs 12    `forkSession` with `upToMessageId` (PH-80)
//
// A step that needs a model call reports `blocked` when the account is at its spend limit.
import { randomUUID } from "node:crypto";
import { existsSync, readdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { promptWithHandoff } from "./handoff.mjs";
import { makeThread, open, runCases, short, workFolder } from "./lib.mjs";

const CODENAME = "HELIOTROPE-47";
const BUILD = "7731";
const REGION = "eu-north-9";

const isBlocked = (turn) =>
  /spend limit|usage limit|rate limit/iu.test(`${turn.error?.message ?? ""} ${turn.text ?? ""}`);
const view = (turn) => ({
  text: short(turn.text ?? "", 300),
  error: turn.error,
  blocked: isBlocked(turn),
  usage: turn.usage,
});

/** The file of a native conversation: `~/.claude/projects/<folder>/<session id>.jsonl`. */
function sessionFile(sessionId) {
  const root = join(homedir(), ".claude", "projects");
  for (const folder of readdirSync(root)) {
    const file = join(root, folder, `${sessionId}.jsonl`);
    if (existsSync(file)) return file;
  }
  return undefined;
}

async function slashCommand() {
  const cwd = workFolder("5-claude");
  const thread = makeThread("thread-5-claude");
  thread.items.push(
    {
      ref: "thread-5-claude:1:0",
      turn: 1,
      kind: "user_message",
      text: `The codename of this project is ${CODENAME}. Then run /context to see the use.`,
      harness: "codex",
      model: "gpt-6.3-astra",
    },
    {
      ref: "thread-5-claude:1:1",
      turn: 1,
      kind: "assistant_message",
      text: "OK",
      harness: "codex",
      model: "gpt-6.3-astra",
    },
  );
  const steps = {};

  // A: the command alone opens the prompt. Claude Code runs it, with no model call.
  const alone = await open("claude-code", { label: "5-claude.alone", cwd });
  const command = await alone.turn("/context");
  steps.commandAlone = {
    ...view(command),
    commands: command.init?.slash_commands?.slice(0, 40),
    ranAsACommand:
      command.error === undefined && !isBlocked(command) && /context|tokens/iu.test(command.text),
  };

  // B: the same command after a handoff is text for the model, not a command.
  const after = await open("claude-code", { label: "5-claude.after-handoff", cwd });
  const forced = promptWithHandoff({
    thread,
    items: thread.items,
    cause: "harness_change",
    message: "placeholder",
  });
  const inline = await after.turn(forced.prompt.replace("placeholder", "/context"));
  steps.commandAfterAHandoff = {
    ...view(inline),
    wentToTheModel: isBlocked(inline) || (inline.usage?.outputTokens ?? 0) > 0,
  };

  // C: PH-42. The turn of the command gets no handoff, and the next turn carries it.
  const first = promptWithHandoff({
    thread,
    items: thread.items,
    cause: "harness_change",
    message: "/context",
  });
  steps.selection = {
    deferred: first.deferred === true,
    promptIsTheCommandOnly: first.prompt === "/context",
    quotedInTheHistory: forced.text.includes("/\u2060context"),
  };
  const question = "What is the codename of this project? Reply with the codename only.";
  const next = promptWithHandoff({ thread, items: thread.items, cause: "harness_change", message: question });
  const answer = await alone.turn(next.prompt);
  steps.nextTurnCarriesTheHandoff = { ...view(answer), knowsFact: answer.text.includes(CODENAME) };
  const blocked = isBlocked(answer);
  return {
    pass:
      steps.commandAlone.ranAsACommand &&
      steps.selection.deferred &&
      (blocked || steps.nextTurnCarriesTheHandoff.knowsFact),
    blocked,
    note: `the command alone ran as a command: ${steps.commandAlone.ranAsACommand}; after a handoff it went to the model: ${steps.commandAfterAHandoff.wentToTheModel}; the next turn knows the fact: ${blocked ? "BLOCKED by the spend limit" : steps.nextTurnCarriesTheHandoff.knowsFact}`,
    steps,
  };
}

async function lostConversation() {
  const cwd = workFolder("10-claude");
  const thread = makeThread("thread-10-claude");
  const first = await open("claude-code", { label: "10-claude.first", cwd });
  const message = `Two facts of this project: its codename is ${CODENAME}, and its build number is ${BUILD}. Reply with OK only.`;
  const turn = await first.turn(message);
  thread.add(first, message, turn);
  // At the spend limit the turn throws, and the result of the SDK still names the native conversation.
  const native = first.native ?? turn.result?.session_id ?? turn.init?.session_id;
  const steps = { firstTurn: view(turn), native };
  if (native === undefined) return { pass: false, note: "the first turn gave no native handle", steps };
  const file = sessionFile(native);
  steps.fileOfTheNativeConversation = file?.replace(homedir(), "~");
  if (file === undefined) return { pass: false, note: "no file for the native conversation", steps };

  // Remove the one file of this native conversation. It is a file that this script made.
  rmSync(file);
  const lost = await open("claude-code", { label: "10-claude.lost", cwd, native });
  steps.resumeOfRemovedFile = view(
    await lost.turn("What is the build number of this project? Reply with the number only."),
  );
  const unknown = await open("claude-code", { label: "10-claude.unknown-id", cwd, native: randomUUID() });
  steps.resumeOfUnknownId = view(await unknown.turn("Reply with OK only."));
  const bad = await open("claude-code", { label: "10-claude.bad-id", cwd, native: "not-a-session-id" });
  steps.resumeOfBadId = view(await bad.turn("Reply with OK only."));

  // The turn continues in a new Session, with a handoff (PH-03, PH-10).
  const recovered = await open("claude-code", { label: "10-claude.recovered", cwd });
  const question = "What is the build number of this project? Reply with the number only.";
  const handoff = promptWithHandoff({ thread, items: thread.items, cause: "recovery", message: question });
  const answer = await recovered.turn(handoff.prompt);
  steps.recovery = { ...view(answer), knowsFact: answer.text.includes(BUILD) };
  const blocked = isBlocked(answer);
  const lostIsAnError = steps.resumeOfRemovedFile.error !== undefined && !steps.resumeOfRemovedFile.blocked;
  return {
    pass: lostIsAnError && (blocked || steps.recovery.knowsFact),
    blocked,
    note: `resume of the removed file: ${steps.resumeOfRemovedFile.error?.message ?? "no error"}; the new Session knows the fact: ${blocked ? "BLOCKED by the spend limit" : steps.recovery.knowsFact}`,
    steps,
  };
}

async function nativeFork() {
  const cwd = workFolder("12-claude");
  const parent = await open("claude-code", { label: "12-claude.parent", cwd });
  const facts = [
    `Fact one of this project: the codename is ${CODENAME}. Reply with OK only.`,
    `Fact two of this project: the build number is ${BUILD}. Reply with OK only.`,
    `Fact three of this project: the deploy region is ${REGION}. Reply with OK only.`,
  ];
  const turns = [];
  for (const message of facts) {
    const turn = await parent.turn(message);
    if (parent.native === undefined) parent.native = turn.result?.session_id ?? turn.init?.session_id;
    turns.push(view(turn));
  }
  const native = parent.native;
  const { forkSession, getSessionMessages } = parent.sdk;
  const steps = { turns, native };
  const textOf = (message) => JSON.stringify(message.message ?? message);
  const before = await getSessionMessages(native, { dir: cwd });
  steps.parentMessages = before.map((message) => ({
    type: message.type,
    uuid: message.uuid,
    text: short(textOf(message), 90),
  }));
  // The fork point: the last message before the user message of the third turn.
  const third = before.findIndex((message) => message.type === "user" && textOf(message).includes(REGION));
  if (third < 1)
    return { pass: false, note: "the transcript of the parent does not have the three turns", steps };
  const upToMessageId = before[third - 1].uuid;
  let fork;
  try {
    fork = await forkSession(native, { dir: cwd, upToMessageId });
  } catch (error) {
    steps.forkError = { name: error.name, message: error.message };
    return { pass: false, note: `forkSession failed: ${error.message}`, steps };
  }
  const copied = await getSessionMessages(fork.sessionId, { dir: cwd });
  const all = copied.map(textOf).join("\n");
  steps.fork = {
    sessionId: fork.sessionId,
    isNew: fork.sessionId !== native,
    messages: copied.length,
    ofParent: before.length,
    holds: { one: all.includes(CODENAME), two: all.includes(BUILD), three: all.includes(REGION) },
    newIds: copied.every((message) => !before.some((other) => other.uuid === message.uuid)),
    parentAfter: (await getSessionMessages(native, { dir: cwd })).length,
  };
  try {
    await forkSession(native, { dir: cwd, upToMessageId: randomUUID() });
    steps.forkAtUnknownMessage = "no error";
  } catch (error) {
    steps.forkAtUnknownMessage = { name: error.name, message: error.message };
  }
  // The question to the fork needs a model call.
  const session = await open("claude-code", { label: "12-claude.fork", cwd, native: fork.sessionId });
  const answer = await session.turn(
    "Which facts of this project do you know? List each fact. Do not guess a fact that you do not know.",
  );
  const knows = {
    one: answer.text.includes(CODENAME),
    two: answer.text.includes(BUILD),
    three: answer.text.includes(REGION),
  };
  steps.question = { ...view(answer), knows };
  const blocked = isBlocked(answer);
  const copiedRight = steps.fork.holds.one && steps.fork.holds.two && !steps.fork.holds.three;
  return {
    pass: copiedRight && (blocked || (knows.one && knows.two && !knows.three)),
    blocked,
    note: `the fork holds ${JSON.stringify(steps.fork.holds)} in ${steps.fork.messages} of ${steps.fork.ofParent} messages; the agent of the fork knows: ${blocked ? "BLOCKED by the spend limit" : JSON.stringify(knows)}`,
    steps,
  };
}

await runCases("claude-native", {
  "5-claude-slash-command": slashCommand,
  "10-claude-lost": lostConversation,
  "12-claude-fork": nativeFork,
});
process.exit(0);
