// PROTOTYPE, not for a pull request. The parts that each case file uses: the grant of a Cursor
// thread, the words of a prompt for each route, and the frame of a case.
import { openProcess } from "./harness-process.mjs";
import { check, endCase, startCase } from "./probe-kit.mjs";

/** The Tools of each probe thread. */
export const BASE_TOOLS = [
  "thread-read",
  "thread-attachment",
  "thread-mark",
  "thread-start",
  "wait-seconds",
  "fail-with-retry",
  "outside-write",
];
/** A Cursor thread also lists the question Tool. */
export const CURSOR_TOOLS = [...BASE_TOOLS, "ask-person"];

/** How a prompt names a Tool of Cogwork on each route. */
export const toolWords = (route, name) =>
  route === "M" ? `the tool \`${name}\` of the MCP server \`cogwork\`` : `your custom tool \`${name}\``;

/**
 * A turn that asks the agent for the text of a failed call. The SDK update of a failed call can
 * have less text than the agent receives, so the agent is the one source of that text.
 */
export async function askForTheErrorText(harnessProcess, tool, label) {
  const turn = await harnessProcess.turn(
    `Write the exact, full text that your last failed call of \`${tool}\` returned to you. Do not call a tool. Do not add other text.`,
    { label, timeoutMs: 90_000 },
  );
  return turn.text;
}

/** The text of a tool call result as the SDK update gives it. */
export function resultTextOf(call) {
  const result = call?.result;
  if (result === undefined) return "";
  if (result.status === "error") return String(result.error?.message ?? JSON.stringify(result.error));
  const content = result.value?.content ?? result.value?.result?.content;
  if (Array.isArray(content)) {
    return content
      .map((part) => part.text?.text ?? part.text ?? (part.image ? "(image)" : JSON.stringify(part)))
      .join("\n");
  }
  return JSON.stringify(result.value ?? result);
}

/**
 * The frame of a case: start it, run `body`, end each Harness process, and print the result.
 * `body` gets the case and `open`, which starts a Harness process that the frame ends.
 */
export async function runCase(name, body, options) {
  const context = await startCase(name, options);
  const processes = [];
  const open = async (processOptions) => {
    const harnessProcess = await openProcess(context, processOptions);
    processes.push(harnessProcess);
    return harnessProcess;
  };
  let summary = {};
  try {
    summary = (await body(context, open)) ?? {};
  } catch (error) {
    check(false, "the case ran to its end", String(error?.stack ?? error));
  }
  for (const harnessProcess of processes) await harnessProcess.close().catch(() => undefined);
  await endCase(context, summary);
}
