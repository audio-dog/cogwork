// PROTOTYPE (#1735), not for a pull request. The one adapter object that
// `@tanstack/ai-harness` gets for each thread (PO-15), and the Cogwork plugin
// that writes a fact between turns to the log with `ctx.emit` (SS-42).
import { randomUUID } from "node:crypto";

import type { StreamChunk, TextOptions } from "@tanstack/ai";
import { createPluginEvent, definePlugin } from "@tanstack/ai-harness";
import type * as Effect from "effect/Effect";

import { chunks, textOfContent } from "./driver";
import { type LiveSession, setView } from "./harness-interaction-state";

export const makeEmitters = () => {
  const emitters = new Map<string, (name: string, value: unknown) => void>();
  /** Events that came before the package session opened: written when the plugin sets up. */
  const early = new Map<string, Array<[string, unknown]>>();
  const emit = (threadId: string, name: string, value: unknown) => {
    const send = emitters.get(threadId);
    if (send) send(name, value);
    else early.set(threadId, [...(early.get(threadId) ?? []), [name, value]]);
  };
  const plugin = definePlugin({
    name: "cogwork/harness-interaction",
    setup: (ctx) => {
      const threadId = ctx.session.threadId;
      const send = (name: string, value: unknown) => ctx.emit(createPluginEvent(name), value);
      emitters.set(threadId, send);
      for (const [name, value] of early.get(threadId) ?? []) send(name, value);
      early.delete(threadId);
      ctx.resources.signal.addEventListener("abort", () => {
        if (emitters.get(threadId) === send) emitters.delete(threadId);
      });
    },
  });
  return { emit, plugin };
};

/** The adapter holds no process and no state between calls: it finds the live Session by `threadId`. */
export const sharedAdapter = (
  registry: Map<string, LiveSession>,
  runPromise: <A>(effect: Effect.Effect<A>) => Promise<A>,
) => ({
  kind: "text",
  name: "cogwork-harness-interaction",
  model: "harness",
  "~types": {
    providerOptions: {},
    inputModalities: ["text"],
    messageMetadataByModality: {},
    toolCapabilities: [],
    toolCallMetadata: undefined,
    systemPromptMetadata: undefined,
  },
  supportsCombinedToolsAndSchema: () => true,
  structuredOutput: () => Promise.reject(new Error("no structured output")),
  chatStream: (options: TextOptions): AsyncIterable<StreamChunk> => {
    const threadId = String(options.threadId);
    const live = registry.get(threadId);
    if (!live?.connection) {
      return (async function* () {
        yield chunks.error(`No live Session for thread ${threadId}`);
      })();
    }
    const lastOther = options.messages.findLastIndex((message) => message.role !== "user");
    const text = options.messages
      .slice(lastOther + 1)
      .map((message) => textOfContent(message.content))
      .filter((part) => part !== "")
      .join("\n");
    const turn = live.currentTurn;
    live.currentTurn = undefined;
    const runId = options.runId ?? randomUUID();
    const inputId = turn?.inputId;
    if (inputId)
      void runPromise(setView(live, (view) => ({ ...view, turn: { inputId, operationId: runId } })));
    const stream = live.connection.runTurn({
      runId,
      threadId,
      inputId,
      text,
      continuation: turn?.continuation ?? false,
      signal: options.abortController?.signal ?? options.request?.signal ?? undefined,
    });
    return (async function* () {
      try {
        yield* stream;
      } finally {
        void runPromise(
          setView(live, (view) =>
            view.turn?.operationId === runId || (inputId !== undefined && view.turn?.inputId === inputId)
              ? { ...view, turn: null }
              : view,
          ),
        );
      }
    })();
  },
});
