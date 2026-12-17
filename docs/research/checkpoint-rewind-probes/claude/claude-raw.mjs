// PROTOTYPE, not for a pull request. One turn of the real `claude` CLI
// through the Claude Agent SDK, with NO `@tanstack/ai-harness` session. A
// result of this helper has the label "ran, with no session". It is for a
// fact of the native conversation (the session file, a resume point, a
// resume in a different folder), where one process for each turn is enough.
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";

import { id8, log, model, query, realClaude, short } from "./claude-probe-setup.mjs";

const RESUME_FLAGS = /^--(resume|resume-session-at|resume-drops-turn|fork-session|session-id)(=|$)/;

/**
 * Start one process, send one prompt (or none), and read to the end of the
 * process. `launch`: `cwd`, `resume`, `resumeSessionAt`, `resumeDropsTurn`,
 * `forkSession`, `sessionId`, `env`, `mcpServers`.
 */
export async function rawTurn({ label, prompt, promptUuid = randomUUID(), timeoutMs = 120_000, ...launch }) {
  const seen = {
    label,
    promptUuid: prompt === undefined ? undefined : promptUuid,
    sessionId: undefined,
    /** The chain entries that the stream showed. */
    entries: [],
    lastAssistantUuid: undefined,
    lastEntryUuid: undefined,
    toolCalls: [],
    toolResults: [],
    text: "",
    result: undefined,
    stderr: "",
    error: undefined,
  };
  async function* input() {
    if (prompt !== undefined) {
      yield {
        type: "user",
        message: { role: "user", content: prompt },
        parent_tool_use_id: null,
        uuid: promptUuid,
      };
    }
  }
  const run = query({
    prompt: input(),
    options: {
      model,
      cwd: launch.cwd,
      ...(launch.resume ? { resume: launch.resume } : {}),
      ...(launch.resumeSessionAt ? { resumeSessionAt: launch.resumeSessionAt } : {}),
      ...(launch.resumeDropsTurn ? { resumeDropsTurn: launch.resumeDropsTurn } : {}),
      ...(launch.forkSession ? { forkSession: true } : {}),
      ...(launch.sessionId ? { sessionId: launch.sessionId } : {}),
      ...(launch.mcpServers ? { mcpServers: launch.mcpServers } : {}),
      pathToClaudeCodeExecutable: realClaude,
      settingSources: ["user"],
      permissionMode: "bypassPermissions",
      allowDangerouslySkipPermissions: true,
      strictMcpConfig: true,
      env: { ...process.env, DISABLE_AUTOUPDATER: "1", ...launch.env },
      stderr: (text) => {
        seen.stderr += text;
      },
      spawnClaudeCodeProcess: (options) => {
        const child = spawn(options.command, options.args, {
          cwd: options.cwd,
          env: options.env,
          stdio: ["pipe", "pipe", "pipe"],
          signal: options.signal,
        });
        seen.pid = child.pid;
        seen.flags = options.args.filter((arg) => RESUME_FLAGS.test(arg));
        child.stderr.on("data", (chunk) => {
          seen.stderr += String(chunk);
        });
        child.on("exit", (code, signal) => {
          seen.exit = { code, signal };
        });
        return child;
      },
    },
  });
  const timer = setTimeout(() => {
    seen.error = `no end after ${timeoutMs / 1000} s`;
    run.close();
  }, timeoutMs);
  try {
    for await (const message of run) {
      if (message.type === "system" && message.subtype === "init") {
        seen.sessionId = message.session_id;
        seen.cwd = message.cwd;
      }
      if (message.parent_tool_use_id != null) continue;
      if (message.type === "assistant") {
        const parts = message.message?.content ?? [];
        const tools = parts.filter((part) => part.type === "tool_use");
        for (const part of tools) seen.toolCalls.push({ name: part.name, input: part.input });
        for (const part of parts) if (part.type === "text") seen.text += part.text;
        seen.entries.push({
          kind:
            tools.length > 0
              ? `assistant tool_use ${tools.map((part) => part.name).join(",")}`
              : "assistant text",
          uuid: message.uuid,
        });
        seen.lastAssistantUuid = message.uuid;
        seen.lastEntryUuid = message.uuid;
      }
      if (message.type === "user") {
        const parts = Array.isArray(message.message?.content) ? message.message.content : [];
        for (const part of parts) {
          if (part.type !== "tool_result") continue;
          const content = typeof part.content === "string" ? part.content : JSON.stringify(part.content);
          seen.toolResults.push({ isError: part.is_error === true, content: short(content, 200) });
        }
        if (typeof message.uuid === "string") {
          seen.entries.push({
            kind: parts.some((part) => part.type === "tool_result") ? "user tool_result" : "user",
            uuid: message.uuid,
          });
          seen.lastEntryUuid = message.uuid;
        }
      }
      if (message.type === "result") {
        seen.result = {
          subtype: message.subtype,
          isError: message.is_error,
          text: short(message.result ?? "", 300),
          ...(message.errors?.length ? { errors: message.errors.map((error) => short(error, 300)) } : {}),
          sessionId: message.session_id,
        };
      }
    }
  } catch (error) {
    seen.error = error instanceof Error ? error.message : String(error);
  }
  clearTimeout(timer);
  log(
    `RAW ${label}: flags [${(seen.flags ?? []).join(" ")}] cwd=${launch.cwd} -> session=${id8(seen.sessionId)} ` +
      `entries [${seen.entries.map((entry) => `${entry.kind} ${id8(entry.uuid)}`).join("; ")}] ` +
      `text=${short(seen.text, 200)} result=${short(seen.result, 300)} exit=${JSON.stringify(seen.exit)}` +
      `${seen.error ? ` ERROR=${short(seen.error, 300)}` : ""}${seen.stderr.trim() ? ` stderr=${short(seen.stderr.trim(), 300)}` : ""}`,
  );
  return seen;
}
