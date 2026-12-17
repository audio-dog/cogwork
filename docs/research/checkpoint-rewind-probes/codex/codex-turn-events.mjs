// PROTOTYPE, not for a pull request. The notifications of the server in one
// turn, as the events that the translator of `@tanstack/ai-codex` reads, and
// the end of the turn. A part of the probe adapter `codex-probe-adapter.mjs`.
// It is the module of the probe of "background work" (#1718), with two
// additions: `thisTurn.moving` (a move of the thread in the turn: the end of
// the Codex turn or of the process does not end the turn of the session), and
// `thisTurn.openItems` (the items that started and did not complete).

import { INTERRUPT_GRACE_MS, isRecord, sleep } from "./codex-connection.mjs";

/** The events for the translator: a stream that the reader of the process fills. */
export function eventQueue() {
  const items = [];
  let wake;
  let ended = false;
  let failure;
  const notify = () => {
    wake?.();
    wake = undefined;
  };
  return {
    push(item) {
      if (ended) return;
      items.push(item);
      notify();
    },
    close() {
      ended = true;
      notify();
    },
    fail(error) {
      if (ended) return;
      failure = error;
      ended = true;
      notify();
    },
    async *[Symbol.asyncIterator]() {
      for (;;) {
        while (items.length > 0) yield items.shift();
        if (ended) {
          if (failure) throw failure;
          return;
        }
        await new Promise((resolve) => {
          wake = resolve;
        });
      }
    },
  };
}

/** An item of the app-server, as the item of `codex exec` that the translator reads. */
function toThreadItem(item) {
  const failed = item.status === "failed" || item.status === "declined";
  const status = failed ? "failed" : item.status;
  switch (item.type) {
    case "agentMessage":
      return { id: item.id, type: "agent_message", text: item.text ?? "" };
    case "reasoning": {
      const text = [...(item.summary ?? []), ...(item.content ?? [])].join("\n");
      return text === "" ? undefined : { id: item.id, type: "reasoning", text };
    }
    case "commandExecution":
      return {
        id: item.id,
        type: "command_execution",
        command: item.command,
        aggregated_output: item.aggregatedOutput ?? "",
        ...(typeof item.exitCode === "number" ? { exit_code: item.exitCode } : {}),
        status,
      };
    case "fileChange":
      return {
        id: item.id,
        type: "file_change",
        changes: (item.changes ?? []).map((change) => ({
          path: change.path,
          kind: isRecord(change.kind) ? change.kind.type : change.kind,
        })),
        status,
      };
    case "mcpToolCall":
      return {
        id: item.id,
        type: "mcp_tool_call",
        server: item.server,
        tool: item.tool,
        arguments: item.arguments,
        ...(item.result
          ? {
              result: {
                content: item.result.content,
                structured_content: item.result.structuredContent,
              },
            }
          : {}),
        ...(item.error ? { error: item.error } : {}),
        status,
      };
    case "webSearch":
      return { id: item.id, type: "web_search", query: item.query };
    default:
      return undefined;
  }
}

/**
 * The functions of the turn `thisTurn` that read the connection: `release`,
 * `onTurnCompleted`, `onNotification`, `onClose`, `onAbort`.
 */
