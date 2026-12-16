// PROTOTYPE, not for a pull request. A minimal text adapter that runs Cursor
// turns through `@cursor/sdk` in a CHILD PROCESS that the sandbox starts
// (`cursor-sdk-child.mjs`). It is the adapter of the transport probe
// (`prototype-live-turn/cursor/cursor-child-adapter.mjs`), with the parts for
// background work:
//
// - `cursor-child-connection.mjs`: the child of the thread and its JSON-RPC
//   lines. The child lives for the thread.
// - `cursor-background-list.mjs`: the list of background work, the facts,
//   and `mark`, `listBackground`, `stopBackground`, `stopAllBackground`.
// - `cursor-steer-delivery.mjs`: the steer, and `abandonSteers()` of Stop.
// - `cursor-child-tools.mjs`: `ask-person`, and the tools of `chat()`.
// - this module: the text adapter, and one turn (`chatStream`) as one run of
//   the SDK agent.
//
// Unchanged from the transport probe:
// - the process: `sandbox.process.spawn`; the lines: JSON-RPC 2.0.
// - `liveTurn.onSteer(deliver)`: the request `steer`. `deliver` resolves on
//   `complete_delivered`.
// - the abort signal: the request `cancel` (`run.cancel()`).
// - `liveTurn.request({ kind: 'question' })`: the child has the custom tool
//   `ask-person`. Its callback sends `tool/call` and waits for the result.
// - the tools of `chat()` (a Cogwork Tool), two routes:
//     `toolRoute: 'custom'`  each tool is a custom tool of the SDK in the
//                            child. Its call comes here as `tool/call`.
//     `toolRoute: 'mcp'`     the HTTP tool bridge of `@tanstack/ai-sandbox`,
//                            given to the SDK as one `mcpServers` entry.
// - the API key: in the params of `open`, on stdin.
//
// The module has no import of a TanStack AI package. The driver gives each
// one in `deps`.
import { withBackgroundList } from "./cursor-background-list.mjs";
import { withChildConnection } from "./cursor-child-connection.mjs";
import { makeToolCallHandler } from "./cursor-child-tools.mjs";
import { promptOf } from "./cursor-message-text.mjs";
import { withSteerDelivery } from "./cursor-steer-delivery.mjs";

/** How long the run gets to end after `cancel`, before a kill of the child. */
const CANCEL_GRACE_MS = 5000;

function usageOf(total) {
  if (!total) return undefined;
  return {
    promptTokens: total.inputTokens,
    completionTokens: total.outputTokens,
    totalTokens: total.inputTokens + total.outputTokens,
  };
}

/** A queue that an async loop reads. `push` never blocks. */
function channel() {
  const items = [];
  let wake;
  return {
    push(item) {
      items.push(item);
      wake?.();
    },
    async *[Symbol.asyncIterator]() {
      for (;;) {
        while (items.length > 0) yield items.shift();
        await new Promise((resolve) => {
          wake = resolve;
        });
        wake = undefined;
      }
    },
  };
}

/**
 * `deps`, from the TanStack AI packages: `EventType`, `BaseTextAdapter`,
 * `SandboxCapability`, `getSandbox`, `getLiveTurn`,
 * `nodeHttpBridgeProvisioner`.
 */
