// PROTOTYPE, not for a pull request. The turns of one Harness process of the Codex adapter: the
// start of a turn, the notifications that make its facts, and the requests of the server (an
// approval request of Codex for a call of an MCP tool is `mcpServer/elicitation/request`).
import { EFFORT, MODEL, at, log, short, sleep } from "./codex-probe-setup.mjs";

const textInput = (text) => ({ type: "text", text, text_elements: [] });

const rawTools = new Set([
  "function_call",
  "function_call_output",
  "custom_tool_call",
  "custom_tool_call_output",
]);

/** The methods of `harness` that run a turn. `daemon` gives the records of the Tool host. */
export function turnsOf(harness, daemon) {
  const { connection } = harness;
  /** The turn that runs. */
  let live;

  connection.onNotification = ({ method, params }) => {
    if (method === "mcpServer/startupStatus/updated" && params.name === "cogwork") {
      harness.startup.push({
        at: at(),
        status: params.status,
        error: params.error,
        failureReason: params.failureReason,
      });
    }
    if (!live || params?.threadId !== harness.codexThreadId) return;
    const item = params.item;
    if (method === "item/started" && item?.type === "mcpToolCall") {
      live.started.push({ at: at(), id: item.id, server: item.server, tool: item.tool });
      for (const waiter of live.waiters.splice(0)) waiter(item);
    }
    if (method === "item/completed" && item?.type === "mcpToolCall") {
      const { id, server, tool, status, arguments: input, readOnlyHint, result, error, durationMs } = item;
      live.mcpItems.push({
        at: at(),
        id,
        server,
        tool,
        status,
        input,
        readOnlyHint,
        durationMs,
        result,
        error,
      });
    }
    if (method === "item/completed" && item?.type === "agentMessage") {
      live.messages.push({ phase: item.phase ?? null, text: item.text });
    }
    if (
      method === "item/completed" &&
      !["mcpToolCall", "agentMessage", "userMessage", "reasoning"].includes(item?.type)
    ) {
      live.otherItems.push({ type: item?.type, summary: short(item, 300) });
    }
    if (method === "rawResponseItem/completed" && rawTools.has(item?.type)) live.raw.push(item);
    // A tool search of the model: the query, and the tools of the namespace `mcp__cogwork` that it gave.
    if (method === "rawResponseItem/completed" && item?.type === "tool_search_call")
      live.searches.push({ query: item.arguments?.query });
    if (method === "rawResponseItem/completed" && item?.type === "tool_search_output") {
      const found = (item.tools ?? []).find((entry) => entry.name === "mcp__cogwork")?.tools ?? [];
      Object.assign(live.searches.at(-1) ?? {}, { cogworkTools: found.map((tool) => tool.name) });
    }
    if (method.startsWith("item/autoApprovalReview/")) live.reviews.push({ at: at(), method, params });
    if (method === "error") live.errors.push(params);
    if (method === "turn/completed") {
      live.status = params.turn.status;
      live.error = params.turn.error ?? undefined;
      live.endedAt = at();
      live.end(live);
    }
  };

  connection.onServerRequest = async ({ id, method, params }) => {
    if (method === "mcpServer/elicitation/request") {
      // How many calls of this Tool the Tool host has before the answer: the Tool must not run first.
      const tool = params._meta?.tool_name;
      const before = (await daemon.control.records().catch(() => [])).filter(
        (record) => record.process === harness.name && record.tool === tool,
      ).length;
      // Full access: the adapter accepts with no person, as t3code does. Below Full access the
      // person answers. In this probe the person answers after 1 second.
      const who = harness.mode === "full-access" ? "the adapter (Full access)" : "the person";
      const action = harness.mode === "full-access" || harness.person === "accept" ? "accept" : "decline";
      live?.elicitations.push({ at: at(), who, action, tool, callsOfTheToolBeforeTheAnswer: before, params });
      log(`ELICITATION ${harness.name}: "${params.message}" -> ${who} answers ${action}`);
      if (who === "the person") await sleep(1000);
      return connection.respond(
        id,
        action === "accept" ? { action: "accept", content: {} } : { action: "decline" },
      );
    }
    if (method === "item/commandExecution/requestApproval" || method === "item/fileChange/requestApproval") {
      live?.otherRequests.push({ at: at(), method, params: short(params, 300) });
      return connection.respond(id, { decision: "decline" });
    }
    if (method === "item/permissions/requestApproval") {
      live?.otherRequests.push({ at: at(), method, params: short(params, 300) });
      return connection.respond(id, { permissions: {}, scope: "turn" });
    }
    live?.otherRequests.push({ at: at(), method });
    return connection.refuse(id, `The probe does not answer ${method}.`);
  };

  /**
   * Start one turn. `done` resolves with the facts of the turn. `toolStarted()` resolves when the
   * next call of an MCP tool starts. After `timeoutMs` with no end, the driver interrupts the turn.
   */
  async function begin(prompt, { timeoutMs = 180_000, collaborationMode } = {}) {
    const turn = {
      prompt,
      startedAt: at(),
      started: [],
      waiters: [],
      mcpItems: [],
      raw: [],
      searches: [],
      elicitations: [],
      reviews: [],
      messages: [],
      otherItems: [],
      otherRequests: [],
      errors: [],
      status: undefined,
    };
    const done = new Promise((end) => {
      turn.end = end;
    });
    live = turn;
    log(`PERSON ${harness.name} sends: ${prompt}`);
    const closed = connection.closed.then(() => {
      turn.status ??= "the process ended";
      return turn;
    });
    const response = await connection.call("turn/start", {
      threadId: harness.codexThreadId,
      input: [textInput(prompt)],
      effort: EFFORT,
      ...(collaborationMode
        ? {
            collaborationMode: {
              mode: collaborationMode,
              settings: { model: MODEL, reasoning_effort: EFFORT, developer_instructions: null },
            },
          }
        : {}),
    });
    turn.id = response.turn.id;
    const timer = setTimeout(() => {
      log(
        `TURN TIMEOUT ${harness.name}: no end after ${timeoutMs / 1000} s; the driver sends turn/interrupt`,
      );
      connection
        .call("turn/interrupt", { threadId: harness.codexThreadId, turnId: turn.id })
        .catch(() => undefined);
    }, timeoutMs);
    return {
      turn,
      toolStarted: () => new Promise((resolve) => turn.waiters.push(resolve)),
      done: Promise.race([done, closed]).then((ended) => {
        clearTimeout(timer);
        if (live === turn) live = undefined;
        // The reply: the last message of the agent (its phase is `final_answer`).
        ended.reply = ended.messages.at(-1)?.text ?? "";
        log(
          `REPLY ${harness.name} (turn ${ended.status}${ended.error ? `, error ${short(ended.error, 300)}` : ""}): ${ended.reply}`,
        );
        return ended;
      }),
    };
  }

  return { begin, turn: async (prompt, options) => (await begin(prompt, options)).done };
}

