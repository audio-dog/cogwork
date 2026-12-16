// PROTOTYPE, not for a pull request. The tools that the child program gives
// the SDK agent as custom tools, and the handler of their calls in the
// adapter. A custom tool of the SDK is a callback in the child: it sends the
// request `tool/call` to the adapter and waits for the result.
//
// - `ask-person` (the Cogwork question Tool): the handler calls
//   `liveTurn.request({ kind: 'question' })`. With no live turn (the published
//   `@tanstack/ai`), no person can answer.
// - a tool of `chat()` (a Cogwork Tool, `toolRoute: 'custom'`): it runs in the
//   process of the adapter.

/** The Cogwork question Tool. */
export const ASK_PERSON = {
  name: "ask-person",
  description:
    "Ask the person a question and wait for the answer. Use it when you need a decision from the person.",
  inputSchema: {
    type: "object",
    properties: {
      question: { type: "string" },
      options: { type: "array", items: { type: "string" } },
    },
    required: ["question"],
  },
};

/**
 * The handler of a request of the child in one turn (`chatStream` call).
 * `liveTurn` is `undefined` when the packages have no live turn.
 */
export function makeToolCallHandler({
  config,
  liveTurn,
  toolsByName,
  threadId,
  options,
  signal,
  note,
  call,
}) {
  // --- A request of the child: a custom tool waits for its result ---
  return async (message) => {
    if (message.method !== "tool/call") throw new Error(`No method ${message.method}`);
    const { name, args } = message.params ?? {};
    note({ event: "tool/call", call, name, args: JSON.stringify(args ?? {}).slice(0, 300) });
    if (name === ASK_PERSON.name && config.askTool) {
      if (!liveTurn) {
        return { content: [{ type: "text", text: "No person is available to answer." }], isError: true };
      }
      const request = {
        kind: "question",
        message: String(args?.question),
        schema: {
          type: "object",
          properties: {
            answer: Array.isArray(args?.options)
              ? { type: "string", enum: args.options }
              : { type: "string" },
          },
          required: ["answer"],
        },
      };
      note({ event: "request.sent", kind: request.kind, message: request.message });
      try {
        const answer = await liveTurn.request(request);
        note({ event: "request.answered", kind: request.kind, answer });
        return JSON.stringify(answer);
      } catch (error) {
        note({
          event: "request.stopped",
          kind: request.kind,
          error: `${error?.name}: ${error?.message}`,
        });
        return { content: [{ type: "text", text: "No person is available to answer." }], isError: true };
      }
    }
    // A tool of `chat()`: it runs here, in the process of the adapter.
    const tool = toolsByName.get(name);
    if (!tool?.execute) throw new Error(`Unknown tool: ${name}`);
    const result = await tool.execute(args ?? {}, {
      threadId,
      context: options.context,
      abortSignal: signal,
      emitCustomEvent: () => {},
    });
    note({ event: "tool/call.done", call, name, result: JSON.stringify(result ?? null).slice(0, 200) });
    return typeof result === "string" ? result : JSON.stringify(result ?? null);
  };
}
