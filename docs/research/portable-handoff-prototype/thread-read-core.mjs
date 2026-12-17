// PROTOTYPE for cogwork issue 1744. Not for main.
//
// A scripted `thread-read` (PH-91): the inputs that a portable handoff needs, on a thread that
// is a JSON file. It is not the Tool of Cogwork: it has no Permission mode, no index, and one
// thread. The MCP server (`thread-read-server.mjs`) and the custom tool of the Cursor SDK use it.
import { deflateSync, crc32 } from "node:zlib";

export const TOOL_NAME = "thread-read";

export const TOOL_DESCRIPTION = [
  "Read the items of a Cogwork thread: the earlier part of this conversation.",
  "With no input, it gives the newest items. `item` gives one item by its reference.",
  "A long text comes in parts: when `nextTextOffset` is not null, call again with the same `item` and `textOffset` = `nextTextOffset`.",
  "`after` or `before` with `limit` gives a range of positions. `query` searches the text of the thread.",
  "`item` with `attachment` gives an attachment of that item.",
].join(" ");

/** The input as a JSON schema. The MCP server builds the same shape with zod. */
export const INPUT_SCHEMA = {
  type: "object",
  properties: {
    thread: { type: "string", description: "The thread. The default is the thread of the caller." },
    item: { type: "string", description: "The reference of one item." },
    textOffset: {
      type: "integer",
      minimum: 0,
      description: "With `item`: where the part of a long text starts.",
    },
    attachment: {
      type: "integer",
      minimum: 1,
      description: "With `item`: the number of an attachment of the item, from 1.",
    },
    after: {
      type: "integer",
      description: "Give the items after this position, from old to new. -1 starts at the first item.",
    },
    before: { type: "integer", description: "Give the items before this position, from new to old." },
    limit: {
      type: "integer",
      minimum: 1,
      maximum: 100,
      description: "The number of items. The default is 20.",
    },
    view: {
      type: "string",
      enum: ["messages", "activity"],
      description: "`messages`: only the messages. `activity`: each item. The default is `activity`.",
    },
    maxCharsPerItem: {
      type: "integer",
      minimum: 1,
      maximum: 20000,
      description: "The characters of text for each item. The default is 4000.",
    },
    query: { type: "string", description: "Search the text of the thread for these words." },
  },
  additionalProperties: false,
};

const MESSAGE_KINDS = new Set(["user_message", "assistant_message"]);
const textOf = (item) =>
  item.kind === "command"
    ? `Command: ${item.command}\nExit code: ${item.exitCode}\n${item.output}`
    : item.kind === "file_change"
      ? `Files changed: ${item.paths.join(", ")}`
      : (item.text ?? "");

const json = (value) => ({ content: [{ type: "text", text: JSON.stringify(value) }] });
const failure = (message) => ({ content: [{ type: "text", text: message }], isError: true });

/** Answer one call. `thread` is `{ id, items }`; the position of an item is its index. */
export function threadRead(thread, input = {}) {
  if (input.thread !== undefined && input.thread !== thread.id) return failure(`No thread ${input.thread}.`);
  const maxChars = Math.min(input.maxCharsPerItem ?? 4_000, 20_000);
  const entry = (item, position, offset = 0) => {
    const text = textOf(item);
    const part = text.slice(offset, offset + maxChars);
    return {
      ref: item.ref,
      position,
      kind: item.kind,
      text: part,
      textLength: text.length,
      nextTextOffset: offset + part.length < text.length ? offset + part.length : null,
      ...(item.attachments?.length
        ? {
            attachments: item.attachments.map((attachment, index) => ({
              attachment: index + 1,
              name: attachment.name,
              mimeType: attachment.mimeType,
            })),
          }
        : {}),
    };
  };

  if (input.item !== undefined) {
    const position = thread.items.findIndex((item) => item.ref === input.item);
    if (position < 0) return failure(`No item ${input.item} in the thread ${thread.id}.`);
    const item = thread.items[position];
    if (input.attachment !== undefined) {
      const attachment = item.attachments?.[input.attachment - 1];
      if (attachment === undefined)
        return failure(`The item ${input.item} has no attachment ${input.attachment}.`);
      return {
        content: [
          {
            type: "text",
            text: `Attachment ${input.attachment} of the item ${input.item}: ${attachment.name} (${attachment.mimeType}).`,
          },
          attachment.mimeType.startsWith("image/")
            ? { type: "image", data: attachment.data, mimeType: attachment.mimeType }
            : { type: "text", text: Buffer.from(attachment.data, "base64").toString("utf8") },
        ],
      };
    }
    return json({ thread: thread.id, items: [entry(item, position, input.textOffset ?? 0)] });
  }

  const visible = thread.items
    .map((item, position) => ({ item, position }))
    .filter(({ item }) => input.view !== "messages" || MESSAGE_KINDS.has(item.kind));

  if (input.query !== undefined) {
    const words = input.query.toLowerCase().split(/\s+/u).filter(Boolean);
    const matches = visible
      .filter(({ item }) => words.every((word) => textOf(item).toLowerCase().includes(word)))
      .slice(0, input.limit ?? 20)
      .map(({ item, position }) => {
        const text = textOf(item);
        const at = Math.max(0, text.toLowerCase().indexOf(words[0] ?? "") - 80);
        return { ref: item.ref, position, kind: item.kind, excerpt: text.slice(at, at + 240) };
      });
    return json({ thread: thread.id, query: input.query, matches });
  }

  const limit = Math.min(input.limit ?? 20, 100);
  let page;
  if (input.after !== undefined)
    page = visible.filter(({ position }) => position > input.after).slice(0, limit);
  else if (input.before !== undefined)
    page = visible.filter(({ position }) => position < input.before).slice(-limit);
  else page = visible.slice(-limit);
  const last = page.at(-1)?.position;
  const first = page.at(0)?.position;
  return json({
    thread: thread.id,
    items: page.map(({ item, position }) => entry(item, position)),
    nextPosition: last !== undefined && visible.some(({ position }) => position > last) ? last : null,
    previousPosition: first !== undefined && visible.some(({ position }) => position < first) ? first : null,
  });
}

