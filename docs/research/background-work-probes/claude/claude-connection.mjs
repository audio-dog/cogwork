// PROTOTYPE, not for a pull request. The connection to the Claude Code
// process of one thread: one `query()` of the Claude Agent SDK, with an
// input that stays open. One reader takes each frame of the CLI, during a
// turn and between turns. It reports the task frames as the facts of
// `shared/background-work.mjs`, and it keeps the frames of a turn that the
// CLI started by itself.
import { spawn } from "node:child_process";
import { appendFileSync } from "node:fs";

/** How long `interrupt` gets before the turn ends without its answer. */
export const INTERRUPT_GRACE_MS = 5000;

export const isRecord = (value) => typeof value === "object" && value !== null;
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** A queue that an async loop reads, and that stays open until `end()`. */
export function openQueue() {
  const items = [];
  let wake;
  let ended = false;
  return {
    push(item) {
      if (ended) return false;
      items.push(item);
      wake?.();
      return true;
    },
    end() {
      ended = true;
      wake?.();
    },
    get isEnded() {
      return ended;
    },
    async *[Symbol.asyncIterator]() {
      for (;;) {
        while (items.length > 0) yield items.shift();
        if (ended) return;
        await new Promise((resolve) => {
          wake = resolve;
        });
      }
    },
  };
}

const APPROVAL_SCHEMA = {
  type: "object",
  properties: {
    approved: { type: "boolean" },
    reason: { type: "string", description: "Why not, for the agent." },
  },
  required: ["approved"],
};

/** A turn that the CLI started by itself: its frames, kept for the session. */
function selfStartedTurn(init) {
  const frames = openQueue();
  frames.push(init);
  const done = Promise.withResolvers();
  return {
    isSelfStarted: true,
    frames,
    done: done.promise,
    result: undefined,
    onFrame(message) {
      frames.push(message);
      if (message.type === "result" && message.parent_tool_use_id == null) {
        this.result = message;
        this.finish();
      }
    },
    finish() {
      frames.end();
      done.resolve();
    },
  };
}

