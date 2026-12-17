// PROTOTYPE, not for a pull request. The connection to the Claude Code
// process of one thread: one `query()` of the Claude Agent SDK, with an
// input that stays open, so the process lives across the turns of the thread.
// It is a cut-down copy of the connection of the background-work probes
// (#1718). It adds the launch inputs that a rewind and a move need:
// `resume`, `resumeSessionAt`, `forkSession`, `cwd`.
import { spawn } from "node:child_process";
import { appendFileSync } from "node:fs";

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

/** `query`: the `query` function of the Claude Agent SDK. */
export function makeClaudeConnection(query) {
  /** The Claude Code process of one thread. */
  class ClaudeConnection {
    /**
     * `launch`: the launch inputs of the process (PO-22): `cwd`, `resume`,
     * `resumeSessionAt`, `forkSession`, `env`.
     */
    constructor({ threadId, model, config, launch, bridge, onSessionId }) {
      this.threadId = threadId;
      this.config = config;
      this.launch = launch;
      this.onSessionId = onSessionId;
      this.input = openQueue();
      /** The turn of the session that reads the frames now. */
      this.attached = undefined;
      /** True from the start of a move: the frames of this process go nowhere. */
      this.released = false;
      this.ended = false;
      this.endReason = undefined;
      this.pid = undefined;
      this.exit = undefined;
      this.framesWithNoTurn = 0;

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
          cwd: launch.cwd,
          ...(launch.resume ? { resume: launch.resume } : {}),
          ...(launch.resumeSessionAt ? { resumeSessionAt: launch.resumeSessionAt } : {}),
          ...(launch.forkSession ? { forkSession: true } : {}),
          pathToClaudeCodeExecutable: config.claudeExecutable ?? "claude",
          settingSources: config.settingSources ?? ["user"],
          permissionMode: config.permissionMode ?? "bypassPermissions",
          allowDangerouslySkipPermissions: true,
          // Only the MCP servers that the probe gives.
          strictMcpConfig: true,
          includePartialMessages: true,
          // The probe does not set `enableFileCheckpointing`: Cogwork
          // restores the files itself with Git.
          env: { ...process.env, ...config.env, ...launch.env },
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
            this.args = options.args;
            child.stderr.on("data", (chunk) => this.wire("stderr", String(chunk)));
            child.on("exit", (code, signal) => {
              this.exit = { code, signal };
              this.wire("exit", this.exit);
            });
            config.onSpawn?.({
              threadId,
              pid: child.pid,
              launch,
              args: options.args,
              // How the SDK turns on its file checkpointing (`enableFileCheckpointing`).
              fileCheckpointing: options.env.CLAUDE_CODE_ENABLE_SDK_FILE_CHECKPOINTING,
            });
            return child;
          },
        },
      });
      this.reader = this.read();
    }

    wire(direction, message) {
      if (!this.config.wireLog) return;
      appendFileSync(
        this.config.wireLog,
        `${JSON.stringify({ at: Date.now(), pid: this.pid, direction, message })}\n`,
      );
    }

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
      this.config.onProcessEnded?.({
        threadId: this.threadId,
        pid: this.pid,
        reason,
        exit: this.exit,
        released: this.released,
      });
      // A process that a move released does not fail the turn: the next
      // process continues it.
      if (!this.released) this.attached?.fail(new Error(`The CLI ended: ${reason}`));
    }

    onFrame(message) {
      if (message.type === "system" && message.subtype === "init") {
        this.sessionId = message.session_id;
        this.onSessionId?.(message.session_id);
      }
      if (this.released) {
        this.config.onReleasedFrame?.(message);
        return;
      }
      if (!this.attached) {
        this.framesWithNoTurn += 1;
        return;
      }
      this.attached.onFrame(message);
    }

    /**
     * End the process. `how`:
     * - `close`: the end of the input, then `close()` of the SDK after 5 s.
     * - `term`: SIGTERM.
     * - `interrupt`: `interrupt()`, then `close`.
     * Returns how long it took and the exit.
     */
    async end(how = "close") {
      const startedAt = Date.now();
      if (!this.ended) {
        if (how === "interrupt") {
          const receipt = await Promise.race([
            this.run.interrupt().catch((error) => String(error)),
            sleep(5000),
          ]);
          this.wire("interrupt", receipt ?? null);
          // The CLI writes the interruption to the session file first.
          await sleep(500);
        }
        if (how === "term") {
          try {
            process.kill(this.pid, "SIGTERM");
          } catch {}
          await Promise.race([this.reader, sleep(10_000)]);
        } else {
          this.input.end();
          await Promise.race([this.reader, sleep(5000)]);
        }
        const endedByItself = this.ended;
        this.run.close();
        await Promise.race([this.reader, sleep(5000)]);
        return { how, ms: Date.now() - startedAt, endedByItself, exit: this.exit, reason: this.endReason };
      }
      return { how, ms: 0, endedByItself: true, exit: this.exit, reason: this.endReason };
    }
  }

  return ClaudeConnection;
}
