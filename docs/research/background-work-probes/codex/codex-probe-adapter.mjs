// PROTOTYPE, not for a pull request. A minimal text adapter that runs Codex
// turns through `codex app-server` (JSON-RPC, one JSON object on each line of
// stdio). It proves that an adapter outside the TanStack AI packages fits the
// live-turn contract of the patched `@tanstack/ai` (`getLiveTurn`) with no
// new patch:
//
// - the process: `sandbox.process.spawn`, which has an open stdin in the
//   published `@tanstack/ai-sandbox`. The adapter splits the lines itself, so
//   it does not use `spawnNdjson` and its patched `onStdin` option.
// - `liveTurn.onSteer(deliver)`: `deliver` sends `turn/steer` with a
//   `clientUserMessageId`. It resolves when Codex RECORDS the steer (a
//   `userMessage` item with that `clientId`), not at the write and not at
//   the response. It rejects when the turn or the process ends first.
// - `liveTurn.request({ kind: 'approval' | 'question' })`: the answer goes
//   back as the result of the server request (`item/*/requestApproval`,
//   `item/tool/requestUserInput`, `mcpServer/elicitation/request`).
// - the abort signal: `turn/interrupt`, then the end of stdin, then a kill.
// - the AG-UI events: `translateThreadEvents`, which `@tanstack/ai-codex`
//   exports, with no change. A small map turns each app-server notification
//   into the `codex exec` event that the translator reads.
// - the tools of `chat()`: the HTTP tool bridge that `@tanstack/ai-sandbox`
//   exports, given to Codex as one `mcp_servers` entry in the `config` of
//   `thread/start`. The bearer token goes on stdin, not on a command line.
// - `outputSchema` of `chat()`: the `outputSchema` param of `turn/start`.
// - the system prompts of `chat()`: `developerInstructions` of the thread.
//
// `config.process`:
// - `'turn'` (default): one app-server process for each turn. A later turn
//   of the same thread starts a new process and calls `thread/resume`.
// - `'session'`: the adapter object keeps one process for each thread, and a
//   later turn uses it again.
//
// The module has no import of a TanStack AI package. The driver gives each
// one in `deps`, so the same file runs on the build of the worktree and on
// the packages that Cogwork installs.
//
// This copy is the probe of "background work, the wake turn and the mark
// Tool" (the copy of the transport ticket is the base). It adds, for
// `process: 'session'`:
// - an observer of the connection that lives as long as the process. It
//   reads each message, also between turns, and reports the facts of
//   `../shared/background-work.mjs` through `config.onFact`:
//   `background.started` / `background.ended` for a command item and for a
//   Subagent thread, and `process.ended`. `config.onBetweenTurns` gets each
//   message that comes while no turn of the thread runs.
// - one tool bridge for the life of the process (the bridge of one turn
//   ends with that turn, and the `mcp_servers` entry of the thread keeps
//   its URL).
// - `config.onIdleRequest`: a server request that comes while no turn runs.
// - methods for the layer that owns the adapter and the session:
//   `giveUpSteers`, `interruptForStop`, `rpc`, `backgroundTerminals`,
//   `commandOf`, `terminateBackground`, `stopBackground`, `stateOf`, `kill`.
//
// The parts of the adapter, one module for each concept:
// - `codex-connection.mjs`: the process and JSON-RPC on its stdio.
// - `codex-background-observer.mjs`: the observer of background work, the
//   facts, and the calls that list and stop that work.
// - `codex-turn-start.mjs`: the start of a turn (the process, the tool
//   bridge, the Codex thread, `turn/start`).
// - `codex-turn-events.mjs`: the notifications of a turn as the events of the
//   translator, and the end of the turn.
// - `codex-turn-requests.mjs`: the requests of the server in a turn.
// - `codex-turn-steers.mjs`: the steers of a turn, and the Stop.
// Each part of a turn gets the state of that turn (`thisTurn`): in the
// adapter of the transport ticket, that state was the local variables of
// `chatStream`.

