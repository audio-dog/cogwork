// PROTOTYPE, not for a pull request. The parts that each case uses: the check that the account can
// run a model turn, and one function that calls a Tool in one of two ways.
//
// - The agent way: one turn of the model. The agent calls the Tool. This is the case of the ticket.
// - The host way: the control request `mcp_call`. Claude Code calls the Tool with its own MCP
//   client, with no model turn. It proves what the MCP client of Claude Code does on the wire. It
//   does not prove what the agent sees, says or does.
//
// A case uses the agent way when the account can run a turn. If it cannot, the case uses the host
// way and reports the agent part as BLOCKED, with the exact text of the refusal.
import { spawnSync } from "node:child_process";

import { firstResultOf, textOfResult } from "./claude-process.mjs";
import { claudeExecutable, log, model, modelAccessEnv, recordLine, work } from "./probe-setup.mjs";

export const agent = { ready: false, blockedBy: undefined };

/** One very small turn with `claude -p`: can this account run the model now? */
export function preflight() {
  if (process.env.AGENT === "off") {
    agent.blockedBy = "AGENT=off: the driver did not try a model turn";
  } else {
    const ran = spawnSync(
      claudeExecutable,
      ["-p", "Reply with exactly: PONG", "--model", model, "--setting-sources", ""],
      { cwd: work, encoding: "utf8", timeout: 90_000, env: { ...process.env, ...modelAccessEnv } },
    );
    const said = `${ran.stdout ?? ""}${ran.stderr ?? ""}`.trim();
    agent.ready = ran.status === 0 && /PONG/.test(said);
    if (!agent.ready) agent.blockedBy = `\`claude -p\` (exit code ${ran.status}) said: ${said}`;
  }
  log(
    agent.ready
      ? "PREFLIGHT the account can run a model turn: each case uses the agent way"
      : `PREFLIGHT BLOCKED: the account cannot run a model turn. ${agent.blockedBy}`,
  );
  if (!agent.ready)
    log("PREFLIGHT each case uses the host way (`mcp_call`, no model turn) for the wire facts");
  return agent;
}

export const name = (tool) => `mcp__cogwork__${tool}`;

export const recordsOf = async (daemon, thread) =>
  (await daemon.control.records()).filter((record) => record.thread === thread);

export const logRecords = (records) => {
  for (const record of records) log(`RECORD ${JSON.stringify(recordLine(record))}`);
  return records;
};

const parse = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/**
 * Call one Tool, in the agent way or in the host way. The result has the same fields for the two:
 * `via`, `ok`, `text` (the text that came back), `value` (the text as JSON), and `said` (the reply
 * of the agent; the host way has none).
 *
 * `after`: what the agent must reply after the call. `host`: more members of `mcp_call`.
 */
export async function useTool(
  claude,
  tool,
  input,
  { after = "Then reply with exactly: DONE.", host = {}, timeoutMs } = {},
) {
  if (agent.ready) {
    const turn = await claude.turn(
      `Call the tool ${name(tool)} one time with this input: ${JSON.stringify(input)}. ${after}`,
      timeoutMs ? { timeoutMs } : {},
    );
    const toolResult = firstResultOf(turn, name(tool));
    const text = textOfResult(toolResult);
    return {
      via: "agent",
      ok: toolResult !== undefined && toolResult.is_error !== true,
      text,
      value: parse(text),
      said: turn.text,
      toolResult,
      turn,
    };
  }
  const call = await claude.hostCall(name(tool), input, host, timeoutMs ?? 60_000);
  const content = call.response?.content;
  const text = call.ok
    ? typeof content === "string"
      ? content
      : (content ?? [])
          .filter((part) => part.type === "text")
          .map((part) => part.text)
          .join("\n")
    : call.error;
  return {
    via: "host",
    ok: call.ok && call.response?.isError !== true,
    text,
    value: parse(text),
    said: undefined,
    seconds: call.seconds,
    response: call.response,
  };
}

/** Each call of one Tool in a turn, with its result. A turn can have a `ToolSearch` call also. */
export const callsOf = (turn, toolName) =>
  turn.toolUses
    .filter((use) => use.name === toolName)
    .map((use) => ({ use, result: turn.toolResults.find((item) => item.tool_use_id === use.id) }));

export const usedToolSearch = (turn) => turn.toolUses.some((use) => use.name === "ToolSearch");

/** The label of a result: which way gave it. */
export const way = () => (agent.ready ? "the agent" : "Claude Code (host call, no model turn)");

/** Report an agent part that did not run. */
export const skipAgentPart = (what) => log(`AGENT PART BLOCKED: ${what}. ${agent.blockedBy}`);
