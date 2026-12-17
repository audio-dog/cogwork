// PROTOTYPE for cogwork issue 1744. Cases 1 to 3 and case 7 of the ticket.
// Run: node --test selection.test.ts
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  DOES_NOT_FIT_MESSAGE,
  handoffBudgetBytes,
  isNativeSlashCommand,
  limitCommandOutput,
  quoteSlashCommands,
  selectHandoff,
  withHandoff,
  type SelectionInput,
  type TimelineItem,
} from "./selection.ts";

const base = { harness: "claude-code", model: "sonnet" } as const;
const user = (ref: string, text: string): TimelineItem => ({ ...base, ref, kind: "user_message", text });
const assistant = (ref: string, text: string): TimelineItem => ({
  ...base,
  ref,
  kind: "assistant_message",
  text,
});
const command = (ref: string, output: string, exitCode = 0): TimelineItem => ({
  ...base,
  ref,
  kind: "command",
  command: `step ${ref}`,
  exitCode,
  output,
});
const input = (
  items: ReadonlyArray<TimelineItem>,
  budgetBytes: number,
  more: Partial<SelectionInput> = {},
): SelectionInput => ({
  items,
  budgetBytes,
  sessionHas: new Set(),
  cause: "harness_change",
  thread: "thread-1",
  canReadThread: true,
  ...more,
});
const selected = (value: ReturnType<typeof selectHandoff>) => {
  assert.equal(value._tag, "Selected");
  if (value._tag !== "Selected") throw new Error("not selected");
  return value;
};

