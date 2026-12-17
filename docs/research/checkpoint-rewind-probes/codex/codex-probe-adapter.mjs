// PROTOTYPE, not for a pull request. A minimal text adapter that runs Codex
// turns through `codex app-server` (JSON-RPC, one JSON object on each line of
// stdio). It is the probe adapter of "background work" (#1718), cut down: one
// app-server process for each thread, kept in the adapter object across
// turns. A later turn uses it again; with no process, a new process calls
// `thread/resume`.
//
// What this copy adds for "the checkpoint and the rewind" (#1741):
// - `rpc(threadId, method, params)`: a call on the connection between turns.
// - `rewind(threadId, { keepTurns })`: the native rewind of the conversation,
//   `thread/turns/list` then `thread/revert`.
// - `folders`: the working folder of a thread is a value that a move can
//   change.
// - `move(threadId, { cwd, text, how })`: a move of the thread into a new
//   working folder in the middle of a turn (`codex-turn-move.mjs`).
//
// The parts of the adapter, one module for each concept:
// - `codex-connection.mjs`: the process and JSON-RPC on its stdio.
// - `codex-turn-start.mjs`: the start of a turn (the process, the tool
//   bridge, the Codex thread, `turn/start`).
// - `codex-turn-events.mjs`: the notifications of a turn as the events of the
//   translator, and the end of the turn.
// - `codex-turn-requests.mjs`: the requests of the server in a turn.
// - `codex-turn-steers.mjs`: the steers of a turn.
// - `codex-turn-move.mjs`: a move in a turn.
//
// The module has no import of a TanStack AI package. The driver gives each
// one in `deps`.

import { wireOf } from "./codex-connection.mjs";
import { eventQueue, turnEvents } from "./codex-turn-events.mjs";
import { turnMove } from "./codex-turn-move.mjs";
import { turnRequests } from "./codex-turn-requests.mjs";
import { textOf, turnStart } from "./codex-turn-start.mjs";
import { turnSteers } from "./codex-turn-steers.mjs";

/**
 * `deps`, from the TanStack AI packages: `EventType`, `BaseTextAdapter`,
 * `SandboxCapability`, `getSandbox`, `getLiveTurn`, `translateThreadEvents`,
 * `nodeHttpBridgeProvisioner`, `createBridgeEventChannel`,
 * `mergeChunkStreams`.
 */