export function turnEvents(thisTurn) {
  const { adapter, config, threadId, perTurn, events, deliveries, agentText, givenUp, took } = thisTurn;
  const { settle, failDeliveries, noMoreSteers, takeSteers } = thisTurn;

  // --- The end of the turn ---
  const release = () => {
    if (!thisTurn.connection) return;
    thisTurn.connection.onServerRequest = undefined;
    thisTurn.connection.onNotification = undefined;
    thisTurn.connection.onClose = () => {
      if (adapter.connections.get(threadId) === thisTurn.connection) {
        adapter.connections.delete(threadId);
      }
    };
  };
  const onTurnCompleted = (turn) => {
    // A move: the Codex turn ended because the adapter interrupted it. The
    // turn of the session continues with the next Codex turn.
    if (thisTurn.moving) {
      thisTurn.onMovedTurnEnd?.(turn);
      return;
    }
    thisTurn.turnDone = true;
    noMoreSteers();
    // `interruptForStop`: the stream stays open until the session
    // cancels the turn. Else the session ends the turn now, and runs
    // each steer that waits as the next turn.
    if (thisTurn.holdEnd) return;
    failDeliveries("The turn ended before Codex took the steer.");
    if (turn.status === "completed") {
      events.push({ type: "turn.completed", ...(thisTurn.usage ? { usage: thisTurn.usage } : {}) });
    } else if (!thisTurn.aborted) {
      events.push({
        type: "turn.failed",
        error: {
          message: turn.error?.message ?? thisTurn.lastError ?? `Codex turn ${turn.status}`,
        },
      });
    }
    events.close();
    if (perTurn) thisTurn.connection.end();
    else release();
  };

  // --- A notification of the server ---
  const onNotification = ({ method, params }) => {
    if (!isRecord(params)) return;
    if (
      typeof params.threadId === "string" &&
      thisTurn.codexThreadId !== undefined &&
      params.threadId !== thisTurn.codexThreadId
    ) {
      return;
    }
    if (method === "turn/started") {
      // The response of `turn/start` has the same id. The first one wins.
      if (thisTurn.turnId === undefined && thisTurn.codexThreadId !== undefined) {
        thisTurn.turnId = params.turn.id;
        takeSteers();
      }
      return;
    }
    if (method === "item/agentMessage/delta") {
      const text = (agentText.get(params.itemId) ?? "") + params.delta;
      agentText.set(params.itemId, text);
      events.push({
        type: "item.updated",
        item: { id: params.itemId, type: "agent_message", text },
      });
      return;
    }
    if (method === "item/started" || method === "item/completed") {
      const item = params.item;
      if (item.type === "userMessage") {
        // Codex recorded a user message. For a steer, the model reads
        // it in its next request.
        if (typeof item.clientId === "string" && deliveries.has(item.clientId)) {
          config.onSteer?.({ clientId: item.clientId, state: "recorded" });
          took(1);
          settle(item.clientId);
        } else if (typeof item.clientId === "string" && givenUp.has(item.clientId)) {
          // The window of a Stop: Codex recorded a steer after the
          // layer above gave it up, and before `turn/interrupt`.
          givenUp.delete(item.clientId);
          config.onSteer?.({ clientId: item.clientId, state: "recorded-after-give-up" });
        }
        return;
      }
      config.onItem?.(method, item);
      const mapped = toThreadItem(item);
      if (!mapped) return;
      if (method === "item/started") thisTurn.openItems.set(mapped.id, mapped);
      else thisTurn.openItems.delete(mapped.id);
      events.push({
        type: method === "item/started" ? "item.started" : "item.completed",
        item: mapped,
      });
      return;
    }
    if (method === "thread/tokenUsage/updated") {
      // ponytail: the total of the thread, not of this turn.
      const total = params.tokenUsage.total;
      thisTurn.usage = {
        input_tokens: total.inputTokens,
        cached_input_tokens: total.cachedInputTokens,
        output_tokens: total.outputTokens,
        reasoning_output_tokens: total.reasoningOutputTokens,
      };
      return;
    }
    if (method === "error") {
      if (!params.willRetry) thisTurn.lastError = params.error?.message;
      return;
    }
    if (method === "turn/completed") {
      if (thisTurn.turnId !== undefined && params.turn.id !== thisTurn.turnId) return;
      onTurnCompleted(params.turn);
    }
  };

  // The process ended. Before `turn/completed`, that is a failed turn:
  // the exit code of the sandbox does not show a failure.
  const onClose = () => {
    if (adapter.connections.get(threadId) === thisTurn.connection) {
      adapter.connections.delete(threadId);
    }
    if (thisTurn.turnDone) return;
    // A move: the adapter ended the process, and it starts the next one.
    if (thisTurn.moving) return;
    thisTurn.turnDone = true;
    noMoreSteers();
    failDeliveries("The app-server ended before Codex took the steer.");
    if (thisTurn.aborted) events.close();
    else events.fail(new Error("The app-server ended before turn/completed."));
  };

  // --- An abort: `turn/interrupt`, then the end of stdin, then a kill ---
  const onAbort = () => {
    if (thisTurn.aborted) return;
    thisTurn.aborted = true;
    noMoreSteers();
    failDeliveries("The turn stopped.");
    void (async () => {
      if (thisTurn.connection && thisTurn.codexThreadId && thisTurn.turnId && !thisTurn.turnDone) {
        await Promise.race([
          thisTurn.connection
            .call("turn/interrupt", { threadId: thisTurn.codexThreadId, turnId: thisTurn.turnId })
            .catch(() => undefined),
          sleep(INTERRUPT_GRACE_MS),
        ]);
        // `turn/completed` with the status `interrupted` comes after it.
        const until = Date.now() + INTERRUPT_GRACE_MS;
        while (!thisTurn.turnDone && Date.now() < until) await sleep(20);
      }
      events.close();
      // An interrupted turn leaves the process of a session open.
      if (perTurn || !thisTurn.turnDone) thisTurn.connection?.end();
      else if (thisTurn.holdEnd) release();
    })();
  };
  return { release, onTurnCompleted, onNotification, onClose, onAbort };
}
