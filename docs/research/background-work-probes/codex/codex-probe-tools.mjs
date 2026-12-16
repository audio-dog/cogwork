// PROTOTYPE, not for a pull request. The Tools of Cogwork that the cases of
// `real-codex.mjs` give the agent through the tool bridge (`mark`,
// `ask-person`), and the prompt parts that the cases share.

import { cogwork } from "./codex-probe-cogwork.mjs";
import { toolDefinition, at, log, THREAD, facts, later, settled } from "./codex-probe-setup.mjs";

// --- The Tools of Cogwork, through the tool bridge ---
const markCalls = [];
const mark = toolDefinition({
  name: "mark",
  description:
    'Mark one item of background work of this thread, then end your turn. The call returns at once. `mark: "wait"`: you wait for the item, so the thread shows as working until the item ends. `mark: "needs-person"`: the item needs the person. `id`: the id of the item. For a command that you started with exec_command and that still runs, the id is its session ID (the number in "Process running with session ID <number>").',
  inputSchema: {
    type: "object",
    properties: {
      id: { type: "string", description: "The id of the item of background work." },
      mark: { type: "string", enum: ["wait", "needs-person"] },
    },
    required: ["id", "mark"],
    additionalProperties: false,
  },
}).server(async (input) => {
  await settled();
  // The id that the agent knows of a command is the session ID of
  // `exec_command`. The adapter gives the entry of the list for it.
  const agentId = String(input.id);
  const command = await cogwork.adapter.commandOf(THREAD, agentId);
  const id = command?.id ?? agentId;
  const items = facts.state().background;
  const item = items.find((candidate) => candidate.id === id);
  markCalls.push({
    at: at(Date.now()),
    agentId,
    id,
    mark: input.mark,
    matched: item !== undefined,
    items: items.map((entry) => entry.id),
  });
  log(
    `TOOL mark ${JSON.stringify(input)} -> ${item ? `matches the ${item.kind} "${item.label}"` : `NO item has this id (the list: ${JSON.stringify(items.map((entry) => entry.id))})`}`,
  );
  if (!item) {
    return {
      ok: false,
      error: `No item of background work has the id ${id}.`,
      items: items.map(({ id: known, label }) => ({ id: known, label })),
    };
  }
  await later(() => facts.record({ type: "background.marked", id, mark: input.mark }));
  return { ok: true, id, mark: input.mark, item: item.label };
});

const questions = [];
const askPerson = toolDefinition({
  name: "ask-person",
  description: "Ask the person one question, and wait for the answer of the person.",
  inputSchema: {
    type: "object",
    properties: { question: { type: "string" } },
    required: ["question"],
    additionalProperties: false,
  },
}).server(async (input, context) => {
  const requestId = `question-${questions.length + 1}`;
  log(`TOOL ask-person ${JSON.stringify(input)}: the call waits for the person`);
  await later(() => facts.record({ type: "request.opened", requestId, kind: "question" }));
  const entry = { requestId, question: input.question, askedAt: Date.now() };
  const answer = await new Promise((done) => {
    entry.answer = done;
    questions.push(entry);
    context?.abortSignal?.addEventListener("abort", () => {
      entry.aborted = at(Date.now());
      log(
        `TOOL ask-person: the abort signal of the call fired after ${(Date.now() - entry.askedAt) / 1000} s`,
      );
      // Codex gave up the call: the request of the person closes.
      done(undefined);
    });
  });
  await later(() => facts.record({ type: "request.closed", requestId }));
  log(`TOOL ask-person returns ${JSON.stringify(answer)} after ${(Date.now() - entry.askedAt) / 1000} s`);
  if (answer === undefined) throw new Error("The call ended before the person answered.");
  return { answer };
});

const marker = () => String(1000 + Math.floor(Math.random() * 9000));
const BACKGROUND_RULES =
  "Use your exec_command tool with a yield time of 1000 ms, so that the command still runs when the tool call returns. Do not use nohup or `&`. Do not wait for the command, do not poll it, do not write to it, and do not stop it.";
const REPORT_RULE =
  "Later, a message will report that the command ended. When you get that message, do not run any command: reply with exactly `GOT <exit code> <last line of the output>`.";

export { markCalls, mark, questions, askPerson, marker, BACKGROUND_RULES, REPORT_RULE };
