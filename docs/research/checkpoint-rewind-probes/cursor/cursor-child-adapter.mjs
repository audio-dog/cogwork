// PROTOTYPE, not for a pull request. A minimal text adapter that runs Cursor
// turns through the PUBLISHED `@cursor/sdk` in a CHILD PROCESS that the
// sandbox starts (`cursor-sdk-child.mjs`). It is `cursor-child-adapter.mjs`
// of the probes of issue 1718, cut down: no steer, no question, no Cogwork
// Tool, no background work.
//
// - One adapter object is one Session: one child process and one SDK agent.
//   `config.agentId` makes the child resume that agent (`Agent.resume`). With
//   no `agentId`, the child makes a new agent (`Agent.create`).
// - One turn (`chatStream`) is one run of the SDK agent. The prompt is the
//   text of the last user message. The SDK agent holds the earlier turns
//   itself (the native conversation): the adapter sends no history.
// - The abort signal: the request `cancel` (`run.cancel()`).
//
// The module has no import of a TanStack AI package. The driver gives each
// one in `deps`.
import { withChildConnection } from "./cursor-child-connection.mjs";

/** How long the run gets to end after `cancel`, before a kill of the child. */
const CANCEL_GRACE_MS = 5000;

/** The text of a message content. `undefined` when it has a part that is not text. */
function textOf(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return undefined;
  const texts = [];
  for (const part of content) {
    if (part?.type !== "text" || typeof part.content !== "string") return undefined;
    texts.push(part.content);
  }
  return texts.join("\n");
}

/** The text of the last user message: the prompt of this run. */
function promptOf(messages) {
  const last = [...messages].reverse().find((message) => message.role === "user");
  return textOf(last?.content) ?? "";
}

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

/** `deps`, from the TanStack AI packages: `EventType`, `BaseTextAdapter`, `SandboxCapability`, `getSandbox`. */
export function makeCursorChildProbe(deps) {
  const { EventType, BaseTextAdapter, SandboxCapability, getSandbox } = deps;
  const now = () => Date.now();

  class CursorChildProbeTextAdapter extends withChildConnection(BaseTextAdapter) {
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
      const model = this.model;
      this.calls += 1;
      const call = this.calls;
      const runId = options.runId ?? this.generateId();
      const threadId = options.threadId ?? "probe-thread";
      const note = (entry) => this.note(entry);
      if (!options.capabilities)
        throw new Error('Adapter "cursor-sdk-child-probe" requires withSandbox(...).');
      const sandbox = getSandbox(options.capabilities);
      const signal = options.abortController?.signal ?? options.request?.signal ?? undefined;
      const prompt = promptOf(options.messages);
      note({
        event: "chatStream",
        call,
        promptChars: prompt.length,
        promptStart: prompt.slice(0, 120),
        messagesOfChat: options.messages.length,
      });

      const updates = channel();
      const unresolved = new Set();
      const adapter = this;
      let openText;
      let usage;
      let hadText = false;
      let connection;
      let runDone = false;
      let aborted = false;
      let turnHandlers;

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

      const onAbort = () => {
        if (aborted) return;
        aborted = true;
        note({ event: "run.cancel.sent", call });
        connection?.call("cancel").then(
          (result) => note({ event: "run.cancel.done", call, status: result?.status }),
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
        // --- The start: the child of the Session, the SDK agent, the run ---
        connection = this.connection;
        if (connection?.isClosed) connection = undefined;
        if (!connection) connection = await this.openChild({ sandbox, call });
        const myTurn = {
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
        note({ event: "run.start", call, agentId: this.agentId, sdkRunId: started.runId });
        if (signal?.aborted) onAbort();
        else signal?.addEventListener("abort", onAbort, { once: true });

        for await (const item of updates) {
          if (item.error) throw Object.assign(new Error(item.error.message), { code: item.error.code });
          if (item.result) {
            const { result } = item;
            note({
              event: "run.end",
              call,
              agentId: this.agentId,
              sdkRunId: started.runId,
              status: result.status,
              durationMs: result.durationMs,
              error: result.error,
              // The usage that the SDK reports for the run (`RunResult.usage`).
              usage: result.usage,
              model: result.model,
              resultText: result.result,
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
              note({ event: "tool.start", call, callId: update.callId, name, args });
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
              const result = update.toolCall?.result;
              note({
                event: "tool.end",
                call,
                callId: update.callId,
                name,
                // The args can be complete only here (the start can come before the model wrote them).
                args: update.toolCall?.args,
                result,
              });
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
            case "turn-ended":
              if (update.usage) {
                usage = usage
                  ? {
                      inputTokens: usage.inputTokens + update.usage.inputTokens,
                      outputTokens: usage.outputTokens + update.usage.outputTokens,
                    }
                  : update.usage;
                note({ event: "turn-ended", call, usage: update.usage });
              }
              break;
            default:
              // Each other update type of the SDK: count it, for the report of the stream.
              // `model-call-completed` has the usage of one model call.
              note({
                event: "update.other",
                call,
                type: update.type,
                ...(update.usage ? { usage: update.usage } : {}),
              });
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
        signal?.removeEventListener("abort", onAbort);
        // The connection stays open: the child lives for the Session.
        if (this.turn === turnHandlers) this.turn = undefined;
      }
    }

    structuredOutput() {
      return Promise.reject(new Error("The probe has no structured output."));
    }
  }

  /** A probe adapter for the Cursor SDK in a child process. */
  return (config = {}) => new CursorChildProbeTextAdapter(config, config.model ?? "default");
}