describe("case 1: the selection", () => {
  it("fills in the order of PH-22", () => {
    // Each item has the same size in the text, so the budget decides only how many items go.
    const sizeOf = (item: TimelineItem) => selected(selectHandoff(input([item], 100_000))).sizeBytes;
    const target = sizeOf(command("c0", "")) + 300;
    const sameSize = (make: (text: string) => TimelineItem) => make("x".repeat(target - sizeOf(make(""))));
    const items = [
      sameSize((text) => user("u1", text)),
      sameSize((text) => assistant("a1", text)),
      sameSize((text) => command("c1", text)),
      sameSize((text) => user("u2", text)),
      sameSize((text) => assistant("a2", text)),
      sameSize((text) => command("c2", text)),
      sameSize((text) => user("u3", text)),
      sameSize((text) => assistant("a3", text)),
    ];
    assert.equal(new Set(items.map(sizeOf)).size, 1);
    const wentAt = (count: number) => {
      // Find the smallest budget that lets `count` items go.
      for (let budget = 0; budget < 100_000; budget += 8) {
        const result = selectHandoff(input(items, budget));
        if (result._tag === "Selected" && result.went.length === count) return result.went;
      }
      throw new Error(`no budget for ${count} items`);
    };
    assert.deepEqual(wentAt(1), ["u3"]);
    assert.deepEqual(wentAt(2), ["u3", "a3"]);
    assert.deepEqual(wentAt(3), ["u1", "u3", "a3"]);
    assert.deepEqual(wentAt(4), ["u1", "c2", "u3", "a3"]);
    assert.deepEqual(wentAt(5), ["u1", "a2", "c2", "u3", "a3"]);
    assert.deepEqual(wentAt(6), ["u1", "u2", "a2", "c2", "u3", "a3"]);
    assert.deepEqual(wentAt(7), ["u1", "a1", "u2", "a2", "c2", "u3", "a3"]);
    assert.deepEqual(wentAt(8), ["u1", "a1", "c1", "u2", "a2", "c2", "u3", "a3"]);
  });

  it("shows the items in the order of the conversation", () => {
    const result = selected(
      selectHandoff(input([user("u1", "AAA"), assistant("a1", "BBB"), user("u2", "CCC")], 10_000)),
    );
    assert.ok(result.text.indexOf("AAA") < result.text.indexOf("BBB"));
    assert.ok(result.text.indexOf("BBB") < result.text.indexOf("CCC"));
  });

  it("t3code: omits oversized multilingual items whole, preserves original constraints and recent work", () => {
    const first = user("item:one", "Preserve every line.\n\n  And this indentation.\n");
    const last = assistant("item:two", `Partial work: 日本語 🧪 مرحبا\n${"x".repeat(600)}`);
    const result = selected(
      selectHandoff(
        input(
          [first, assistant("huge", "界🧪".repeat(20_000)), assistant("old", "a".repeat(4_000)), last],
          3_000,
        ),
      ),
    );
    assert.deepEqual(result.went, ["item:one", "item:two"]);
    assert.deepEqual(result.stayed, ["huge", "old"]);
    assert.ok(result.sizeBytes <= 3_000);
    // An item goes complete or not at all (PH-20).
    assert.ok(result.text.includes("Preserve every line.\n\n  And this indentation.\n"));
    assert.ok(result.text.includes(`Partial work: 日本語 🧪 مرحبا\n${"x".repeat(600)}`));
    assert.ok(!result.text.includes("界🧪界🧪"));
  });

  it("t3code: keeps every plan ahead of capped command output, and the latest command outcome", () => {
    const items = [1, 2, 3, 4, 5, 6].flatMap((run) => [
      user(`u${run}`, `Write plan ${run}, run the command, then reply DONE_${run}.`),
      assistant(`a${run}`, `1. Plan ${run} starts here.\n${"word ".repeat(1_800)}`),
      command(`c${run}-1`, "X".repeat(8_500)),
      assistant(`done${run}`, `DONE_${run}`),
    ]);
    const budgetBytes = handoffBudgetBytes({
      settingTokens: 16_000,
      contextWindow: 200_000,
      usedTokens: 0,
      message: "Continue",
      attachments: [],
    });
    assert.equal(budgetBytes, 64_000);
    const result = selected(selectHandoff(input(items, budgetBytes)));
    const conversation = items.filter((item) => item.kind !== "command").map((item) => item.ref);
    assert.deepEqual(
      result.went.filter((ref) => !ref.startsWith("c")),
      conversation,
    );
    assert.ok(result.went.includes("c6-1"));
    assert.ok(result.sizeBytes <= budgetBytes);
  });

  it("t3code: points the read at the items that stayed", () => {
    const result = selected(
      selectHandoff(
        input(
          [
            user("item:one", "Preserve every line."),
            assistant("item:omitted", "o".repeat(4_000)),
            assistant("item:recent-0", "recent"),
            assistant("item:recent-1", "recent"),
            assistant("item:recent-2", "recent"),
          ],
          3_000,
        ),
      ),
    );
    assert.deepEqual(result.stayed, ["item:omitted"]);
    assert.ok(result.text.includes("the newest last: item:omitted."));
    assert.ok(result.text.includes('thread-read with {"thread":"thread-1","item":"<reference>"}'));
  });

  it("t3code: counts UTF-8 bytes across many messages", () => {
    const items = Array.from({ length: 500 }, (_, index) =>
      index % 2 === 1
        ? assistant(`item:${index}`, '\u0000\\"🧪界'.repeat(15))
        : user(`item:${index}`, '\u0000\\"🧪界'.repeat(15)),
    );
    for (const budget of [2_000, 4_000, 16_000]) {
      const result = selected(selectHandoff(input(items, budget)));
      assert.ok(result.sizeBytes <= budget, `${result.sizeBytes} > ${budget}`);
      assert.equal(result.sizeBytes, Buffer.byteLength(result.text));
      assert.ok(result.stayed.length > 0);
      assert.equal(result.went.length + result.stayed.length, 500);
    }
  });

  it("the text is never larger than the budget, for 400 random threads", () => {
    let seed = 1744;
    const random = () => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed / 2_147_483_648;
    };
    let doesNotFit = 0;
    for (let round = 0; round < 400; round++) {
      const items = Array.from({ length: 1 + Math.floor(random() * 120) }, (_, index): TimelineItem => {
        const ref = `item-${"x".repeat(Math.floor(random() * 30))}-${index}`;
        const text = "界🧪 word\n".repeat(Math.floor(random() * 400));
        const pick = random();
        if (pick < 0.3) return user(ref, text);
        if (pick < 0.6) return assistant(ref, text);
        if (pick < 0.8) return command(ref, text);
        if (pick < 0.9) return { ...base, ref, kind: "file_change", paths: ["src/a.ts", "src/b.ts"] };
        return { ...base, ref, kind: "reasoning", text };
      });
      const budget = Math.floor(random() * 70_000);
      const result = selectHandoff(input(items, budget, { canReadThread: random() < 0.5 }));
      if (result._tag === "DoesNotFit") {
        doesNotFit++;
        assert.ok(result.headerBytes > budget);
        continue;
      }
      assert.ok(result.sizeBytes <= budget, `round ${round}: ${result.sizeBytes} > ${budget}`);
      assert.equal(result.sizeBytes, Buffer.byteLength(result.text));
    }
    assert.ok(doesNotFit > 0);
  });

  it("a command output keeps its last 2,000 characters, with a mark (PH-20)", () => {
    const output = `${"start ".repeat(1_000)}FAILED: 3 tests`;
    const limited = limitCommandOutput(output);
    assert.ok(limited.startsWith("[the start of the output is not included]\n"));
    assert.ok(limited.endsWith("FAILED: 3 tests"));
    assert.equal(limited.length, "[the start of the output is not included]\n".length + 2_000);
    assert.equal(limitCommandOutput("short"), "short");
    const result = selected(selectHandoff(input([user("u1", "run it"), command("c1", output, 1)], 10_000)));
    assert.ok(
      result.text.includes("Command: step c1\nExit code: 1\n[the start of the output is not included]\n"),
    );
    assert.ok(result.text.includes("FAILED: 3 tests"));
  });

  it("holds only the candidates of PH-21, and names an attachment without its bytes (PH-24)", () => {
    const items: ReadonlyArray<TimelineItem> = [
      {
        ...base,
        ref: "u1",
        kind: "user_message",
        text: "look at this",
        sender: "agent of thread-7",
        attachments: [{ name: "screen.png", mimeType: "image/png" }],
      },
      { ...base, ref: "r1", kind: "reasoning", text: "private reasoning" },
      { ...base, ref: "t1", kind: "tool_call", text: "Read src/a.ts" },
      { ...base, ref: "s1", kind: "subagent_work", text: "work of a Subagent" },
      { ...base, ref: "q1", kind: "queued_message", text: "a message that did not run" },
      { ...base, ref: "f1", kind: "file_change", paths: ["src/a.ts", "src/b.ts"] },
      { ...base, ref: "p1", kind: "proposed_plan", text: "1. the plan" },
      { ...base, ref: "e1", kind: "error", text: "The Harness stopped." },
      { ...base, ref: "x1", kind: "stop_result", text: "Stopped by the person." },
    ];
    const result = selected(selectHandoff(input(items, 10_000)));
    assert.deepEqual(result.went, ["u1", "f1", "p1", "e1", "x1"]);
    assert.deepEqual(result.stayed, []);
    for (const absent of ["private reasoning", "Read src/a.ts", "work of a Subagent", "did not run"]) {
      assert.ok(!result.text.includes(absent));
    }
    assert.ok(
      result.text.includes(
        "[Earlier user message; ref=u1; harness=claude-code; model=sonnet; sender=agent of thread-7]",
      ),
    );
    assert.ok(result.text.includes("Attachments, not included: screen.png (image/png, attachment 1)"));
    assert.ok(result.text.includes("Files changed: src/a.ts, src/b.ts"));
    // No item stayed, so the header does not name the Tool.
    assert.ok(!result.text.includes("thread-read"));
  });

  it("the header says that the agent cannot read, when the Session cannot call the Tool (PH-92)", () => {
    const items = [user("u1", "first"), assistant("big", "o".repeat(5_000)), user("u2", "last")];
    const result = selected(selectHandoff(input(items, 2_000, { canReadThread: false })));
    assert.deepEqual(result.stayed, ["big"]);
    assert.ok(result.text.includes("You cannot read the items that are not included."));
    assert.ok(!result.text.includes("thread-read"));
  });

  it("changes a slash at the start of a word in the history (PH-42)", () => {
    assert.equal(isNativeSlashCommand("/compact"), true);
    assert.equal(isNativeSlashCommand("  /review the diff"), true);
    assert.equal(isNativeSlashCommand("/usr/bin/env node"), false);
    assert.equal(isNativeSlashCommand("run /compact"), false);
    assert.equal(
      quoteSlashCommands("/compact now, then /clear\n/usr/bin stays"),
      "/\u2060compact now, then /\u2060clear\n/usr/bin stays",
    );
    const result = selected(selectHandoff(input([user("u1", "/compact")], 10_000)));
    assert.ok(result.text.includes("/\u2060compact"));
    assert.ok(!/(^|\s)\/compact/u.test(result.text));
    assert.equal(withHandoff("H", "the message"), "H\n\nUser message:\nthe message");
  });
});

