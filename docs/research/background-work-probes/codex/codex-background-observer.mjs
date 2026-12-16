// PROTOTYPE, not for a pull request. The observer of background work of one
// app-server, and the calls that list and stop that work. A part of the probe
// adapter `codex-probe-adapter.mjs`. It reports the facts of
// `../shared/background-work.mjs`.

import { isRecord } from "./codex-connection.mjs";

/**
 * The observer of one app-server. It lives as long as the process, and
 * it reads each message of the server, also between turns. It keeps the
 * command items and the Subagent threads that run, and reports each
 * change as a fact of `../shared/background-work.mjs`.
 *
 * - A command: `item/started` of a `commandExecution` item starts an
 *   entry, and `item/completed` ends it. The id is the `processId` of
 *   the item (the `session_id` that `exec_command` gives the agent),
 *   else the item id. The entries that stay at `turn/completed` are the
 *   background work of the thread.
 * - A Subagent: each thread of this process that is not the thread of
 *   the session. Its `turn/started` starts an entry, and its
 *   `turn/completed` ends it.
 */
export function trackBackground(connection, config) {
  const fact = (entry) => config.onFact?.(entry);
  const state = {
    codexThreadId: undefined,
    /** The turn of the thread that runs. */
    turnId: undefined,
    hadTurn: false,
    /** Each command item that runs, by item id. */
    commands: new Map(),
    /** Each Subagent thread, by its Codex thread id. */
    subagents: new Map(),
    /** The entries that the adapter stops: each one ends as `stopped`. */
    stopping: new Set(),
    endReason: undefined,
  };
  connection.state = state;
  const subagentStarted = (id, native, more = {}) => {
    const known = state.subagents.get(id) ?? { id };
    Object.assign(known, more);
    state.subagents.set(id, known);
    if (known.running) return;
    known.running = true;
    fact({
      type: "background.started",
      id,
      kind: "subagent",
      ...(known.label ? { label: known.label } : {}),
      native,
    });
  };
  const subagentEnded = (id, outcome, native) => {
    const known = state.subagents.get(id);
    if (!known?.running) return;
    known.running = false;
    known.turnId = undefined;
    fact({
      type: "background.ended",
      id,
      outcome: state.stopping.has(id) ? "stopped" : outcome,
      native,
      afterItsTurn: state.turnId === undefined || known.parentTurnId !== state.turnId,
      ...(known.lastText ? { report: known.lastText } : {}),
    });
  };
  connection.observe = (message) => {
    const { method, params } = message;
    if (typeof method !== "string" || !isRecord(params)) return;
    const thread =
      typeof params.threadId === "string"
        ? params.threadId
        : isRecord(params.thread)
          ? params.thread.id
          : undefined;
    // Before `thread/start` answers, no Subagent thread can exist.
    const isRoot =
      thread === undefined || state.codexThreadId === undefined || thread === state.codexThreadId;
    const item = isRecord(params.item) ? params.item : undefined;
    if (isRoot && method === "turn/started") state.turnId = params.turn.id;
    if (state.hadTurn && state.turnId === undefined) {
      config.onBetweenTurns?.({
        method,
        isRequest: message.id !== undefined && message.id !== null,
        ...(thread ? { threadId: thread, ofThread: isRoot ? "session" : "other" } : {}),
        ...(params.turnId || params.turn?.id ? { turnId: params.turnId ?? params.turn.id } : {}),
        ...(item ? { itemType: item.type, itemId: item.id } : {}),
        ...(params.itemId ? { itemId: params.itemId } : {}),
        ...(item?.status ? { status: item.status } : {}),
        ...(params.turn?.status ? { status: params.turn.status } : {}),
        ...(isRecord(params.status) ? { status: params.status.type } : {}),
        ...(item?.processId || params.processId ? { processId: item?.processId ?? params.processId } : {}),
        ...(typeof item?.exitCode === "number" ? { exitCode: item.exitCode } : {}),
        ...(item?.tool ? { tool: item.tool } : {}),
        ...(item?.kind ? { kind: item.kind } : {}),
      });
    }
    if (isRoot && item?.type === "commandExecution") {
      if (method === "item/started") {
        const id = item.processId ?? item.id;
        state.commands.set(item.id, {
          id,
          itemId: item.id,
          processId: item.processId ?? null,
          command: item.command,
          turnId: params.turnId ?? state.turnId,
        });
        fact({
          type: "background.started",
          id,
          kind: "command",
          label: item.command,
          itemId: item.id,
          processId: item.processId ?? null,
          source: item.source,
          native: "item/started commandExecution",
        });
      } else if (method === "item/completed" && state.commands.has(item.id)) {
        const entry = state.commands.get(item.id);
        state.commands.delete(item.id);
        fact({
          type: "background.ended",
          id: entry.id,
          outcome: state.stopping.has(entry.id) ? "stopped" : item.exitCode === 0 ? "completed" : "failed",
          itemId: item.id,
          processId: item.processId ?? null,
          status: item.status,
          exitCode: item.exitCode ?? null,
          // The turn that started the command ended before the command.
          afterItsTurn: entry.turnId !== state.turnId,
          label: entry.command,
          output: String(item.aggregatedOutput ?? "").slice(-300),
          native: "item/completed commandExecution",
        });
      }
    }
    if (isRoot && item?.type === "collabAgentToolCall" && method === "item/completed") {
      // The spawn call of the parent names the new thread.
      for (const child of item.receiverThreadIds ?? []) {
        if (item.tool !== "spawnAgent") continue;
        const known = state.subagents.get(child) ?? { id: child };
        known.parentTurnId ??= params.turnId ?? state.turnId;
        state.subagents.set(child, known);
      }
    }
    if (!isRoot && thread) {
      if (method === "thread/started") {
        const known = state.subagents.get(thread) ?? { id: thread };
        known.label =
          params.thread.agentNickname ?? params.thread.agentRole ?? params.thread.name ?? "subagent";
        known.source = params.thread.source;
        known.parentTurnId ??= state.turnId;
        state.subagents.set(thread, known);
      }
      if (method === "turn/started") {
        subagentStarted(thread, "turn/started of a thread that is not the thread of the session", {
          turnId: params.turn.id,
        });
      }
      if (method === "item/completed" && item?.type === "agentMessage") {
        const known = state.subagents.get(thread);
        if (known) known.lastText = String(item.text ?? "").slice(-500);
      }
      if (method === "turn/completed") {
        subagentEnded(
          thread,
          params.turn.status === "completed"
            ? "completed"
            : params.turn.status === "interrupted"
              ? "stopped"
              : "failed",
          `turn/completed (${params.turn.status}) of a thread that is not the thread of the session`,
        );
      }
      if (method === "thread/closed") subagentEnded(thread, "stopped", "thread/closed");
    }
    if (
      isRoot &&
      method === "turn/completed" &&
      (state.turnId === undefined || params.turn.id === state.turnId)
    ) {
      state.turnId = undefined;
      state.hadTurn = true;
    }
  };
  connection.observeClose = () => {
    fact({
      type: "process.ended",
      reason: state.endReason ?? "the app-server process ended",
      commands: [...state.commands.values()].map((entry) => entry.id),
      subagents: [...state.subagents.values()].filter((entry) => entry.running).map((entry) => entry.id),
    });
    void connection.bridge?.close().catch(() => undefined);
  };
}

