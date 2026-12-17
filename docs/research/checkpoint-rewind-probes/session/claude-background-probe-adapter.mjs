// PROTOTYPE, not for a pull request. A text adapter that runs the turns of
// one thread in ONE Claude Code process, through the Claude Agent SDK
// (`query()` with an input that stays open). The process lives in the
// adapter object for the life of the thread, so background work of Claude
// Code continues after a turn.
//
// It keeps the live-turn contract of the patched `@tanstack/ai`
// (`getLiveTurn`) with no change:
//
// - `liveTurn.onSteer(deliver)`: as the probe of the transport ticket.
//   `deliver` resolves when the CLI takes the steer (`command_lifecycle`
//   `started`), and rejects when the CLI removes it.
// - `liveTurn.request(...)`: the answer is the result of `canUseTool`.
// - the abort signal: `interrupt({ cancelQueued: true })`. The process
//   stays.
//
// What is new in this probe:
//
// - **The connection** (`ClaudeConnection`): one `query()` for each thread.
//   One reader takes each frame of the CLI, during a turn and between turns.
// - **The facts of background work**: the reader reports `task_started`,
//   `task_updated`, `task_notification` and `background_tasks_changed` as
//   the facts of `shared/background-work.mjs`, through `config.onFact`.
// - **The wake turn**: when the CLI starts a turn by itself (a `system/init`
//   frame that no input of the session caused), the reader keeps its frames
//   and calls `config.onSelfStartedTurn`. The host then starts a wake turn
//   in the session, and the `chatStream` of that turn gives the kept frames
//   to the session. It sends no text to the CLI: the CLI has the report.
// - **The stop of one item, and of all items**: `stopTask`.
// - **The steers in delivery at a Stop**: `giveUpSteers`.
//
// The module has no import of a TanStack AI package or of the SDK: the
// driver gives each one in `deps`.
import { randomUUID } from "node:crypto";

import {
  INTERRUPT_GRACE_MS,
  isRecord,
  makeClaudeConnection,
  openQueue,
  sleep,
} from "./claude-connection.mjs";

/** The `command_lifecycle` states of a message that the CLI will not run. */
const REMOVED_STATES = new Set(["cancelled", "discarded", "refused"]);

/** The text of a message content: a string, or the text parts. */
function textOf(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .flatMap((part) =>
      isRecord(part) && part.type === "text" ? [String(part.content ?? part.text ?? "")] : [],
    )
    .join("\n");
}

const userMessage = (text, extra) => ({
  type: "user",
  message: { role: "user", content: text },
  parent_tool_use_id: null,
  ...extra,
});

/** The uuids of the user messages that a frame answers. */
function echoedUuids(message) {
  if (Array.isArray(message.user_message_uuids)) {
    return message.user_message_uuids.filter((uuid) => typeof uuid === "string");
  }
  return typeof message.user_message_uuid === "string" ? [message.user_message_uuid] : [];
}

/** True for a wake message of `@tanstack/ai-harness` (`metadata.harness.wake`). */
const isWakeMessage = (message) =>
  isRecord(message?.metadata) && isRecord(message.metadata.harness) && message.metadata.harness.wake === true;

/**
 * `deps`: `query` of the Claude Agent SDK, and from the TanStack AI
 * packages `EventType`, `BaseTextAdapter`, `getLiveTurn`,
 * `translateSdkStream`, and for the Tools of the session `getSandbox`,
 * `SandboxCapability`, `nodeHttpBridgeProvisioner`.
 */