describe("case 2: a thread of 1,000 items", () => {
  it("measures the time of the selection and the size of the header with 20 references", () => {
    const paragraph =
      "The agent read the module and changed the function that parses the header of a request. ";
    const items = Array.from({ length: 1_000 }, (_, index): TimelineItem => {
      const ref = `01JF7Q${String(index).padStart(6, "0")}ABCDEFGHJKMNPQRS`.slice(0, 26);
      if (index % 5 === 0) return user(ref, paragraph.repeat(2));
      if (index % 5 === 4) return assistant(ref, paragraph.repeat(12));
      return command(ref, paragraph.repeat(40));
    });
    const budgetBytes = 64_000;
    const rounds = 50;
    let result = selected(selectHandoff(input(items, budgetBytes)));
    const start = performance.now();
    for (let round = 0; round < rounds; round++) result = selected(selectHandoff(input(items, budgetBytes)));
    const each = (performance.now() - start) / rounds;
    const headerBytes = Buffer.byteLength(result.text.split("\n\n[Earlier ")[0]!);
    console.log(
      `case 2: ${items.length} items, ${each.toFixed(2)} ms for each selection; went ${result.went.length}, stayed ${result.stayed.length}; text ${result.sizeBytes} bytes of ${budgetBytes}; header ${headerBytes} bytes with 20 references of 26 characters`,
    );
    assert.ok(result.sizeBytes <= budgetBytes);
    assert.equal(result.text.match(/01JF7Q\d{6}ABCDEFGHJKMNPQ(?=[,.])/gu)?.length, 20);
    assert.ok(result.text.includes(`${result.stayed.length - 20} older items are not listed.`));
    assert.ok(each < 50);
  });
});

