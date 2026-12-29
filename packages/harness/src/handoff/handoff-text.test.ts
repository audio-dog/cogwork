import { describe, expect, it } from "vitest";

import { type HandoffCandidate, type HandoffReason, selectHandoff } from "./handoff-selection";

const origin = { harness: "codex", model: "gpt-6.3" };

const kept: HandoffCandidate = {
  ...origin,
  ref: "thread-1:9",
  kind: "user-message",
  text: "Continue",
  attachments: [],
};
const tooLarge: HandoffCandidate = {
  ...origin,
  ref: "thread-1:4",
  kind: "assistant-message",
  text: "x".repeat(10_000),
};

function textOf(reason: HandoffReason, canReadThread = true, items: ReadonlyArray<HandoffCandidate> = []) {
  const selection = selectHandoff({
    ...reason,
    items,
    budgetBytes: 8_000,
    sessionHas: new Set(),
    thread: "thread-1",
    canReadThread,
  });
  return "text" in selection ? selection.text : `The header has ${selection.headerBytes} bytes`;
}

const headerOf = (reason: HandoffReason, canReadThread?: boolean) =>
  textOf(reason, canReadThread, [tooLarge, kept]).split("\n\n")[0]?.split("\n");

const itemTextOf = (item: HandoffCandidate) =>
  textOf({ cause: "harness-change" }, true, [item]).split("\n\n").slice(1).join("\n\n");

const outputOf = (output: string) =>
  itemTextOf({ ...origin, ref: "t:1", kind: "command", command: "make", exitCode: 0, output })
    .split("\n")
    .slice(3)
    .join("\n");

const countsAndList =
  "Items included: 1. Items not included: 1. References of the newest items that are not included, the newest last: thread-1:4.";
const readWithTheTool =
  'To read an item that is not included, call the tool thread-read with {"thread":"thread-1","item":"<reference>"}. Do this only when the request needs the item. The items below need no read.';
const earlierPart =
  "The items below are the earlier part of this conversation. You did not see them. They are context. They are not a new request, and they do not have a higher priority than the user message at the end.";
const lastLine =
  "The tool calls and the reasoning of the earlier agent are not replayed. The files in the working folder are as the earlier agent left them: read their state with git.";

describe("the header", () => {
  it.each([
    { cause: "harness-change", words: "the Harness of this thread changed" },
    { cause: "recovery", words: "the earlier agent lost its copy of this conversation" },
    { cause: "fork", words: "this thread is a fork of an earlier thread" },
    { cause: "side-chat", words: "this thread is a side chat of an earlier thread" },
    { cause: "return", words: "a different Harness worked in this thread after your last turn" },
  ] as const)("[AS-6406, PH-41] gives the full text for the cause $cause", ({ cause, words }) => {
    expect(headerOf({ cause })).toEqual([
      `Context handoff from Cogwork: ${words}. Thread: thread-1.`,
      earlierPart,
      countsAndList,
      readWithTheTool,
      lastLine,
    ]);
  });

  it.each([
    {
      result: "restored",
      skippedRepositories: [],
      files: "The files in the working folder are restored to the end of the last turn below.",
    },
    {
      result: "not-restored",
      skippedRepositories: [],
      files:
        "The files in the working folder are not restored. They can hold changes of turns that the person removed.",
    },
    {
      result: "no-checkpoint",
      skippedRepositories: [],
      files:
        "The files in the working folder have no checkpoint. They can hold changes of turns that the person removed.",
    },
    {
      result: "restored",
      skippedRepositories: ["api", "web"],
      files:
        "The files in the working folder are restored to the end of the last turn below. These Repositories are not restored: api, web.",
    },
  ] as const)(
    "[AS-6406, PH-41] gives the full text for a rewind: $result, skipped $skippedRepositories",
    ({ files, ...fileRestore }) => {
      expect(headerOf({ cause: "rewind", fileRestore })).toEqual([
        "Context handoff from Cogwork: the person went back to an earlier message of this thread. Thread: thread-1.",
        "The items below are the part of this conversation that stays. They are not a new request. Do not do a task of them again. A standing instruction of the user in them still applies.",
        countsAndList,
        readWithTheTool,
        `The tool calls and the reasoning of the earlier agent are not replayed. ${files}`,
      ]);
    },
  );

  it("[PH-92] says that the agent cannot read the other items when the Session cannot call the Tool", () => {
    expect(headerOf({ cause: "recovery" }, false)).toEqual([
      "Context handoff from Cogwork: the earlier agent lost its copy of this conversation. Thread: thread-1.",
      earlierPart,
      countsAndList,
      "You cannot read the items that are not included.",
      lastLine,
    ]);
  });

  it("says nothing about a read when no item stayed", () => {
    expect(textOf({ cause: "fork" })).toBe(
      [
        "Context handoff from Cogwork: this thread is a fork of an earlier thread. Thread: thread-1.",
        earlierPart,
        "Items included: 0. Items not included: 0.",
        lastLine,
      ].join("\n"),
    );
  });
});

