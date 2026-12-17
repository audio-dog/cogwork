// PROTOTYPE, not for a pull request. A text adapter that runs the turns of
// one thread in ONE Claude Code process, through the Claude Agent SDK
// (`query()` with an input that stays open). It is a cut-down copy of the
// probe adapter of the background-work probes (#1718): no steer, no wake
// turn, no request of the CLI (the probe runs with Full access).
//
// What is new in this probe:
//
// - **The turn cursor.** For each turn, the adapter records the uuid of the
//   prompt that it sent, and the uuid of the last `assistant` frame and of
//   the last chain entry (`assistant` or `user` frame) that the CLI wrote. It
//   gives them to the session as a CUSTOM event (`claude-probe.turn-cursor`)
//   before the end of the run, and to the host through `config.onTurnEnded`.
// - **The rewind seam:** `adapter.rewind(threadId, { resumeSessionAt })`. It
//   ends the live process. The next turn starts a process with `resume` and
//   `resumeSessionAt`. The adapter keeps the rewind point until a turn ended
//   in the new process.
// - **The move seam:** `adapter.move(threadId, { cwd, text })`. It ends the
//   live process in the middle of a turn, starts a process in the new folder
//   with `resume`, and the turn of the session continues with the frames of
//   the new process.
//
// The module has no import of a TanStack AI package or of the SDK: the
// driver gives each one in `deps`.
import { randomUUID } from "node:crypto";

import { isRecord, makeClaudeConnection, openQueue, sleep } from "./claude-connection.mjs";

/** The name of the CUSTOM event that has the cursor of a turn. */
export const TURN_CURSOR_EVENT = "claude-probe.turn-cursor";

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

const userMessage = (text, uuid) => ({
  type: "user",
  message: { role: "user", content: text },
  parent_tool_use_id: null,
  uuid,
});

/** A `user` frame with a tool result that the adapter makes itself. */
const toolResultFrame = (toolUseId, text) => ({
  type: "user",
  parent_tool_use_id: null,
  message: { role: "user", content: [{ type: "tool_result", tool_use_id: toolUseId, content: text }] },
});

/**
 * `deps`: `query` of the Claude Agent SDK, and from the TanStack AI
 * packages `EventType`, `BaseTextAdapter`, `translateSdkStream`, and for the
 * Tools of the session `getSandbox`, `SandboxCapability`,
 * `nodeHttpBridgeProvisioner`.
 */
