import { describe, expect, it } from "vitest";

import { handoffBudgetBytes } from "./handoff-budget";
import {
  type HandoffItem,
  type HandoffReason,
  itemReference,
  readItemReference,
  selectHandoff,
} from "./handoff-selection";

const origin = { harness: "claude-code", model: "claude-opus-5-5" };
const user = (ref: string, text: string): HandoffItem => ({
  ...origin,
  ref,
  kind: "user-message",
  text,
  attachments: [],
});
const assistant = (ref: string, text: string): HandoffItem => ({
  ...origin,
  ref,
  kind: "assistant-message",
  text,
});
const command = (ref: string, commandLine: string): HandoffItem => ({
  ...origin,
  ref,
  kind: "command",
  command: commandLine,
  exitCode: 0,
  output: "",
});

const select = (
  items: ReadonlyArray<HandoffItem>,
  { budgetBytes = 64_000, sessionHas = new Set<string>(), canReadThread = true } = {},
  reason: HandoffReason = { cause: "harness-change" },
) => selectHandoff({ ...reason, items, budgetBytes, sessionHas, thread: "thread-1", canReadThread });

function selected(...input: Parameters<typeof select>) {
  const selection = select(...input);
  if (!("text" in selection)) throw new Error(`The header has ${selection.headerBytes} bytes`);
  return selection;
}

const listedIn = (text: string) => /the newest last: (.*)\.$/m.exec(text)?.[1]?.split(", ") ?? [];

describe("the selection", () => {
  const large = "x".repeat(10_000);
  const conversation: ReadonlyArray<HandoffItem> = [
    user("u1", large),
    assistant("a1", large),
    command("c1", large),
    { ...origin, ref: "p1", kind: "proposed-plan", text: large },
    user("u2", large),
    assistant("a2", large),
    command("c2", large),
    { ...origin, ref: "e1", kind: "error", text: large },
    user("u3", large),
    assistant("a3", large),
  ];

  it.each([
    { count: 1, went: ["u3"] },
    { count: 2, went: ["u3", "a3"] },
    { count: 3, went: ["u1", "u3", "a3"] },
    { count: 4, went: ["u1", "c2", "u3", "a3"] },
    { count: 5, went: ["u1", "c2", "e1", "u3", "a3"] },
    { count: 6, went: ["u1", "a2", "c2", "e1", "u3", "a3"] },
    { count: 7, went: ["u1", "u2", "a2", "c2", "e1", "u3", "a3"] },
    { count: 8, went: ["u1", "p1", "u2", "a2", "c2", "e1", "u3", "a3"] },
    { count: 9, went: ["u1", "a1", "p1", "u2", "a2", "c2", "e1", "u3", "a3"] },
    { count: 10, went: ["u1", "a1", "c1", "p1", "u2", "a2", "c2", "e1", "u3", "a3"] },
  ])("[PH-22] with room for $count items, it takes $went", ({ count, went }) => {
    const selection = selected(conversation, { budgetBytes: 2_000 + count * 10_200 });

    expect(selection.went).toEqual(went);
    expect([...selection.text.matchAll(/; ref=(\w+);/g)].map(([, ref]) => ref)).toEqual(went);
  });

  it("[PH-20] skips an item that does not fit, holds no part of it, and goes on with the next one", () => {
    const { text, went, stayed } = selected(
      [
        user("u1", "The first request"),
        assistant("a1", "A short reply"),
        assistant("a2", "界🧪".repeat(900)),
      ],
      { budgetBytes: 3_000 },
    );

    expect({ went, stayed }).toEqual({ went: ["u1", "a1"], stayed: ["a2"] });
    expect(text).not.toContain("界");
  });

  it("[PH-21] gives an item that is not a candidate in no list and in no text", () => {
    const selection = selected([user("u1", "Go"), { ...origin, ref: "r1", kind: "other" }]);

    expect(selection).toMatchObject({ went: ["u1"], stayed: [] });
    expect(selection.text).not.toContain("r1");
  });

  it("[PH-25] does not give an item that the Session got before", () => {
    const items = [user("u1", "First"), assistant("a1", "Reply"), user("u2", "Second")];
    const selection = selected(items, { sessionHas: new Set(["u1", "a1"]) });

    expect(selection).toMatchObject({ went: ["u2"], stayed: [] });
    expect(selection.text).not.toContain("First");
  });

  it("[HM-16] gives only the facts of the items that stay after a rewind, in the budget", () => {
    const { text, went, sizeBytes } = selected(
      [user("u1", "Add a login page"), assistant("a1", "Added")],
      { budgetBytes: 1_500 },
      { cause: "rewind", fileRestore: { result: "restored", skippedRepositories: [] } },
    );

    expect(went).toEqual(["u1", "a1"]);
    expect(text.split("\n\n").slice(1)).toEqual([
      "[Earlier user message; ref=u1; harness=claude-code; model=claude-opus-5-5]\n> Add a login page",
      "[Earlier assistant message; ref=a1; harness=claude-code; model=claude-opus-5-5]\n> Added",
    ]);
    expect(sizeBytes).toBeLessThanOrEqual(1_500);
  });

  it("[HM-17] gives the same bytes for a second rewind to the same point", () => {
    const rewind = () =>
      selected(
        structuredClone(conversation),
        { budgetBytes: 45_000 },
        { cause: "rewind", fileRestore: { result: "not-restored", skippedRepositories: ["api"] } },
      );

    expect(rewind()).toEqual(rewind());
  });
});