describe("case 3: a second handoff to the same Session (PH-25)", () => {
  it("does not hold an item that the first handoff held", () => {
    const items = Array.from({ length: 40 }, (_, index) =>
      index % 2 === 0
        ? user(`u${index}`, "request ".repeat(60))
        : assistant(`a${index}`, "reply ".repeat(60)),
    );
    const first = selected(selectHandoff(input(items, 6_000)));
    assert.ok(first.went.length > 0 && first.stayed.length > 0);
    const later = [...items, user("u40", "a later request"), assistant("a41", "a later reply")];
    const second = selected(selectHandoff(input(later, 6_000, { sessionHas: new Set(first.went) })));
    for (const ref of first.went) {
      assert.ok(!second.went.includes(ref));
      assert.ok(!second.stayed.includes(ref));
      assert.ok(!second.text.includes(`ref=${ref};`));
    }
    assert.ok(second.went.includes("u40") && second.went.includes("a41"));
    // An item that stayed the first time is a candidate again.
    assert.ok(second.went.some((ref) => first.stayed.includes(ref)));
  });

  it("gives a header only when the Session has each item", () => {
    const items = [user("u1", "one"), assistant("a1", "two")];
    const result = selected(selectHandoff(input(items, 10_000, { sessionHas: new Set(["u1", "a1"]) })));
    assert.deepEqual(result.went, []);
    assert.deepEqual(result.stayed, []);
  });
});

describe("case 7: a message that fills the context window (PH-31 to PH-33)", () => {
  const budget = (more: Partial<Parameters<typeof handoffBudgetBytes>[0]>) =>
    handoffBudgetBytes({
      settingTokens: 16_000,
      contextWindow: 32_000,
      usedTokens: undefined,
      message: "Continue",
      attachments: [],
      ...more,
    });

  it("t3code: subtracts the native use, the message, the attachments and the reserve", () => {
    assert.ok(budget({}) < 16_000);
    assert.ok(budget({ usedTokens: 8_000 }) < budget({ usedTokens: 0 }));
    assert.equal(budget({ message: "界".repeat(30_000) }), 0);
    assert.equal(budget({ contextWindow: 24_000, usedTokens: 23_000 }), 0);
    const image = [{ name: "image.png", mimeType: "image/png" }];
    assert.ok(budget({ attachments: image }) > 4_000);
    assert.ok(budget({ attachments: image }) < budget({}));
    assert.equal(budget({ attachments: [...image, ...image] }), 0);
    assert.equal(budget({ settingTokens: 2_000 }), 8_000);
    // The reserve is a quarter of the window when the Harness does not report its use, and half at most.
    assert.equal(budget({ settingTokens: 64_000, contextWindow: 8_192 }), 8_192 - 8 - 4_096);
    assert.equal(
      budget({ settingTokens: 64_000, contextWindow: 131_072, usedTokens: undefined }),
      131_072 - 8 - 32_768,
    );
    assert.equal(
      budget({ settingTokens: 64_000, contextWindow: 1_000_000, usedTokens: 0, message: "x".repeat(70_000) }),
      256_000,
    );
    assert.equal(budget({ contextWindow: undefined, usedTokens: 100_000 }), 128_000 - 100_000 - 8 - 16_000);
  });

  it("the send fails as data, and the message is not cut", () => {
    const message = "m".repeat(190_000);
    const budgetBytes = budget({ contextWindow: 200_000, usedTokens: 0, message });
    assert.equal(budgetBytes, 0);
    const result = selectHandoff(input([user("u1", "earlier"), assistant("a1", "reply")], budgetBytes));
    assert.equal(result._tag, "DoesNotFit");
    assert.ok(DOES_NOT_FIT_MESSAGE.includes("Make the message shorter"));
    assert.ok(DOES_NOT_FIT_MESSAGE.includes("larger context window"));
  });
});
