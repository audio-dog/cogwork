// PROTOTYPE, not for a pull request. The text of a message of `chat()`: the
// Cursor SDK takes a prompt and a steer as text only.

/** The text of a message content. `undefined` when it has a part that is not text. */
export function textOf(content) {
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
export function promptOf(messages) {
  const last = [...messages].reverse().find((message) => message.role === "user");
  return textOf(last?.content) ?? "";
}