describe("the budget of the selection", () => {
  const random = (seed: number) => Math.abs(Math.sin(seed) * 10_000) % 1;
  const kinds = [user, assistant, command, (ref: string): HandoffItem => ({ ...origin, ref, kind: "other" })];
  function randomItem(round: number, index: number) {
    const seed = round * 1_000 + index;
    const ref = `${"é".repeat(random(seed + 0.1) * (round % 3) * 15)}:${100 + index}`;
    const text = `${"界🧪 a\n".repeat(random(seed + 0.2) ** 4 * 400)}${"b".repeat(random(seed + 0.4) * 20)}`;
    return kinds[Math.floor(random(seed + 0.3) * kinds.length)]!(ref, text);
  }

  function randomRound(round: number) {
    const items = Array.from({ length: Math.floor(random(round) * 120) }, (_, index) =>
      randomItem(round, index),
    );
    const budgetBytes = Math.floor(random(round + 0.5) * 12_000);
    const selection = select(items, { budgetBytes, canReadThread: round % 2 === 0 });
    return { candidates: items.filter(({ kind }) => kind !== "other").length, budgetBytes, selection };
  }

  it("[MA-248] gives no text larger than its budget, for 400 random lists of items", () => {
    const fits = Array.from({ length: 400 }, (_, round) => randomRound(round)).flatMap(
      ({ selection, ...round }) => ("text" in selection ? [{ ...round, ...selection }] : []),
    );

    expect(fits.length).toBeGreaterThan(300);
    expect(fits.filter(({ sizeBytes, budgetBytes }) => sizeBytes > budgetBytes)).toEqual([]);
    expect(fits.filter(({ sizeBytes, text }) => sizeBytes !== new Blob([text]).size)).toEqual([]);
    expect(
      fits.filter(({ candidates, went, stayed }) => new Set([...went, ...stayed]).size !== candidates),
    ).toEqual([]);
  });

  it("[AS-6408] leaves out an item that fits only without the marks of its lines", () => {
    const manyLines = [user("u1", "a\n".repeat(1_000))];
    const { sizeBytes } = selected(manyLines);

    // The marks of the item have 2,002 bytes, and the room that the header reserves is less than 1,000.
    expect(selected(manyLines, { budgetBytes: sizeBytes + 1_000 }).went).toEqual(["u1"]);
    expect(selected(manyLines, { budgetBytes: sizeBytes - 1_000 }).stayed).toEqual(["u1"]);
  });

  it("[AS-6408, MA-248] keeps the budget when a reference gets shorter in its one line", () => {
    const fillers = Array.from({ length: 40 }, (_, index) => user(`u${index}`, "a"));
    const shorter = Array.from({ length: 20 }, (_, index) => `${"\n".repeat(60)}${index}`);
    const tooLarge = [...shorter, "r".repeat(50)].map((ref) => assistant(ref, "x".repeat(20_000)));
    const rounds = Array.from({ length: 400 }, (_, index) => 1_300 + index).map((budgetBytes) => ({
      budgetBytes,
      selection: selected([...fillers, ...tooLarge], { budgetBytes }),
    }));

    expect(rounds.filter(({ selection }) => listedIn(selection.text).length === 0)).toEqual([]);
    expect(rounds.filter(({ budgetBytes, selection }) => selection.sizeBytes > budgetBytes)).toEqual([]);
  });

  it("[MA-248] gives DoesNotFit with the size of the header when the header is larger than the budget", () => {
    const { sizeBytes } = selected([]);

    const tooSmall = select([], { budgetBytes: sizeBytes - 1 });

    expect(select([], { budgetBytes: sizeBytes })).toHaveProperty("_tag", "Selected");
    expect(tooSmall).toHaveProperty("_tag", "DoesNotFit");
    expect(tooSmall).toHaveProperty("headerBytes", sizeBytes);
  });

  it("[PH-A7] lists the references of the newest 20 items that stayed, the newest last", () => {
    const items = Array.from({ length: 25 }, (_, index) => assistant(`t:${index + 1}`, "x".repeat(20_000)));
    const { text, stayed } = selected(items, { budgetBytes: 10_000 });

    expect(stayed).toHaveLength(25);
    expect(listedIn(text)).toEqual(Array.from({ length: 20 }, (_, index) => `t:${index + 6}`));
  });

  it("[PH-A7, MA-248] gives the list of references an eighth of the budget at most", () => {
    const refs = Array.from({ length: 10 }, (_, index) => `${"t".repeat(98)}:${index}`);
    const items = refs.map((ref) => assistant(ref, "x".repeat(20_000)));

    // The words of the list have 80 bytes, and each reference has 102 with its comma.
    expect(listedIn(selected(items, { budgetBytes: 4_000 }).text)).toEqual(refs.slice(-4));
  });

  it.each([
    { tokens: undefined, bytes: 64_000 },
    { tokens: 20_000, bytes: 80_000 },
    { tokens: 1_023, bytes: 4_096 },
    { tokens: 64_000, bytes: 256_000 },
    { tokens: 64_001, bytes: 256_000 },
  ])("[PH-30, PH-32, MA-249] gives $bytes bytes for a setting of $tokens tokens", ({ tokens, bytes }) => {
    expect(handoffBudgetBytes(tokens)).toBe(bytes);
  });
});

describe("the reference of an item", () => {
  it.each([
    { thread: "thread-1", position: 0, files: false, text: "thread-1:0" },
    { thread: "thread-1", position: 42, files: true, text: "thread-1:42:files" },
    { thread: "import:claude:7", position: 3, files: false, text: "import:claude:7:3" },
    { thread: "a:1:files", position: 2, files: true, text: "a:1:files:2:files" },
  ])("[PH-93, MA-409] $text names one item, and reads back", ({ text, ...reference }) => {
    expect(itemReference(reference)).toBe(text);
    expect(readItemReference(text)).toEqual(reference);
  });

  it.each(["", "thread-1", ":4", "thread-1:", "thread-1:files", "thread-1:4:file", "thread-1:04", "t:1e3"])(
    "[MA-409] reads nothing from %j",
    (text) => {
      expect(readItemReference(text)).toBeUndefined();
    },
  );
});