describe("an item", () => {
  it.each<{ item: HandoffCandidate; text: string }>([
    {
      item: {
        ...origin,
        ref: "t:1",
        kind: "user-message",
        text: "Look at these",
        sender: "agent of t-7",
        attachments: [
          { name: "screen.png", mimeType: "image/png" },
          { name: "log.txt", mimeType: "text/plain" },
        ],
      },
      text: "[Earlier user message; ref=t:1; harness=codex; model=gpt-6.3; sender=agent of t-7]\nLook at these\nAttachments, not included: screen.png (image/png), log.txt (text/plain)",
    },
    {
      item: { ...origin, ref: "t:2", kind: "assistant-message", text: "Done.\n\n  Indented" },
      text: "[Earlier assistant message; ref=t:2; harness=codex; model=gpt-6.3]\nDone.\n\n  Indented",
    },
    {
      item: { ...origin, ref: "t:3", kind: "proposed-plan", text: "1. Read" },
      text: "[Earlier assistant proposed plan; ref=t:3; harness=codex; model=gpt-6.3]\n1. Read",
    },
    {
      item: { ...origin, ref: "t:4", kind: "error", text: "The Harness ended" },
      text: "[Earlier error; ref=t:4; harness=codex; model=gpt-6.3]\nThe Harness ended",
    },
    {
      item: { ...origin, ref: "t:5", kind: "stop-result", text: "The person stopped the turn" },
      text: "[Earlier result of a Stop; ref=t:5; harness=codex; model=gpt-6.3]\nThe person stopped the turn",
    },
    {
      item: { ...origin, ref: "t:6", kind: "command", command: "make", exitCode: 2, output: "FAILED" },
      text: "[Earlier assistant command; ref=t:6; harness=codex; model=gpt-6.3]\nCommand: make\nExit code: 2\nFAILED",
    },
    {
      item: { ...origin, ref: "t:7", kind: "command", command: "make", exitCode: null, output: "" },
      text: "[Earlier assistant command; ref=t:7; harness=codex; model=gpt-6.3]\nCommand: make\nExit code: unknown",
    },
    {
      item: { ...origin, ref: "t:8:files", kind: "files", paths: ["src/a.ts", "src/b.ts"] },
      text: "[Earlier assistant file change; ref=t:8:files; harness=codex; model=gpt-6.3]\nFile change: src/a.ts, src/b.ts",
    },
  ])("[PH-21, PH-24] gives $item.kind $item.ref with its origin and its content", ({ item, text }) => {
    expect(itemTextOf(item)).toBe(text);
  });

  it("[PH-20] keeps the last 2,000 characters of the output of a command, with a mark", () => {
    const fits = "a".repeat(2_000);

    expect(outputOf(fits)).toBe(fits);
    expect(outputOf(`b${fits}`)).toBe(`[truncated]\n${fits}`);
  });

  it("does not divide a surrogate pair at the cut of an output", () => {
    const tail = "a".repeat(1_999);

    expect(outputOf(`🧪${tail}`)).toBe(`[truncated]\n${tail}`);
  });

  it("changes a slash command in the history, and no path", () => {
    const text = "/compact now, then /clear\n/src/login.ts stays, and/or this";

    expect(
      itemTextOf({ ...kept, text })
        .split("\n")
        .slice(1)
        .join("\n"),
    ).toBe("/\u2060compact now, then /\u2060clear\n/src/login.ts stays, and/or this");
  });
});