import {
  backgroundTerminals,
  commandOf,
  stopBackground,
  terminateBackground,
} from "./codex-background-observer.mjs";
import { EXIT_GRACE_MS, sleep, wireOf } from "./codex-connection.mjs";
import { eventQueue, turnEvents } from "./codex-turn-events.mjs";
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
    // ponytail: the Codex thread of each thread, in memory. The layer above
    // gives no session id (`modelOptions.sessionId` wins when it does).
    threads = new Map();
    /** How many user messages of each thread the Codex thread has. */
    taken = new Map();
    /** `process: 'session'`: the open app-server of each thread. */
    connections = new Map();
    /** The turn of each thread that runs: what the layer above can do to it. */
    activeTurns = new Map();

    constructor(config, model) {
      super({}, model);
      this.adapterConfig = config;
    }

    // `chat()` gives the tools and the `outputSchema` in the one call.
    supportsCombinedToolsAndSchema() {
      return true;
    }

    combinedStructuredOutputSource() {
      return "event";
    }

    /** Stop each app-server that `process: 'session'` kept. */
    async closeAll() {
      const open = [...this.connections.values()];
      this.connections.clear();
      for (const connection of open) {
        if (connection.state) connection.state.endReason ??= "the host ended the stdin";
        connection.end();
      }
      await Promise.all(open.map((connection) => connection.closed));
    }

    /** The observer state of `threadId`, or `undefined` with no app-server. */
    stateOf(threadId) {
      return this.connections.get(threadId)?.state;
    }

    /** The app-server process of `threadId`. */
    pidOf(threadId) {
      return this.connections.get(threadId)?.pid;
    }

    /** A request to the app-server of `threadId`. It also works between turns. */
    rpc(threadId, method, params) {
      const connection = this.connections.get(threadId);
      if (!connection || connection.isClosed) {
        return Promise.reject(new Error("The thread has no app-server."));
      }
      return connection.call(method, params);
    }

    /** `thread/backgroundTerminals/list`: each page. */
    backgroundTerminals(threadId) {
      return backgroundTerminals(this, threadId);
    }

    /** The entry of a command for the id that the agent knows (the `session_id`). */
    commandOf(threadId, agentId) {
      return commandOf(this, threadId, agentId);
    }

    /** Stop ONE command of the list: `thread/backgroundTerminals/terminate`. */
    terminateBackground(threadId, id) {
      return terminateBackground(this, threadId, id);
    }

    /** Stop EACH item of background work of the thread. */
    stopBackground(threadId) {
      return stopBackground(this, threadId);
    }

    /**
     * Step (a) of a Stop: give up each steer that Codex did not record. Each
     * `deliver` promise rejects, so the steer leaves `joining` in the
     * session, and the turn takes no more steers. Returns the client ids.
     */
    giveUpSteers(threadId) {
      return this.activeTurns.get(threadId)?.giveUpSteers() ?? [];
    }

    /**
     * The first step of a Stop with no window: interrupt the Codex turn, and
     * give up each steer that Codex did not take, AFTER Codex ended the turn.
     * The session must cancel the turn after this call.
     */
    interruptForStop(threadId) {
      return (
        this.activeTurns.get(threadId)?.interruptForStop() ??
        Promise.resolve({ interrupted: false, gaveUp: [] })
      );
    }

    /** Stop the app-server of `threadId` with a signal. */
    kill(threadId, signal) {
      const connection = this.connections.get(threadId);
      if (!connection) return Promise.resolve();
      connection.state.endReason ??= `the host sent ${signal}`;
      return connection.kill(signal);
    }

    async *chatStream(options) {
      const config = this.adapterConfig;
      const model = this.model;
      const runId = options.runId ?? this.generateId();
      const threadId = options.threadId;
      const perTurn = config.process !== "session";
      const wire = wireOf(config);
      if (!options.capabilities) {
        throw new Error('Adapter "codex-probe" requires withSandbox(...).');
      }
      const sandbox = getSandbox(options.capabilities);
      // The published `@tanstack/ai` has no `getLiveTurn`. Then no turn is live.
      const liveTurn = getLiveTurn?.(options.capabilities, { optional: true });
      const signal = options.abortController?.signal ?? options.request?.signal ?? undefined;

      // The new input of the turn: each user message that the Codex thread
      // does not have. A steer that the layer above kept is one of them.
      // ponytail: the adapter counts in memory what Codex took. The rule
      // "each user message after the last message of the agent" is wrong
      // after a failed turn: the thread on disk has the prompt of that turn,
      // and the transcript has no message of the agent after it. With no
      // count (a new adapter object), that rule applies.
      const taken = this.taken.get(threadId);
      const lastOther = options.messages.findLastIndex((message) => message.role !== "user");
      const prompts = (
        taken === undefined
          ? options.messages.slice(lastOther + 1)
          : options.messages.filter((message) => message.role === "user").slice(taken)
      )
        .map((message) => textOf(message.content))
        .filter((text) => text !== "");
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
        perTurn,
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
        /** The steers that the layer above gave up at a Stop. */
        givenUp: new Set(),
        connection: undefined,
        bridge: undefined,
        channel: undefined,
        codexThreadId: undefined,
        turnId: undefined,
        turnDone: false,
        aborted: false,
        stopSteers: undefined,
        /** True after `giveUpSteers`: the turn takes no more steers. */
        gaveUp: false,
        /** True after `interruptForStop`: the stream ends at the abort signal. */
        holdEnd: false,
        usage: undefined,
        lastError: undefined,
      };
      Object.assign(thisTurn, turnSteers(thisTurn));
      Object.assign(thisTurn, turnRequests(thisTurn));
      Object.assign(thisTurn, turnEvents(thisTurn));
      Object.assign(thisTurn, turnStart(thisTurn));
      const { events, noMoreSteers, failDeliveries, activeTurn, onAbort, start } = thisTurn;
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
        thisTurn.connection?.end();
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
        // The consumer stopped before the turn ended: stop the agent. The
        // consumer does not wait for the process.
        if (!isComplete) onAbort();
        signal?.removeEventListener("abort", onAbort);
        noMoreSteers();
        if (this.activeTurns.get(threadId) === activeTurn) this.activeTurns.delete(threadId);
        thisTurn.channel?.close();
        const closeBridge = () => thisTurn.bridge?.close().catch(() => undefined);
        if (perTurn && thisTurn.connection) {
          if (isComplete) {
            await Promise.race([thisTurn.connection.closed, sleep(EXIT_GRACE_MS + 1000)]);
            await closeBridge();
          } else void thisTurn.connection.closed.then(closeBridge);
        } else if (perTurn) await closeBridge();
        // The bridge of a session ends with its process (`observeClose`).
      }
    }

    structuredOutput() {
      return Promise.reject(new Error("The probe has no structured output."));
    }
  }

  /** A Codex app-server probe adapter. `model` is a label when `config.model` is not set. */
  return (config = {}) => new CodexProbeTextAdapter(config, config.model ?? "codex-default");
}