/** The JSON of a text. `undefined`: the text is no JSON (an error text of Codex), or there is no text. */
export const jsonOf = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/**
 * The facts of the MCP tool calls of a turn, as the app-server gave them. The endpoint sends no
 * structured content: `value` is the JSON of the first text part of the result.
 */
export const callsOf = (turn) =>
  turn.mcpItems.map(({ tool, status, input, readOnlyHint, durationMs, result, error }) => ({
    tool,
    status,
    input,
    readOnlyHint,
    durationMs,
    isError: result?.isError,
    text: result?.content?.filter((part) => part.type === "text").map((part) => part.text),
    contentTypes: result?.content?.map((part) => part.type),
    value: jsonOf(result?.content?.find((part) => part.type === "text")?.text),
    structuredContent: result?.structuredContent ?? null,
    error,
  }));

/** What the model sent and got for each tool call of a turn (the raw items of the Responses API). */
export const rawOf = (turn) =>
  turn.raw.map((item) =>
    item.type.endsWith("_output")
      ? { type: item.type, call_id: item.call_id, output: item.output }
      : {
          type: item.type,
          call_id: item.call_id,
          namespace: item.namespace,
          name: item.name,
          arguments: item.arguments ?? item.input,
        },
  );

/** Log what a turn gave: the items of the app-server, and what the model sent and got. */
export function logTurn(turn) {
  log("CALLS (the mcpToolCall items of the app-server):", JSON.stringify(callsOf(turn)));
  log(
    "MODEL (the raw items of the tool calls: what the agent sent and what it received):",
    JSON.stringify(rawOf(turn)),
  );
}