/** `query`: the `query` function of the Claude Agent SDK. */
export function makeClaudeConnection(query) {
  /** The Claude Code process of one thread, and what the reader knows. */
  class ClaudeConnection {
    constructor({ threadId, model, config, resume, bridge, onSessionId }) {
      this.threadId = threadId;
      this.model = model;
      this.config = config;
      this.bridge = bridge;
      this.onSessionId = onSessionId;
      this.input = openQueue();
      /** The turn of the session that reads the frames now. */
      this.attached = undefined;
      /** The turns that the CLI started by itself, and that no session turn took. */
      this.selfTurns = [];
      /** The self-started turn that the CLI runs now. */
      this.selfTurn = undefined;
      /** The items of background work that run: task id -> the item. */
      this.items = new Map();
      /** The tasks that a tool call waits for: task id -> its `task_started`. */
      this.foreground = new Map();
      /** The name of each tool call: tool use id -> the tool name. */
      this.toolNames = new Map();
      /** The task notifications since the last turn start, for the wake text. */
      this.notices = [];
      /** The requests of the CLI that wait for an answer of the host. */
      this.liveTurn = undefined;
      this.ended = false;
      this.endReason = undefined;
      this.pid = undefined;
      this.permissionMode = config.permissionMode ?? "default";

      this.run = query({
        prompt: this.input,
        options: {
          model,
          ...(bridge
            ? {
                mcpServers: {
                  [bridge.name]: {
                    type: "http",
                    url: bridge.url,
                    headers: { Authorization: `Bearer ${bridge.token}` },
                  },
                },
              }
            : {}),
          ...(config.cwd ? { cwd: config.cwd } : {}),
          ...(resume ? { resume } : {}),
          pathToClaudeCodeExecutable: config.claudeExecutable ?? "claude",
          settingSources: config.settingSources ?? ["user"],
          permissionMode: this.permissionMode,
          ...(config.allowBypass ? { allowDangerouslySkipPermissions: true } : {}),
          ...(config.allowedTools ? { allowedTools: config.allowedTools } : {}),
          ...(config.disallowedTools ? { disallowedTools: config.disallowedTools } : {}),
          ...(config.settings ? { settings: config.settings } : {}),
          // Only the MCP servers that the probe gives.
          strictMcpConfig: true,
          includePartialMessages: true,
          canUseTool: (toolName, toolInput, options) => this.canUseTool(toolName, toolInput, options),
          env: { ...process.env, ...config.env },
          stderr: (text) => this.wire("stderr", text),
          // The probe starts the process itself: it has the pid and the
          // true exit of the process.
          spawnClaudeCodeProcess: (options) => {
            const child = spawn(options.command, options.args, {
              cwd: options.cwd,
              env: options.env,
              stdio: ["pipe", "pipe", "pipe"],
              signal: options.signal,
            });
            this.pid = child.pid;
            child.stderr.on("data", (chunk) => this.wire("stderr", String(chunk)));
            child.on("exit", (code, signal) => {
              this.exit = { code, signal };
              this.wire("exit", this.exit);
            });
            config.onSpawn?.({ threadId, pid: child.pid, resume });
            return child;
          },
        },
      });
      this.reader = this.read();
    }

    wire(direction, message) {
      if (!this.config.wireLog) return;
      appendFileSync(this.config.wireLog, `${JSON.stringify({ at: Date.now(), direction, message })}\n`);
    }

    fact(fact) {
      this.config.onFact?.({ threadId: this.threadId, ...fact });
    }

    // --- The reader: each frame of the CLI, during a turn and between turns ---

    async read() {
      let reason = "the CLI ended";
      try {
        for await (const message of this.run) {
          this.wire("in", message);
          this.onFrame(message);
        }
      } catch (error) {
        reason = error instanceof Error ? error.message : String(error);
      }
      this.ended = true;
      this.endReason = reason;
      // One fact. Each loss is derived from it (PO-40).
      this.fact({
        type: "process.ended",
        reason,
        ...(this.exit ? { exit: this.exit } : {}),
      });
      this.config.onProcessEnded?.({
        threadId: this.threadId,
        reason,
        exit: this.exit,
        items: [...this.items.values()],
      });
      this.items.clear();
      this.attached?.fail(new Error(`The CLI ended: ${reason}`));
      for (const turn of this.selfTurns) turn.finish();
      this.selfTurn?.finish();
    }

    onFrame(message) {
      this.trackTools(message);
      if (message.type === "system") {
        if (this.onBackgroundFrame(message)) return;
        if (message.subtype === "status") {
          if (typeof message.permissionMode === "string") {
            this.permissionMode = message.permissionMode;
          }
          this.config.onStatus?.(message);
          return;
        }
        if (message.subtype === "init") {
          this.onSessionId?.(message.session_id);
          this.onInit(message);
        }
      }
      if (message.type === "command_lifecycle") {
        this.config.onLifecycle?.({
          uuid: message.command_uuid,
          state: message.state,
        });
        this.attached?.onLifecycle(message);
        return;
      }
      // The frames of a Subagent that runs in the background when no turn
      // runs. The probe counts them. The build must give them a place.
      const turn = this.attached ?? this.selfTurn;
      if (!turn) {
        this.config.onFrameWithNoTurn?.(message);
        return;
      }
      turn.onFrame(message);
    }

    /** The name of each tool call, so a task can get its kind. */
    trackTools(message) {
      if (message.type !== "assistant") return;
      for (const part of message.message?.content ?? []) {
        if (part.type === "tool_use") this.toolNames.set(part.id, part.name);
      }
    }

    /**
     * A frame about a task. Returns true when the frame is only for the
     * list, and not for a turn.
     */
    onBackgroundFrame(message) {
      switch (message.subtype) {
        case "task_started": {
          // A task of a Subagent is work of that Subagent, not an item.
          if (message.owned_by_subagent) return true;
          if (message.is_backgrounded) this.startItem(message);
          else this.foreground.set(message.task_id, message);
          return true;
        }
        case "task_updated": {
          // A foreground task that moves to the background becomes an item.
          const waiting = this.foreground.get(message.task_id);
          if (waiting && message.patch?.is_backgrounded) {
            this.foreground.delete(message.task_id);
            this.startItem(waiting);
          }
          return true;
        }
        case "task_progress":
          return true;
        case "task_notification": {
          this.config.onTaskNotification?.(message);
          this.foreground.delete(message.task_id);
          if (message.owned_by_subagent) return true;
          this.notices.push(message);
          this.endItem(message.task_id, message.status);
          return true;
        }
        case "background_tasks_changed": {
          // The level: the second source of the list. The SDK says that a
          // task can leave the level with no `task_notification` (its
          // process ended). The probe waits 2 s for the notification, then
          // it ends the item itself.
          const live = new Set(message.tasks.map((task) => task.task_id));
          this.level = live;
          this.config.onLevel?.(message.tasks);
          setTimeout(() => {
            if (this.level !== live) return;
            for (const id of [...this.items.keys()]) {
              if (!live.has(id)) this.endItem(id, "unknown");
            }
          }, 2000).unref();
          return true;
        }
        default:
          return false;
      }
    }

    kindOf(message) {
      if (message.task_type === "local_agent") return "subagent";
      // A Monitor and a Bash command are the two `local_bash`: the tool
      // call tells them apart.
      const tool = this.toolNames.get(message.tool_use_id);
      if (tool === "Monitor") return "monitor";
      return "command";
    }

    startItem(message) {
      if (this.items.has(message.task_id)) return;
      const item = {
        id: message.task_id,
        kind: this.kindOf(message),
        label: message.description,
        toolUseId: message.tool_use_id,
        taskType: message.task_type,
      };
      this.items.set(item.id, item);
      this.fact({
        type: "background.started",
        id: item.id,
        kind: item.kind,
        label: item.label,
      });
    }

    endItem(id, status) {
      if (!this.items.has(id)) return;
      this.items.delete(id);
      this.fact({ type: "background.ended", id, outcome: status });
    }

    /** A `system/init` frame: a turn of the CLI starts. */
    onInit(message) {
      const attached = this.attached;
      if (attached && !attached.isSelfStarted && !attached.hasStarted) {
        attached.hasStarted = true;
        return;
      }
      if (attached) return;
      // No input of the session caused this turn: the CLI started it.
      const notices = this.notices.splice(0);
      const monitors = [...this.items.values()].filter((item) => item.kind === "monitor");
      // A report of a Monitor has no `task_notification` frame. The only
      // sign is a turn that starts while a Monitor runs.
      if (notices.length === 0) {
        for (const item of monitors) {
          this.fact({ type: "background.reported", id: item.id });
        }
      }
      const turn = selfStartedTurn(message);
      this.selfTurn = turn;
      this.selfTurns.push(turn);
      turn.done.then(() => {
        if (this.selfTurn === turn) this.selfTurn = undefined;
      });
      this.config.onSelfStartedTurn?.({
        threadId: this.threadId,
        notices,
        monitors: notices.length === 0 ? monitors : [],
      });
    }

    // --- A request of the CLI: the agent waits for a person ---

    async canUseTool(toolName, toolInput, options) {
      this.wire("canUseTool", { toolName, toolInput });
      const toolUseID = options.toolUseID;
      const liveTurn = this.liveTurn;
      if (!liveTurn) {
        // No turn of the session runs (PO-05). The session has no wait for
        // it: the host answers through a callback.
        const answer = await this.config.onRequestWithNoTurn?.({
          threadId: this.threadId,
          toolName,
          toolInput,
          agentId: options.agentID,
        });
        return answer?.approved
          ? { behavior: "allow", updatedInput: toolInput, toolUseID }
          : {
              behavior: "deny",
              message: answer?.reason ?? "No person can answer now.",
              toolUseID,
            };
      }
      try {
        const command =
          toolName === "Bash" && typeof toolInput.command === "string" ? toolInput.command : undefined;
        const answer = await liveTurn.request({
          kind: "approval",
          message: `Approve ${toolName}: ${command ?? JSON.stringify(toolInput)}`,
          schema: APPROVAL_SCHEMA,
          signal: options.signal,
        });
        if (isRecord(answer) && answer.approved === true) {
          return { behavior: "allow", updatedInput: toolInput, toolUseID };
        }
        const reason = isRecord(answer) ? answer.reason : undefined;
        return {
          behavior: "deny",
          message: typeof reason === "string" && reason !== "" ? reason : "The user denied this action.",
          toolUseID,
        };
      } catch {
        return {
          behavior: "deny",
          message: "The turn stopped.",
          interrupt: true,
          toolUseID,
        };
      }
    }

    // --- What the host calls ---

    /** Stop one item of background work. */
    async stopItem(id) {
      await this.run.stopTask(id);
    }

    /** Stop each item of background work. Returns the ids. */
    async stopAllItems() {
      const ids = [...this.items.keys()];
      await Promise.all(ids.map((id) => this.run.stopTask(id).catch(() => undefined)));
      return ids;
    }

    /** Change the Permission mode in the live process. */
    setPermissionMode(mode) {
      return this.run.setPermissionMode(mode);
    }

    /**
     * Give up each steer that the CLI did not take: ask the CLI to remove
     * it, and reject its delivery. Returns one entry for each steer, with
     * `removed`: false when the CLI took it first.
     */
    giveUpSteers() {
      return this.attached?.giveUpSteers() ?? Promise.resolve([]);
    }

    /** End the process: the end of the input, then `close()`. */
    async close() {
      this.input.end();
      await Promise.race([this.reader, sleep(5000)]);
      this.run.close();
    }
  }

  return ClaudeConnection;
}