export function makeCodexProbe(deps) {
  const {
    EventType,
    BaseTextAdapter,
    SandboxCapability,
    getSandbox,
    getLiveTurn,
    translateThreadEvents,
    mergeChunkStreams,
  } = deps;

  class CodexProbeTextAdapter extends BaseTextAdapter {
    name = "codex-probe";
    // A harness adapter: it runs the agent CLI in the sandbox.
    requires = [SandboxCapability];
    /** The Codex thread of each thread, in memory. */
    threads = new Map();
    /** How many user messages of each thread the Codex thread has. */
    taken = new Map();
    /** The open app-server of each thread. */
    connections = new Map();
    /** The tool bridge of each thread, for the life of the adapter. */
    bridges = new Map();
    /** The tools of the turn that runs, for the bridge. */
    liveTools = new Map();
    /** The working folder of each thread, when it is not `config.cwd`. */
    folders = new Map();
    /** The turn of each thread that runs. */
    activeTurns = new Map();

    constructor(config, model) {
      super({}, model);
      this.adapterConfig = config;
    }

    supportsCombinedToolsAndSchema() {
      return true;
    }

    combinedStructuredOutputSource() {
      return "event";
    }

    /** Stop each app-server. The Codex thread of each thread stays known. */
    async closeProcesses() {
      const open = [...this.connections.values()];
      this.connections.clear();
      for (const connection of open) connection.end();
      await Promise.all(open.map((connection) => connection.closed));
    }

    /** Stop each app-server and each tool bridge. */
    async closeAll() {
      await this.closeProcesses();
      const bridges = [...this.bridges.values()];
      this.bridges.clear();
      await Promise.all(bridges.map((bridge) => bridge.close().catch(() => undefined)));
    }

    /** The app-server process of `threadId`. */
    pidOf(threadId) {
      return this.connections.get(threadId)?.pid;
    }

    /** The Codex thread of `threadId`. */
    codexThreadOf(threadId) {
      return this.threads.get(threadId);
    }

    /** A request to the app-server of `threadId`. It also works between turns. */
    rpc(threadId, method, params) {
      const connection = this.connections.get(threadId);
      if (!connection || connection.isClosed) {
        return Promise.reject(new Error("The thread has no app-server."));
      }
      return connection.call(method, params);
    }

    /** Each turn of the Codex thread, the oldest first: `thread/turns/list`, each page. */
    async turnsOf(threadId, itemsView = "summary") {
      const codexThreadId = this.threads.get(threadId);
      const turns = [];
      let cursor = null;
      for (;;) {
        const page = await this.rpc(threadId, "thread/turns/list", {
          threadId: codexThreadId,
          cursor,
          limit: 100,
          sortDirection: "asc",
          itemsView,
        });
        turns.push(...page.data);
        if (!page.nextCursor) return turns;
        cursor = page.nextCursor;
      }
    }

    /**
     * The native rewind of the conversation: keep the first `keepTurns` Codex
     * turns, and remove each later turn (`thread/revert` with the id of the
     * first removed turn). `keptUserMessages`: how many user messages of the
     * transcript of the session the Codex thread has after it.
     */
    async rewind(threadId, { keepTurns, keptUserMessages }) {
      const codexThreadId = this.threads.get(threadId);
      const turns = await this.turnsOf(threadId);
      const first = turns[keepTurns];
      if (!first) return { reverted: false, turnsBefore: turns.map((turn) => turn.id) };
      const result = await this.rpc(threadId, "thread/revert", {
        threadId: codexThreadId,
        beforeTurnId: first.id,
      });
      if (keptUserMessages !== undefined) this.taken.set(threadId, keptUserMessages);
      return {
        reverted: true,
        beforeTurnId: first.id,
        turnsBefore: turns.map((turn) => turn.id),
        result,
      };
    }

    /** Move the thread into the folder `cwd` in the middle of its turn. */
    move(threadId, options) {
      const turn = this.activeTurns.get(threadId);
      if (!turn) return Promise.reject(new Error("The thread has no turn that runs."));
      return turn.move(options);
    }

    /** Stop the app-server of `threadId` with a signal. */
    kill(threadId, signal) {
      const connection = this.connections.get(threadId);
      if (!connection) return Promise.resolve();
      return connection.kill(signal);
    }

    async *chatStream(options) {
      const config = this.adapterConfig;
      const model = this.model;
      const runId = options.runId ?? this.generateId();
      const threadId = options.threadId;
      const wire = wireOf(config);
      if (!options.capabilities) {
        throw new Error('Adapter "codex-probe" requires withSandbox(...).');
      }
      const sandbox = getSandbox(options.capabilities);
      // The published `@tanstack/ai` has no `getLiveTurn`. Then no turn is live.
      const liveTurn = getLiveTurn?.(options.capabilities, { optional: true });
      const signal = options.abortController?.signal ?? options.request?.signal ?? undefined;

      // The new input of the turn: each user message that the Codex thread
      // does not have. The adapter counts in memory what Codex took. With no
      // count (a new adapter object), the rule is "each user message after
      // the last message of the agent".
      const taken = this.taken.get(threadId);
      const lastOther = options.messages.findLastIndex((message) => message.role !== "user");
      const prompts = (
        taken === undefined
          ? options.messages.slice(lastOther + 1)
          : options.messages.filter((message) => message.role === "user").slice(taken)
      )
        .map((message) => textOf(message.content))
        .filter((text) => text !== "");
      config.onChat?.({
        messages: options.messages.map((message) => ({
          role: message.role,
          text: textOf(message.content).slice(0, 60),
        })),
        taken,
        prompts,
      });
      const took = (count) => this.taken.set(threadId, (this.taken.get(threadId) ?? 0) + count);
      const instructions = (options.systemPrompts ?? [])
        .map((prompt) => (typeof prompt === "string" ? prompt : prompt?.content))
        .filter((text) => typeof text === "string" && text.trim() !== "")
        .join("\n\n");

      // --- The state of the one turn. Each part of the turn reads it. ---
      const thisTurn = {
        adapter: this,
        deps,
        config,
        model,
        runId,
        threadId,
        wire,
        sandbox,
        liveTurn,
        signal,
        options,
        prompts,
        took,
        instructions,
        events: eventQueue(),
        /** The steers that Codex did not record yet, by `clientUserMessageId`. */
        deliveries: new Map(),
        agentText: new Map(),
        givenUp: new Set(),
        /** The items that started and did not complete. */
        openItems: new Map(),
        connection: undefined,
        bridge: undefined,
        channel: undefined,
        codexThreadId: undefined,
        turnId: undefined,
        turnDone: false,
        aborted: false,
        /** True while the adapter moves the thread into a new working folder. */
        moving: false,
        stopSteers: undefined,
        gaveUp: false,
        holdEnd: false,
        usage: undefined,
        lastError: undefined,
      };
      Object.assign(thisTurn, turnSteers(thisTurn));
      Object.assign(thisTurn, turnRequests(thisTurn));
      Object.assign(thisTurn, turnEvents(thisTurn));
      Object.assign(thisTurn, turnStart(thisTurn));
      Object.assign(thisTurn, turnMove(thisTurn));
      const { events, noMoreSteers, failDeliveries, activeTurn, onAbort, start } = thisTurn;
      activeTurn.move = thisTurn.move;
      this.activeTurns.set(threadId, activeTurn);

      // `RUN_STARTED` comes at once, before the process starts.
      events.push({ type: "turn.started" });
      if (signal?.aborted) thisTurn.aborted = true;
      else signal?.addEventListener("abort", onAbort, { once: true });
      start().catch((error) => {
        if (thisTurn.turnDone) return;
        thisTurn.turnDone = true;
        noMoreSteers();
        failDeliveries("The turn did not start.");
        if (thisTurn.aborted) events.close();
        else events.fail(error);
      });

      let isComplete = false;
      try {
        const translated = translateThreadEvents(events, {
          model,
          runId,
          threadId,
          ...(options.parentRunId !== undefined ? { parentRunId: options.parentRunId } : {}),
          genId: () => this.generateId(),
          ...(options.outputSchema ? { expectStructuredOutput: true } : {}),
        });
        // The custom events of a bridged tool go into the stream of the run.
        yield* thisTurn.channel ? mergeChunkStreams(translated, thisTurn.channel.stream) : translated;
        isComplete = true;
      } catch (error) {
        isComplete = true;
        const message = error instanceof Error ? error.message : "Unknown error occurred";
        yield {
          type: EventType.RUN_ERROR,
          model,
          timestamp: Date.now(),
          message,
          error: { message },
        };
      } finally {
        // The consumer stopped before the turn ended: stop the agent.
        if (!isComplete) onAbort();
        signal?.removeEventListener("abort", onAbort);
        noMoreSteers();
        if (this.activeTurns.get(threadId) === activeTurn) this.activeTurns.delete(threadId);
        thisTurn.channel?.close();
      }
    }

    structuredOutput() {
      return Promise.reject(new Error("The probe has no structured output."));
    }
  }

  /** A Codex app-server probe adapter. `model` is a label when `config.model` is not set. */
  return (config = {}) => new CodexProbeTextAdapter(config, config.model ?? "codex-default");
}