export function makeCursorChildProbe(deps) {
  const {
    EventType,
    BaseTextAdapter,
    SandboxCapability,
    getSandbox,
    getLiveTurn,
    nodeHttpBridgeProvisioner,
  } = deps;
  const now = () => Date.now();

  class CursorChildProbeTextAdapter extends withSteerDelivery(
    withChildConnection(withBackgroundList(BaseTextAdapter), { nodeHttpBridgeProvisioner }),
  ) {
    name = "cursor-sdk-child-probe";
    // A harness adapter: it starts its process in the sandbox.
    requires = [SandboxCapability];
    messageCount = 0;
    calls = 0;
    /** The handlers of the `chatStream` call that runs, or `undefined` between turns. */
    turn;

    constructor(config, model) {
      super({}, model);
      this.adapterConfig = config;
    }

    async *chatStream(options) {
      const config = this.adapterConfig;
      const model = this.model;
      this.calls += 1;
      const call = this.calls;
      const runId = options.runId ?? this.generateId();
      const threadId = options.threadId ?? "probe-thread";
      const note = (entry) => this.note(entry);
      if (!options.capabilities)
        throw new Error('Adapter "cursor-sdk-child-probe" requires withSandbox(...).');
      const sandbox = getSandbox(options.capabilities);
      const liveTurn = getLiveTurn?.(options.capabilities, { optional: true });
      const signal = options.abortController?.signal ?? options.request?.signal ?? undefined;
      const prompt = promptOf(options.messages);
      const tools = options.toolChoice === "none" ? [] : (options.tools ?? []);
      const toolsByName = new Map(tools.map((tool) => [tool.name, tool]));
      note({
        event: "chatStream",
        call,
        prompt: prompt.slice(0, 160),
        hasLiveTurn: liveTurn !== undefined,
        hasSignal: signal !== undefined,
        tools: tools.map((tool) => tool.name),
      });

      const updates = channel();
      const unresolved = new Set();
      const adapter = this;
      let openText;
      let usage;
      let hadText = false;
      let stopSteers;
      let connection;
      let runDone = false;
      let aborted = false;
      let turnHandlers;
      this.stopping = false;

      function* closeText() {
        if (!openText) return;
        yield { type: EventType.TEXT_MESSAGE_END, messageId: openText, model, timestamp: now() };
        openText = undefined;
      }
      function* text(delta) {
        if (!openText) {
          adapter.messageCount += 1;
          openText = `probe-message-${adapter.messageCount}`;
          yield {
            type: EventType.TEXT_MESSAGE_START,
            messageId: openText,
            role: "assistant",
            model,
            timestamp: now(),
          };
        }
        hadText = true;
        yield { type: EventType.TEXT_MESSAGE_CONTENT, messageId: openText, delta, model, timestamp: now() };
      }
      function* interrupted() {
        for (const toolCallId of unresolved) {
          adapter.messageCount += 1;
          yield {
            type: EventType.TOOL_CALL_RESULT,
            toolCallId,
            messageId: `probe-message-${adapter.messageCount}`,
            model,
            timestamp: now(),
            content: JSON.stringify({ status: "interrupted" }),
          };
        }
        unresolved.clear();
      }

      // --- A request of the child: a custom tool waits for its result ---
      const onRequest = makeToolCallHandler({
        config,
        liveTurn,
        toolsByName,
        threadId,
        options,
        signal,
        note,
        call,
      });

      const onAbort = () => {
        if (aborted) return;
        aborted = true;
        const sentAt = now();
        note({ event: "run.cancel.sent", call });
        connection?.call("cancel").then(
          (result) => note({ event: "run.cancel.done", call, status: result?.status, ms: now() - sentAt }),
          (error) => note({ event: "run.cancel.failed", call, error: error?.message }),
        );
        // A child that does not answer: stop it. Its end closes the turn.
        setTimeout(() => {
          if (runDone) return;
          note({ event: "child.kill", call, reason: "no end of the run after the cancel" });
          void connection?.kill();
        }, CANCEL_GRACE_MS).unref?.();
      };

      yield { type: EventType.RUN_STARTED, runId, threadId, model, timestamp: now() };
      try {
        // --- The start: the child of the thread, the SDK agent, the run ---
        connection = this.connection;
        if (connection?.isClosed) connection = undefined;
        if (!connection)
          connection = await this.openChild({ sandbox, tools, threadId, context: options.context, call });
        const myTurn = {
          onRequest,
          onNotification: (message) => {
            if (message.method === "delta") updates.push({ update: message.params.update });
            else if (message.method === "runDone") {
              runDone = true;
              updates.push(
                message.params.error ? { error: message.params.error } : { result: message.params.result },
              );
            }
          },
          onClose: () => {
            if (!runDone)
              updates.push({ error: { message: "The child process ended before the run ended." } });
          },
        };
        this.turn = myTurn;
        turnHandlers = myTurn;
        if (signal?.aborted) throw new Error("Aborted before the run started.");

        const started = await connection.call("send", { prompt });
        note({
          event: "run.start",
          call,
          sdkRunId: started.runId,
          hasSteer: started.hasSteer,
          childPid: connection.pid,
        });
        if (signal?.aborted) onAbort();
        else signal?.addEventListener("abort", onAbort, { once: true });

        if (liveTurn) {
          stopSteers = liveTurn.onSteer((steer) => this.deliverSteer(steer, { call, started, connection }));
        }

        for await (const item of updates) {
          if (item.error) throw Object.assign(new Error(item.error.message), { code: item.error.code });
          if (item.result) {
            const { result } = item;
            stopSteers?.();
            stopSteers = undefined;
            note({
              event: "run.end",
              call,
              sdkRunId: started.runId,
              status: result.status,
              durationMs: result.durationMs,
              error: result.error,
              resultText: result.result?.slice(0, 300),
            });
            yield* interrupted();
            if (!hadText && result.status === "finished" && result.result) yield* text(result.result);
            yield* closeText();
            if (result.status === "finished") {
              const tokens = usageOf(usage ?? result.usage);
              yield {
                type: EventType.RUN_FINISHED,
                runId,
                threadId,
                model,
                timestamp: now(),
                finishReason: "stop",
                ...(tokens ? { usage: tokens } : {}),
              };
            } else {
              const message =
                result.status === "cancelled"
                  ? "The Cursor run was cancelled."
                  : (result.error?.message ?? "The Cursor run failed.");
              const code = result.error?.code ?? result.status;
              yield {
                type: EventType.RUN_ERROR,
                model,
                timestamp: now(),
                message,
                code,
                error: { message, code },
              };
            }
            return;
          }

          const { update } = item;
          switch (update.type) {
            case "text-delta":
              yield* text(update.text);
              break;
            case "tool-call-started": {
              yield* closeText();
              const name = update.toolCall?.type ?? "unknown";
              const args = update.toolCall?.args ?? {};
              note({
                event: "tool.start",
                call,
                callId: update.callId,
                name,
                args: JSON.stringify(args).slice(0, 400),
              });
              if (name === "task") this.onSubagent(update, call);
              unresolved.add(update.callId);
              yield {
                type: EventType.TOOL_CALL_START,
                toolCallId: update.callId,
                toolCallName: name,
                model,
                timestamp: now(),
              };
              yield {
                type: EventType.TOOL_CALL_ARGS,
                toolCallId: update.callId,
                delta: JSON.stringify(args),
                args: JSON.stringify(args),
                model,
                timestamp: now(),
              };
              yield {
                type: EventType.TOOL_CALL_END,
                toolCallId: update.callId,
                toolCallName: name,
                input: args,
                model,
                timestamp: now(),
              };
              break;
            }
            case "tool-call-completed": {
              const name = update.toolCall?.type;
              // The result of a Subagent has its full transcript: keep the log small.
              const result =
                name === "task" ? { status: update.toolCall?.result?.status } : update.toolCall?.result;
              note({
                event: "tool.end",
                call,
                callId: update.callId,
                name,
                result: JSON.stringify(result ?? null).slice(0, 400),
              });
              if (name === "task") this.onSubagent(update, call);
              if (!unresolved.delete(update.callId)) break;
              this.messageCount += 1;
              yield {
                type: EventType.TOOL_CALL_RESULT,
                toolCallId: update.callId,
                messageId: `probe-message-${this.messageCount}`,
                model,
                timestamp: now(),
                content: JSON.stringify(result ?? null),
                ...(result?.status === "error" ? { state: "output-error" } : {}),
              };
              break;
            }
            case "tool-call-delta":
              // The events of a Subagent, below its `task` tool call.
              if (
                update.taskUpdate?.type === "tool-call-started" ||
                update.taskUpdate?.type === "tool-call-completed"
              ) {
                note({
                  event: `subagent.${update.taskUpdate.type}`,
                  call,
                  taskCallId: update.callId,
                  name: update.taskUpdate.toolCall?.type,
                  args: JSON.stringify(update.taskUpdate.toolCall?.args ?? {}).slice(0, 200),
                });
                config.onSubagentTool?.(update.taskUpdate);
              }
              break;
            case "user-message-appended":
              yield* closeText();
              note({ event: "user-message-appended", call, text: update.userMessage?.text?.slice(0, 160) });
              break;
            case "turn-ended":
              if (update.usage) {
                usage = usage
                  ? {
                      inputTokens: usage.inputTokens + update.usage.inputTokens,
                      outputTokens: usage.outputTokens + update.usage.outputTokens,
                    }
                  : update.usage;
              }
              break;
            default:
              break;
          }
        }
      } catch (error) {
        note({ event: "error", call, error: `${error?.name}: ${error?.message}` });
        yield* interrupted();
        yield* closeText();
        const message = error?.message || "Unknown error";
        yield {
          type: EventType.RUN_ERROR,
          model,
          timestamp: now(),
          message,
          ...(error?.code !== undefined ? { code: String(error.code) } : {}),
          error: { message },
        };
      } finally {
        stopSteers?.();
        signal?.removeEventListener("abort", onAbort);
        // A Subagent is a tool call of the run: it ends with the run. After a cancel, the SDK
        // sends no `tool-call-completed` for it, so the adapter ends the item here.
        for (const item of [...this.background.values()]) {
          if (item.kind !== "subagent" || item.call !== call || item.movedToBackground) continue;
          this.background.delete(item.id);
          this.note({ event: "subagent.ended-with-the-run", id: item.id, aborted });
          this.fact({ type: "background.ended", id: item.id, outcome: aborted ? "stopped" : "failed" });
        }
        // The connection stays open: the child lives for the thread.
        if (this.turn === turnHandlers) this.turn = undefined;
      }
    }

    structuredOutput() {
      return Promise.reject(new Error("The probe has no structured output."));
    }
  }

  /** A probe adapter for the Cursor SDK in a child process. `model` is a label when `config.model` is not set. */
  return (config = {}) => new CursorChildProbeTextAdapter(config, config.model ?? "default");
}
