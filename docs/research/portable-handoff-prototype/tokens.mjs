// PROTOTYPE for cogwork issue 1744. Case 8: the tokens that the first turn of a new Session uses
// with a budget of 16,000 tokens.
//
//   node tokens.mjs [claude-code|codex|cursor]
//
// Each Harness gets two first turns in two new Sessions: the message alone, and the message with
// a handoff that fills the budget. The difference is the cost of the handoff in tokens.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { promptWithHandoff } from "./handoff.mjs";
import { HARNESSES, HERE, open, runCases, short, workFolder } from "./lib.mjs";

const ROOT = join(HERE, "..", "..", "..");

/** A thread of real text: decision records as messages, source files as command outputs. */
function longThread() {
  const records = readdirSync(join(ROOT, "docs", "adr"))
    .filter((name) => name.endsWith(".md"))
    .toSorted()
    .slice(0, 60)
    .map((name) => readFileSync(join(ROOT, "docs", "adr", name), "utf8"));
  const sources = readdirSync(join(ROOT, "packages", "engine", "src"))
    .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
    .toSorted()
    .slice(0, 60)
    .map((name) => ({ name, text: readFileSync(join(ROOT, "packages", "engine", "src", name), "utf8") }));
  const base = { harness: "codex", model: "gpt-6.3-astra" };
  const items = [];
  records.forEach((record, index) => {
    const paragraphs = record.split("\n\n").filter((paragraph) => paragraph.trim() !== "");
    const turn = index + 1;
    const push = (item) => items.push({ ...base, ...item, ref: `thread-8:${turn}:${items.length}` });
    push({
      kind: "user_message",
      text: `Apply this decision to the module ${sources[index % sources.length].name}:\n${paragraphs.slice(0, 2).join("\n\n")}`,
    });
    const source = sources[index % sources.length];
    push({
      kind: "command",
      command: `cat packages/engine/src/${source.name}`,
      exitCode: 0,
      output: source.text,
    });
    push({ kind: "file_change", paths: [`packages/engine/src/${source.name}`] });
    push({ kind: "assistant_message", text: paragraphs.slice(2, 8).join("\n\n") || "Done." });
  });
  return { id: "thread-8", items };
}

const MESSAGE = "Reply with the single word READY.";

/** The tokens of the prompt, with the cached part. The three Harnesses report it in different fields. */
function promptTokens(harness, usage) {
  if (usage === undefined) return undefined;
  if (harness === "claude-code") return usage.inputTokens + usage.cacheCreationTokens + usage.cacheReadTokens;
  if (harness === "codex") return usage.inputTokens;
  return usage.inputTokens;
}

const cases = Object.fromEntries(
  HARNESSES.map((harness) => [
    `8-${harness}`,
    async () => {
      const thread = longThread();
      const handoff = promptWithHandoff({
        thread,
        items: thread.items,
        cause: "harness_change",
        message: MESSAGE,
        settingTokens: 16_000,
        contextWindow: 200_000,
        usedTokens: 0,
      });
      const first = async (label, prompt) => {
        const session = await open(harness, { label: `8-${label}`, cwd: workFolder(`8-${harness}`) });
        if (session.openError) return { error: session.openError };
        const turn = await session.turn(prompt);
        await session.close();
        return {
          text: short(turn.text, 80),
          error: turn.error,
          usage: turn.usage,
          promptTokens: promptTokens(harness, turn.usage),
          model: turn.model,
        };
      };
      const alone = await first("alone", MESSAGE);
      const withHandoff = await first("handoff", handoff.prompt);
      const tokens = withHandoff.promptTokens - alone.promptTokens;
      const bytes = Buffer.byteLength(handoff.prompt) - Buffer.byteLength(MESSAGE);
      return {
        pass: alone.error === undefined && withHandoff.error === undefined && Number.isFinite(tokens),
        note: `handoff ${bytes} bytes (${handoff.handoff.went.length} items went, ${handoff.handoff.stayed.length} stayed); the first turn used ${alone.promptTokens} tokens alone and ${withHandoff.promptTokens} with the handoff: ${tokens} tokens for the handoff, ${(bytes / tokens).toFixed(2)} bytes for each token`,
        handoff: handoff.handoff && {
          ...handoff.handoff,
          went: handoff.handoff.went.length,
          stayed: handoff.handoff.stayed.length,
        },
        handoffBytes: bytes,
        handoffTokens: tokens,
        bytesForEachToken: bytes / tokens,
        alone,
        withHandoff,
      };
    },
  ]),
);

await runCases("tokens", cases);
process.exit(0);
