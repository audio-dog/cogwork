// PROTOTYPE (#1735), not for a pull request. The Claude Code driver: one
// `query()` of the Claude Agent SDK with an input that stays open. The CLI
// process comes from `ChildProcessSpawner` through `nodeShapedProcess`
// (PO-21). The frame shapes come from the probe of #1718
// (`docs/research/background-work-probes/claude/`).
import { randomUUID } from "node:crypto";

import { query, type PermissionUpdate, type SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";
import { SHUTDOWN_REASON } from "@tanstack/ai-harness";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as FiberSet from "effect/FiberSet";
import type * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import type * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";

import {
  CONTINUATION_MESSAGE,
  type ChunkQueue,
  chunkQueue,
  chunks,
  type HarnessConnection,
  type HarnessDriver,
  holdInputMs,
  RequestEnded,
  sleep,
  type TurnInput,
} from "./driver";
import { type HarnessProcess, nodeShapedProcess } from "./harness-process";
import { liveSettingSources } from "./recordings";

/** An input that stays open until `end()`. */
const openInput = () => {
  const items: Array<SDKUserMessage> = [];
  let wake: (() => void) | undefined;
  let ended = false;
  return {
    push(item: SDKUserMessage) {
      if (ended) return;
      items.push(item);
      wake?.();
    },
    end() {
      ended = true;
      wake?.();
    },
    async *[Symbol.asyncIterator](): AsyncGenerator<SDKUserMessage> {
      for (;;) {
        while (items.length > 0) yield items.shift()!;
        if (ended) return;
        await new Promise<void>((resolve) => {
          wake = resolve;
        });
      }
    },
  };
};

/** The `command_lifecycle` states of a message that the CLI does not run. */
const REMOVED_STATES = new Set(["cancelled", "discarded", "refused"]);

export const claudeDriver: HarnessDriver = {
  name: "claude",
  // `setPermissionMode` changes each mode in a live process [R, #1718 PO-22].
  plan: (live, next) =>
    live.cwd !== next.cwd
      ? "restart"
      : live.permissionMode === next.permissionMode && live.model === next.model
        ? "same"
        : "live",
  connect: ({ inputs, resume, env, sink }) =>
    Effect.gen(function* () {
      const run = yield* FiberSet.makeRuntime<Scope.Scope | ChildProcessSpawner.ChildProcessSpawner>();
      const started = yield* Deferred.make<HarnessProcess>();
      const input = openInput();
      let turn:
        | {
            readonly input: TurnInput;
            readonly out: ChunkQueue;
            uuid?: string;
            taken: boolean;
            done: boolean;
            interrupted: boolean;
          }
        | undefined;
      const items = new Map<string, { kind: string }>();
      const foreground = new Map<string, Record<string, any>>();
      const toolNames = new Map<string, string>();
      const steers = new Map<string, PromiseWithResolvers<void>>();
      const settleSteer = (id: string, error?: Error) => {
        const taken = steers.get(id);
        steers.delete(id);
        if (error) return taken?.reject(error);
        taken?.resolve();
      };
      const onLifecycle = (message: Record<string, any>) => {
        if (message.state === "started") return settleSteer(message.command_uuid);
        if (REMOVED_STATES.has(message.state))
          settleSteer(message.command_uuid, new Error(`Claude Code did not take the steer: ${message.state}`));
      };

      const canUseTool = async (
        toolName: string,
        toolInput: Record<string, unknown>,
        options: {
          signal: AbortSignal;
          suggestions?: Array<PermissionUpdate>;
          toolUseID: string;
          agentID?: string;
        },
      ) => {
        sink.wire("canUseTool", { toolName, toolInput, agentID: options.agentID });
        const active = turn && !turn.done ? turn : undefined;
        const inTurn = active !== undefined;
        const command =
          toolName === "Bash" && typeof toolInput.command === "string" ? toolInput.command : undefined;
        const request = {
          id: `claude-${options.toolUseID}`,
          kind: "approval",
          message: `Approve ${toolName}: ${command ?? JSON.stringify(toolInput).slice(0, 200)}`,
          origin: inTurn ? "turn" : "no-turn",
          detail: {
            toolName,
            agentId: options.agentID,
            sessionScope: (options.suggestions ?? []).length > 0,
          },
        } as const;
        if (inTurn) active!.out.push(chunks.custom("cogwork.request.opened", request));
        let endReason: string | undefined;
        let answer;
        try {
          answer = await sink.request(request);
        } catch (error) {
          endReason = error instanceof RequestEnded ? error.reason : String(error);
        }
        const ended = { id: request.id, reason: endReason ?? "answered" };
        if (inTurn && !active!.out.isEnded) active!.out.push(chunks.custom("cogwork.request.ended", ended));
        else if (inTurn) sink.fact({ type: "request.ended", ...ended });
        if (answer?.approved) {
          const session = (options.suggestions ?? []).map((update) => ({
            ...update,
            destination: "session" as const,
          }));
          return {
            behavior: "allow" as const,
            updatedInput: toolInput,
            toolUseID: options.toolUseID,
            ...(answer.scope === "session" && session.length > 0 ? { updatedPermissions: session } : {}),
          };
        }
        return {
          behavior: "deny" as const,
          message: endReason ? "The turn stopped." : "The user denied this action.",
          ...(endReason ? { interrupt: true } : {}),
          toolUseID: options.toolUseID,
        };
      };

      const claude = query({
        prompt: input,
        options: {
          ...(inputs.model ? { model: inputs.model } : {}),
          cwd: inputs.cwd,
          ...(resume ? { resume } : {}),
          pathToClaudeCodeExecutable: "claude",
          settingSources: liveSettingSources(),
          permissionMode: inputs.permissionMode,
          // So that `setPermissionMode("bypassPermissions")` works in the live process.
          allowDangerouslySkipPermissions: true,
          strictMcpConfig: true,
          includePartialMessages: false,
          canUseTool,
          env,
          spawnClaudeCodeProcess: (options) =>
            nodeShapedProcess(
              (effect) => void run(effect),
              { command: options.command, args: options.args, cwd: inputs.cwd, env },
              (process) => Deferred.doneUnsafe(started, Effect.succeed(process)),
            ) as never,
        },
      });

      const finishTurn = (message: Record<string, any>) => {
        const active = turn;
        if (!active || active.done) return;
        active.done = true;
        if (message.subtype === "success") active.out.push(chunks.finished(active.input));
        else if (!active.interrupted) active.out.push(chunks.error(String(message.subtype)));
        active.out.close();
      };

      const kindOf = (message: Record<string, any>) =>
        message.task_type === "local_agent"
          ? "subagent"
          : toolNames.get(message.tool_use_id) === "Monitor"
            ? "monitor"
            : "command";
      const startItem = (message: Record<string, any>) => {
        if (items.has(message.task_id)) return;
        const kind = kindOf(message);
        items.set(message.task_id, { kind });
        sink.fact({
          type: "background.started",
          id: message.task_id,
          kind: kind as never,
          label: message.description,
        });
      };
      const endItem = (id: string, outcome: string) => {
        if (!items.delete(id)) return;
        sink.fact({ type: "background.ended", id, outcome });
      };

      const dispatch = (raw: unknown) => {
        const message = raw as Record<string, any>;
        sink.wire("in", message);
        const active = turn && !turn.done ? turn : undefined;
        if (message.type === "command_lifecycle" && steers.has(message.command_uuid)) return onLifecycle(message);
        const ofRootAgent = message.parent_tool_use_id == null;
        if (message.type === "assistant") {
          for (const part of message.message?.content ?? []) {
            if (part.type !== "tool_use") continue;
            toolNames.set(part.id, part.name);
            if (active && ofRootAgent) active.out.push(chunks.toolStarted(part.id, part.name));
          }
        }
        if (active && ofRootAgent && message.type === "user" && Array.isArray(message.message?.content)) {
          for (const part of message.message.content) {
            if (part.type === "tool_result") active.out.push(chunks.toolEnded(part.tool_use_id, part.is_error !== true));
          }
        }
        if (message.type === "system") {
          switch (message.subtype) {
            case "task_started":
              if (message.owned_by_subagent) return;
              if (message.is_backgrounded) startItem(message);
              else foreground.set(message.task_id, message);
              return;
            case "task_updated": {
              const waiting = foreground.get(message.task_id);
              if (waiting && message.patch?.is_backgrounded) {
                foreground.delete(message.task_id);
                startItem(waiting);
              }
              return;
            }
            case "task_progress":
              return;
            case "task_notification":
              foreground.delete(message.task_id);
              if (!message.owned_by_subagent) endItem(message.task_id, String(message.status));
              return;
            case "background_tasks_changed": {
              const live = new Set((message.tasks ?? []).map((task: { task_id: string }) => task.task_id));
              setTimeout(() => {
                for (const id of [...items.keys()]) if (!live.has(id)) endItem(id, "unknown");
              }, 2000).unref();
              return;
            }
            case "init":
              sink.fact({ type: "native.session", id: message.session_id });
              if (active && !active.taken && active.input.inputId) {
                // The CLI took the input of the turn (PO-44).
                active.taken = true;
                sink.fact({ type: "input.taken", inputId: active.input.inputId });
                active.out.push(chunks.custom("cogwork.input.taken", { inputId: active.input.inputId }));
              }
              break;
          }
        }
        if (!active) {
          sink.fact({ type: "between-turns", method: `${message.type}/${message.subtype ?? ""}` });
          return;
        }
        if (message.type === "assistant" && message.parent_tool_use_id == null) {
          const text = (message.message?.content ?? [])
            .filter((part: { type: string }) => part.type === "text")
            .map((part: { text: string }) => part.text)
            .join("");
          if (text !== "")
            for (const chunk of chunks.text(String(message.message?.id ?? randomUUID()), text))
              active.out.push(chunk);
        }
        if (message.type === "result" && message.parent_tool_use_id == null && message.num_turns > 0) finishTurn(message);
      };

      const onProcessEnded = (reason: string) => {
        input.end();
        for (const id of [...steers.keys()]) settleSteer(id, new Error(`The Harness process ended: ${reason}`));
        if (turn && !turn.done) {
          turn.done = true;
          turn.out.fail(new Error(`The Harness process ended: ${reason}`));
        }
      };

      const interrupt = async () => {
        const active = turn;
        if (!active || active.done) return;
        active.interrupted = true;
        await Promise.race([claude.interrupt().catch(() => undefined), sleep(5000)]);
        const until = Date.now() + 3000;
        while (!active.done && Date.now() < until) await sleep(20);
        if (!active.done) {
          active.done = true;
          active.out.close();
        }
      };

      const runTurn = (turnInput: TurnInput) => {
        const out = chunkQueue();
        const active = {
          input: turnInput,
          out,
          taken: false,
          done: false,
          interrupted: false,
        } as NonNullable<typeof turn>;
        turn = active;
        out.push(chunks.runStarted(turnInput));
        const onAbort = () => {
          if (turnInput.signal?.reason === SHUTDOWN_REASON) {
            active.done = true;
            out.close();
            return;
          }
          void interrupt();
        };
        turnInput.signal?.addEventListener("abort", onAbort, { once: true });
        void (async () => {
          const hold = holdInputMs();
          if (hold > 0) {
            sink.wire("hold-input", { ms: hold });
            await sleep(hold);
          }
          if (active.done) return;
          out.push(
            chunks.custom("cogwork.harness.input", {
              inputId: turnInput.inputId,
              continuation: turnInput.continuation,
            }),
          );
          active.uuid = randomUUID();
          input.push({
            type: "user",
            message: {
              role: "user",
              content: turnInput.continuation ? CONTINUATION_MESSAGE : turnInput.text,
            },
            parent_tool_use_id: null,
            uuid: active.uuid,
          } as SDKUserMessage);
        })();
        return out;
      };

      // Each frame of the CLI, as `query()` gives it, for the life of the
      // process (PO-16).
      const messages = Stream.fromAsyncIterable(claude, (error) => error);

      return {
        process: started,
        messages,
        start: async () => {
          await claude.initializationResult();
        },
        dispatch,
        runTurn,
        change: async (next) => {
          if (next.permissionMode !== inputs.permissionMode)
            await claude.setPermissionMode(next.permissionMode);
          if (next.model !== inputs.model) await claude.setModel(next.model);
          Object.assign(inputs, next);
        },
        steer: ({ id, text }) => {
          const taken = Promise.withResolvers<void>();
          steers.set(id, taken);
          // `priority: "next"`: the CLI takes the message at its next tool result, in the turn that runs.
          input.push({
            type: "user",
            message: { role: "user", content: text },
            parent_tool_use_id: null,
            uuid: id,
            priority: "next",
          } as SDKUserMessage);
          return taken.promise;
        },
        interrupt,
        stopItem: async (id) => {
          await claude.stopTask(id);
        },
        stopAllItems: async () => {
          const ids = [...items.keys()];
          await Promise.all(ids.map((id) => claude.stopTask(id).catch(() => undefined)));
          return ids;
        },
        closeInput: async () => {
          await interrupt();
          input.end();
        },
        onProcessEnded,
      } satisfies HarnessConnection;
    }),
};