export function makeClaudeBackgroundProbe(deps) {
  const {
    query,
    EventType,
    BaseTextAdapter,
    getLiveTurn,
    translateSdkStream,
    getSandbox,
    SandboxCapability,
    nodeHttpBridgeProvisioner,
  } = deps;

  const ClaudeConnection = makeClaudeConnection(query);

  class ClaudeBackgroundProbeTextAdapter extends BaseTextAdapter {
    name = "claude-background-probe";
    // The tool bridge of the session needs the sandbox capability.
    requires = [SandboxCapability];
    /** The live process of each thread. */
    connections = new Map();
    /** The Claude session id of each thread, for a resume. */
    sessions = new Map();

    constructor(config, model) {
      super({}, model);
      this.adapterConfig = config;
    }

    /** The live connection of a thread, if its process runs. */
    connection(threadId) {
      const connection = this.connections.get(threadId);
      return connection && !connection.ended ? connection : undefined;
    }

    async open(threadId, options) {
      const existing = this.connection(threadId);
      if (existing) return existing;
      const config = this.adapterConfig;
      // The tool bridge of a `chat()` call closes with the call. A process
      // that lives longer needs an address that stays, so the probe keeps
      // the bridge of the first call for the life of the process.
      const tools = options.tools ?? [];
      const bridge =
        tools.length > 0
          ? await nodeHttpBridgeProvisioner.provision(tools, {
              provider: getSandbox(options.capabilities).provider,
              threadId,
              context: options.context,
              emitCustomEvent: () => {},
              emitActivity: () => {},
            })
          : undefined;
      const connection = new ClaudeConnection({
        threadId,
        model: this.model,
        config,
        resume: this.sessions.get(threadId),
        bridge,
        onSessionId: (sessionId) => this.sessions.set(threadId, sessionId),
      });
      void connection.reader.then(() => bridge?.close().catch(() => undefined));
      this.connections.set(threadId, connection);
      return connection;
    }

    async *chatStream(options) {
      const model = this.model;
      const runId = options.runId ?? this.generateId();
      const threadId = options.threadId;
      const connection = await this.open(threadId, options);
      // The CLI must end the turn that the session left, before the next one.
      await Promise.race([connection.drained, sleep(INTERRUPT_GRACE_MS)]);
      if (connection.attached?.isDrain) connection.attached = undefined;
      // The published `@tanstack/ai` has no live turn: the probe then runs
      // with no steer and no request in a turn.
      const liveTurn = getLiveTurn?.(options.capabilities, { optional: true });
      const signal = options.abortController?.signal ?? options.request?.signal ?? undefined;

      const lastOther = options.messages.findLastIndex((message) => message.role !== "user");
      const newMessages = options.messages.slice(lastOther + 1);
      const promptText = newMessages
        .map((message) => textOf(message.content))
        .filter((text) => text !== "")
        .join("\n\n");
      // The wake mark of the package, or the context of a follow-up that
      // Cogwork sent with `session.send`.
      const isWake = newMessages.some(isWakeMessage) || connection.config.isWakeTurn?.(runId) === true;
      // A wake turn of the session takes a turn that the CLI started by
      // itself, when there is one. It sends nothing to the CLI.
      const selfTurn = isWake ? connection.selfTurns.shift() : undefined;
      connection.config.onTurn?.({
        threadId,
        runId,
        isWake,
        tookSelfStartedTurn: selfTurn !== undefined,
        context: options.context,
        lastMessageMetadata: newMessages.at(-1)?.metadata,
      });

      const frames = selfTurn ? selfTurn.frames : openQueue();
      /** The uuids that the CLI has, and that no `result` answered. */
      const open = new Set();
      /** The steers that the CLI did not take yet, by uuid. */
      const deliveries = new Map();
      let stopSteers;
      let ended = false;
      let aborted = false;
      let failure;

      const settle = (uuid, error) => {
        const delivery = deliveries.get(uuid);
        if (!delivery) return;
        deliveries.delete(uuid);
        if (error) delivery.reject(error);
        else delivery.resolve();
      };
      const failDeliveries = (reason) => {
        for (const uuid of [...deliveries.keys()]) {
          open.delete(uuid);
          settle(uuid, new Error(reason));
        }
      };
      const noMoreSteers = () => {
        stopSteers?.();
        stopSteers = undefined;
      };
      const takeSteers = () => {
        if (!liveTurn || stopSteers || ended || aborted) return;
        stopSteers = liveTurn.onSteer(
          (steer) =>
            new Promise((resolve, reject) => {
              if (ended || aborted || connection.ended) {
                reject(new Error("The CLI takes no more input."));
                return;
              }
              const uuid = randomUUID();
              deliveries.set(uuid, { resolve, reject });
              open.add(uuid);
              connection.input.push(userMessage(textOf(steer.content), { uuid, priority: "next" }));
              connection.wire("out", { steer: uuid });
            }),
        );
      };

      const turn = selfTurn ?? {
        isSelfStarted: false,
        hasStarted: false,
        onFrame: (message) => frames.push(message),
      };
      Object.assign(turn, {
        onLifecycle(message) {
          const uuid = message.command_uuid;
          if (message.state === "started") settle(uuid);
          if (REMOVED_STATES.has(message.state)) {
            open.delete(uuid);
            settle(uuid, new Error(`The CLI removed the steer (${message.state}).`));
          }
        },
        fail(error) {
          failure = error;
          failDeliveries("The CLI ended before it took the steer.");
          frames.end();
        },
        async giveUpSteers() {
          noMoreSteers();
          const given = [];
          for (const uuid of [...deliveries.keys()]) {
            const removed = await connection.run.cancelAsyncMessage(uuid).catch(() => false);
            given.push({ uuid, removed });
            // A steer that the CLI took first resolves at `started`.
            if (!removed) continue;
            open.delete(uuid);
            settle(uuid, new Error("The turn stops: the steer is given up."));
          }
          return given;
        },
      });

      // One turn of the session reads the frames at a time.
      if (connection.attached) {
        throw new Error("A turn of this thread reads the connection already.");
      }
      connection.attached = turn;
      connection.liveTurn = liveTurn;
      if (selfTurn) {
        // The frames from here go to the session with no delay.
        if (connection.selfTurn === selfTurn) connection.selfTurn = undefined;
      } else {
        const promptUuid = randomUUID();
        open.add(promptUuid);
        connection.notices.length = 0;
        connection.input.push(userMessage(promptText, { uuid: promptUuid }));
        connection.wire("out", { prompt: promptUuid, isWake });
      }

      const onAbort = () => {
        if (aborted) return;
        aborted = true;
        noMoreSteers();
        failDeliveries("The turn stopped.");
        void (async () => {
          // `cancelQueued`: a plain interrupt leaves a steer in the queue of
          // the CLI, and the CLI then runs it as a turn of its own.
          const receipt = await Promise.race([
            connection.run.interrupt({ cancelQueued: true }).catch(() => undefined),
            sleep(INTERRUPT_GRACE_MS),
          ]);
          connection.wire("interrupt", receipt ?? null);
          connection.config.onInterrupt?.(receipt);
        })();
      };
      if (signal?.aborted) onAbort();
      else signal?.addEventListener("abort", onAbort, { once: true });

      let held;
      const messages = async function* () {
        for await (const message of frames) {
          if (message.type === "system" && message.subtype === "init") {
            takeSteers();
          }
          for (const uuid of echoedUuids(message)) settle(uuid);
          if (message.type === "result") {
            for (const uuid of echoedUuids(message)) open.delete(uuid);
            // A turn of the CLI for a steer that it took late follows.
            if (!selfTurn && !aborted && message.subtype === "success" && open.size > 0) {
              held = message;
              continue;
            }
            ended = true;
            noMoreSteers();
            for (const uuid of [...deliveries.keys()]) {
              await connection.run.cancelAsyncMessage(uuid).catch(() => false);
              open.delete(uuid);
              settle(uuid, new Error("The turn ended before the CLI took the steer."));
            }
            yield message;
            return;
          }
          yield message;
        }
        if (held && !ended) {
          ended = true;
          yield held;
          return;
        }
        if (!ended && !aborted) {
          throw failure ?? new Error("The CLI ended before the result of the turn.");
        }
      };

      let isComplete = false;
      try {
        yield* translateSdkStream(messages(), {
          model,
          runId,
          threadId,
          ...(options.parentRunId !== undefined ? { parentRunId: options.parentRunId } : {}),
          genId: () => this.generateId(),
          onSessionId: (sessionId) => this.sessions.set(threadId, sessionId),
        });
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
        // The consumer stopped before the CLI ended the turn: stop the turn.
        if (!isComplete) onAbort();
        signal?.removeEventListener("abort", onAbort);
        noMoreSteers();
        failDeliveries("The turn ended.");
        if (connection.attached === turn) {
          connection.attached = undefined;
          connection.liveTurn = undefined;
        }
        // The frames of a turn that the session left go nowhere.
        if (!ended && !connection.ended && !selfTurn) {
          const drained = Promise.withResolvers();
          connection.drained = drained.promise;
          connection.attached = {
            isSelfStarted: false,
            hasStarted: true,
            isDrain: true,
            onFrame: (message) => {
              if (message.type === "result" && message.parent_tool_use_id == null) {
                if (connection.attached?.isDrain) {
                  connection.attached = undefined;
                }
                connection.config.onDrained?.(message);
                drained.resolve();
              }
            },
            onLifecycle: () => {},
            fail: () => {},
            giveUpSteers: () => Promise.resolve([]),
          };
        }
      }
    }

    structuredOutput() {
      return Promise.reject(new Error("The probe has no structured output."));
    }
  }

  /** A Claude Code probe adapter that keeps one process for each thread. */
  return (config = {}) => new ClaudeBackgroundProbeTextAdapter(config, config.model ?? "haiku");
}