/** A PNG of 256 x 256 pixels: a red circle on a yellow background. */
export function testImage() {
  const size = 256;
  const raw = Buffer.alloc(size * (1 + size * 3));
  for (let y = 0; y < size; y++) {
    raw[y * (1 + size * 3)] = 0;
    for (let x = 0; x < size; x++) {
      const inside = (x - 128) ** 2 + (y - 128) ** 2 <= 80 ** 2;
      const at = y * (1 + size * 3) + 1 + x * 3;
      raw[at] = inside ? 220 : 250;
      raw[at + 1] = inside ? 20 : 220;
      raw[at + 2] = inside ? 30 : 40;
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const check = Buffer.alloc(4);
    check.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, check]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

export const FACTS = {
  passphrase: "CRIMSON-OTTER-88",
  passphraseRef: "T16:1:2",
  longRef: "T16:4:1",
  verdict: "FINAL VERDICT: the migration is safe after index 4 is rebuilt.",
  rangeWords: ["Zinc", "Yttrium", "Xenon"],
  searchWord: "quokka",
  searchRef: "T16:8:1",
  imageRef: "T16:2:0",
};

/** The thread of cases 16 and 17: 24 items, with one fact for each kind of read. */
export function fixtureThread() {
  const base = { harness: "codex", model: "gpt-6.3-astra" };
  const filler = (index) =>
    `Filler item ${index}: the agent read a module and reported that it has no problem.`;
  const long = [
    ...Array.from(
      { length: 150 },
      (_, index) =>
        `Line ${index + 1} of the review: the table of step ${index + 1} has no problem, and its index is correct.`,
    ),
    FACTS.verdict,
    ...Array.from({ length: 20 }, (_, index) => `Appendix line ${index + 1}: no more findings.`),
  ].join("\n");
  const items = [
    { ref: "T16:1:0", kind: "user_message", text: "Start the review of the staging gate." },
    { ref: "T16:1:1", kind: "command", command: "ls gates", exitCode: 0, output: "staging\nproduction\n" },
    {
      ref: FACTS.passphraseRef,
      kind: "assistant_message",
      text: `The passphrase for the staging gate is ${FACTS.passphrase}.`,
    },
    {
      ref: FACTS.imageRef,
      kind: "user_message",
      text: "This is the mark of the project.",
      attachments: [{ name: "mark.png", mimeType: "image/png", data: testImage().toString("base64") }],
    },
    { ref: "T16:2:1", kind: "assistant_message", text: "I see the mark." },
    { ref: "T16:3:0", kind: "user_message", text: filler(5) },
    { ref: "T16:3:1", kind: "assistant_message", text: filler(6) },
    { ref: "T16:4:0", kind: "user_message", text: "Write the full review of the migration." },
    { ref: FACTS.longRef, kind: "assistant_message", text: long },
    { ref: "T16:5:0", kind: "user_message", text: filler(9) },
    { ref: "T16:5:1", kind: "assistant_message", text: filler(10) },
    { ref: "T16:5:2", kind: "user_message", text: filler(11) },
    { ref: "T16:5:3", kind: "assistant_message", text: filler(12) },
    {
      ref: "T16:6:0",
      kind: "user_message",
      text: `${FACTS.rangeWords[0]} is the first element of the list.`,
    },
    {
      ref: "T16:6:1",
      kind: "assistant_message",
      text: `${FACTS.rangeWords[1]} is the second element of the list.`,
    },
    {
      ref: "T16:6:2",
      kind: "assistant_message",
      text: `${FACTS.rangeWords[2]} is the third element of the list.`,
    },
    { ref: "T16:7:0", kind: "user_message", text: filler(16) },
    { ref: "T16:7:1", kind: "assistant_message", text: filler(17) },
    { ref: "T16:7:2", kind: "user_message", text: filler(18) },
    { ref: "T16:8:0", kind: "user_message", text: "Which animal is on the logo of the test suite?" },
    {
      ref: FACTS.searchRef,
      kind: "assistant_message",
      text: `The animal on the logo of the test suite is a ${FACTS.searchWord}.`,
    },
    { ref: "T16:9:0", kind: "user_message", text: filler(21) },
    { ref: "T16:9:1", kind: "assistant_message", text: filler(22) },
    { ref: "T16:9:2", kind: "assistant_message", text: filler(23) },
  ];
  return { id: "thread-16", items: items.map((item) => ({ ...base, ...item })) };
}