export function makeClaudeProbe(deps) {
  const {
    query,
    EventType,
    BaseTextAdapter,
    translateSdkStream,
    getSandbox,
    SandboxCapability,
    nodeHttpBridgeProvisioner,
  } = deps;

  const ClaudeConnection = makeClaudeConnection(query);

  class ClaudeProbeTextAdapter extends BaseTextAdapter {
    name = "claude-checkpoint-probe";
    // The tool bridge of the session needs the sandbox capability.
    requires = [SandboxCapability];
    /** The live process of each thread. */
    connections = new Map();
    /** The Claude session id of each thread, for a resume. */
    sessions = new Map();
    /** The working folder of each thread. A move changes it. */
    folders = new Map();
    /** The rewind point of each thread that no ended turn used yet. */
    rewinds = new Map();
    /** The tool bridge of each thread. It lives across the processes. */
    bridges = new Map();

    constructor(config, model) {
      super({}, model);
      this.adapterConfig = config;
    }

    /** The live connection of a thread, if its process runs. */
    connection(threadId) {
      const connection = this.connections.get(threadId);
      return connection && !connection.ended ? connection : undefined;
    }

    start(threadId, launch) {
      const connection = new ClaudeConnection({
        threadId,
        model: this.model,
        config: this.adapterConfig,
        launch,
        bridge: this.bridges.get(threadId),
        onSessionId: (sessionId) => this.sessions.set(threadId, sessionId),
      });
      this.connections.set(threadId, connection);
      return connection;
    }

    async open(threadId, options) {
      const existing = this.connection(threadId);
      if (existing) return existing;
      // The tool bridge of a `chat()` call closes with the call. A process
      // that lives longer needs an address that stays.
      const tools = options.tools ?? [];
      if (tools.length > 0 && !this.bridges.has(threadId)) {
        this.bridges.set(
          threadId,
          await nodeHttpBridgeProvisioner.provision(tools, {
            provider: getSandbox(options.capabilities).provider,
            threadId,
            context: options.context,
            emitCustomEvent: () => {},
            emitActivity: () => {},
          }),
        );
      }
      const rewind = this.rewinds.get(threadId);
      return this.start(threadId, {
        cwd: this.folders.get(threadId) ?? this.adapterConfig.cwd,
        resume: this.sessions.get(threadId),
        resumeSessionAt: rewind?.resumeSessionAt,
        forkSession: rewind?.forkSession,
      });
    }

    /**
     * THE REWIND SEAM. Take the native conversation back to the chain entry
     * `resumeSessionAt` (a uuid of the turn cursor). It ends the live
     * process: the CLI reads `resumeSessionAt` only at its start. With
     * `newSession`, the next process starts with no `resume`.
     */
    async rewind(threadId, { resumeSessionAt, forkSession = false, newSession = false, end = "close" }) {
      const connection = this.connection(threadId);
      if (connection?.attached) throw new Error("A turn runs. Stop it before a rewind.");
      const processEnded = connection ? await connection.end(end) : undefined;
      if (newSession) {
        this.sessions.delete(threadId);
        this.rewinds.delete(threadId);
      } else {
        this.rewinds.set(threadId, { resumeSessionAt, forkSession });
      }
      return { processEnded };
    }

    /** End the live process of a thread. The next turn starts a new one with a plain `resume`. */
    async release(threadId, how = "close") {
      const connection = this.connection(threadId);
      return connection ? connection.end(how) : undefined;
    }

    /**
     * THE MOVE SEAM. End the live process and start one in `cwd` that resumes
     * the session. When a turn of the session reads the old process, the
     * turn continues with the new process. `text`: the message that the new
     * process gets so that the agent continues; `undefined` sends nothing.
     * `env`: more environment for the new process.
     */
    async move(threadId, { cwd, text, end = "term", env }) {
      const old = this.connection(threadId);
      const turn = old?.attached;
      let processEnded;
      if (old) {
        old.released = true;
        processEnded = await old.end(end);
      }
      this.folders.set(threadId, cwd);
      const next = this.start(threadId, { cwd, resume: this.sessions.get(threadId), env });
      if (turn) turn.moveTo(next, text);
      return { processEnded, hadTurn: turn !== undefined };
    }

    async dispose() {
      for (const connection of this.connections.values()) await connection.end("close");
      for (const bridge of this.bridges.values()) await bridge.close().catch(() => undefined);
    }

    async *chatStream(options) {
      const adapter = this;
      const model = this.model;
      const runId = options.runId ?? this.generateId();
      const threadId = options.threadId;
      let connection = await this.open(threadId, options);
      const signal = options.abortController?.signal ?? options.request?.signal ?? undefined;

      const lastOther = options.messages.findLastIndex((message) => message.role !== "user");
      const newMessages = options.messages.slice(lastOther + 1);
      const promptText = newMessages
        .map((message) => textOf(message.content))
        .filter((text) => text !== "")
        .join("\n\n");

      const frames = openQueue();
      const promptUuid = randomUUID();
      /** What the adapter knows about the native conversation of this turn. */
      const record = {
        runId,
        promptUuid,
        sessionId: undefined,
        pids: [connection.pid],
        /** The chain entries that the stream showed: the kind and the uuid. */
        entries: [],
        lastAssistantUuid: undefined,
        lastEntryUuid: undefined,
        resultUuid: undefined,
      };
      /** The tool calls with no result: tool use id -> the tool name. */
      const unresolved = new Map();
      let ended = false;
      let aborted = false;
      let failure;

      const turn = {
        onFrame: (message) => frames.push(message),
        fail(error) {
          failure = error;
          frames.end();
        },
        /** A move: the process `next` continues this turn. */
        moveTo(next, text) {
          // The CLI of the old process gave no result for these tool calls.
          // The session gets one from the adapter, so that its stream has a
          // result for each call.
          for (const [id, name] of unresolved) {
            frames.push(
              toolResultFrame(id, JSON.stringify({ status: "moved", tool: name, cwd: next.launch.cwd })),
            );
          }
          unresolved.clear();
          connection = next;
          next.attached = turn;
          record.pids.push(next.pid);
          if (text !== undefined) {
            record.continueUuid = randomUUID();
            next.input.push(userMessage(text, record.continueUuid));
          }
        },
      };

      if (connection.attached) throw new Error("A turn of this thread reads the connection already.");
      connection.attached = turn;
      this.adapterConfig.onTurn?.({
        threadId,
        runId,
        pid: connection.pid,
        launch: connection.launch,
        promptUuid,
        // What the session gives the adapter: the roles of the messages.
        messageRoles: options.messages.map((message) => message.role).join(","),
      });
      connection.input.push(userMessage(promptText, promptUuid));

      const onAbort = () => {
        if (aborted) return;
        aborted = true;
        void Promise.race([connection.run.interrupt().catch(() => undefined), sleep(5000)]);
      };
      if (signal?.aborted) onAbort();
      else signal?.addEventListener("abort", onAbort, { once: true });

      const note = (kind, message) => {
        if (typeof message.uuid !== "string") return;
        record.entries.push({ kind, uuid: message.uuid });
        record.lastEntryUuid = message.uuid;
      };
      const messages = async function* () {
        for await (const message of frames) {
          if (message.type === "system" && message.subtype === "init") {
            record.sessionId = message.session_id;
          }
          if (message.type === "assistant" && message.parent_tool_use_id == null) {
            const parts = message.message?.content ?? [];
            const tools = parts.filter((part) => part.type === "tool_use");
            for (const part of tools) unresolved.set(part.id, part.name);
            note(
              tools.length > 0
                ? `assistant tool_use ${tools.map((part) => part.name).join(",")}`
                : "assistant text",
              message,
            );
            record.lastAssistantUuid = message.uuid;
          }
          if (message.type === "user" && message.parent_tool_use_id == null) {
            const parts = Array.isArray(message.message?.content) ? message.message.content : [];
            for (const part of parts) {
              if (part.type === "tool_result") unresolved.delete(part.tool_use_id);
            }
            note(parts.some((part) => part.type === "tool_result") ? "user tool_result" : "user", message);
          }
          if (message.type === "result") {
            record.resultUuid = message.uuid;
            record.resultSubtype = message.subtype;
            ended = true;
            // A turn ended in a process that started at the rewind point:
            // the session file has the new branch now, so a plain `resume`
            // is correct from here.
            if (connection.launch.resumeSessionAt !== undefined) adapter.rewinds.delete(threadId);
            yield message;
            return;
          }
          yield message;
        }
        if (!ended && !aborted) {
          throw failure ?? new Error("The CLI ended before the result of the turn.");
        }
      };

      const cursorChunk = () => ({
        type: EventType.CUSTOM,
        model,
        timestamp: Date.now(),
        name: TURN_CURSOR_EVENT,
        value: {
          sessionId: record.sessionId,
          promptUuid: record.promptUuid,
          lastAssistantUuid: record.lastAssistantUuid,
          lastEntryUuid: record.lastEntryUuid,
        },
      });

      let isComplete = false;
      try {
        for await (const chunk of translateSdkStream(messages(), {
          model,
          runId,
          threadId,
          ...(options.parentRunId !== undefined ? { parentRunId: options.parentRunId } : {}),
          genId: () => this.generateId(),
          onSessionId: (sessionId) => this.sessions.set(threadId, sessionId),
        })) {
          if (chunk.type === EventType.RUN_FINISHED || chunk.type === EventType.RUN_ERROR) {
            yield cursorChunk();
          }
          yield chunk;
        }
        isComplete = true;
      } catch (error) {
        isComplete = true;
        const message = error instanceof Error ? error.message : "Unknown error occurred";
        yield { type: EventType.RUN_ERROR, model, timestamp: Date.now(), message, error: { message } };
      } finally {
        if (!isComplete) onAbort();
        signal?.removeEventListener("abort", onAbort);
        if (connection.attached === turn) connection.attached = undefined;
        this.adapterConfig.onTurnEnded?.({ threadId, ...record, ended, failure: failure?.message });
      }
    }

    structuredOutput() {
      return Promise.reject(new Error("The probe has no structured output."));
    }
  }

  /** A Claude Code probe adapter that keeps one process for each thread. */
  return (config = {}) => new ClaudeProbeTextAdapter(config, config.model ?? "haiku");
}