/** `thread/backgroundTerminals/list`: each page. */
export async function backgroundTerminals(adapter, threadId) {
  const state = adapter.stateOf(threadId);
  const all = [];
  let cursor;
  do {
    const page = await adapter.rpc(threadId, "thread/backgroundTerminals/list", {
      threadId: state.codexThreadId,
      ...(cursor ? { cursor } : {}),
    });
    all.push(...page.data);
    cursor = page.nextCursor;
  } while (cursor);
  return all;
}

/**
 * The entry of a command for the id that the agent knows: the
 * `session_id` of `exec_command`, which is the `processId` of Codex.
 * When Codex asked for an approval of the command, its `item/started`
 * had no `processId`, and no later notification of the item gives it
 * before the end of the command. Then `thread/backgroundTerminals/list`
 * gives the `processId` of each item.
 */
export async function commandOf(adapter, threadId, agentId) {
  const state = adapter.stateOf(threadId);
  if (!state) return undefined;
  const find = () =>
    [...state.commands.values()].find(
      (entry) =>
        String(entry.processId) === String(agentId) || entry.itemId === agentId || entry.id === agentId,
    );
  const known = find();
  if (known) return known;
  for (const terminal of await backgroundTerminals(adapter, threadId).catch(() => [])) {
    const entry = state.commands.get(terminal.itemId);
    if (entry && entry.processId === null) entry.processId = terminal.processId;
  }
  return find();
}

/** Stop ONE command of the list: `thread/backgroundTerminals/terminate`. */
export async function terminateBackground(adapter, threadId, id) {
  const state = adapter.stateOf(threadId);
  const entry = await commandOf(adapter, threadId, id);
  state.stopping.add(entry?.id ?? id);
  return adapter.rpc(threadId, "thread/backgroundTerminals/terminate", {
    threadId: state.codexThreadId,
    processId: String(entry?.processId ?? id),
  });
}

/**
 * Stop EACH item of background work of the thread: the commands with
 * `thread/backgroundTerminals/clean`, and each Subagent turn with
 * `turn/interrupt` on its thread.
 */
export async function stopBackground(adapter, threadId) {
  const state = adapter.stateOf(threadId);
  if (!state) return { commands: [], subagents: [] };
  const commands = [...state.commands.values()].map((entry) => entry.id);
  const subagents = [...state.subagents.values()].filter((entry) => entry.running);
  for (const id of commands) state.stopping.add(id);
  for (const entry of subagents) state.stopping.add(entry.id);
  const results = { commands, subagents: subagents.map((entry) => entry.id) };
  results.clean = await adapter
    .rpc(threadId, "thread/backgroundTerminals/clean", {
      threadId: state.codexThreadId,
    })
    .then(
      () => "ok",
      (error) => `failed: ${error.message}`,
    );
  const ok = () => "ok";
  const failed = (error) => `failed: ${error.message}`;
  // `turn/interrupt` ends the turn of a Subagent, and no command of it.
  // So each Subagent thread also gets a clean, after its interrupt.
  results.subagentThreads = await Promise.all(
    [...state.subagents.values()].map(async (entry) => ({
      id: entry.id,
      interrupt:
        entry.running && entry.turnId
          ? await adapter
              .rpc(threadId, "turn/interrupt", {
                threadId: entry.id,
                turnId: entry.turnId,
              })
              .then(ok, failed)
          : "no turn runs",
      clean: await adapter
        .rpc(threadId, "thread/backgroundTerminals/clean", {
          threadId: entry.id,
        })
        .then(ok, failed),
    })),
  );
  return results;
}
