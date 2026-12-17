// PROTOTYPE for cogwork issue 1744. Cases 16 and 17: an agent reads the remaining part of a
// thread with `thread-read`, and it reads an image attachment through it.
//
//   node thread-read.mjs [16-codex|16-codex-readonly|16-codex-approve|16-cursor-mcp|16-cursor-custom|16-claude-code]
//
// The Tool is scripted (`thread-read-core.mjs`). It reaches the agent as an MCP server on stdio,
// or as a custom tool of the Cursor SDK, which is the path below Full access.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { HERE, newFolder, open, runCases, short, workFolder } from "./lib.mjs";
import {
  FACTS,
  INPUT_SCHEMA,
  TOOL_DESCRIPTION,
  TOOL_NAME,
  fixtureThread,
  threadRead,
} from "./thread-read-core.mjs";

const SERVER = join(HERE, "thread-read-server.mjs");

function reads(harness, path, variant) {
  return async () => {
    const name = `16-${harness}${path === "mcp" ? "" : `-${path}`}${variant === undefined ? "" : `-${variant}`}`;
    const cwd = workFolder(name);
    const folder = newFolder(name);
    const threadFile = join(folder, "thread.json");
    const callsFile = join(folder, "calls.jsonl");
    const thread = fixtureThread();
    writeFileSync(threadFile, JSON.stringify(thread));
    writeFileSync(callsFile, "");
    const calls = [];
    const allCalls = () =>
      path === "custom"
        ? calls
        : readFileSync(callsFile, "utf8")
            .split("\n")
            .filter(Boolean)
            .map((line) => JSON.parse(line));
    const stdio = {
      command: process.execPath,
      args: [SERVER, threadFile, callsFile, ...(variant === "readonly" ? ["readonly"] : [])],
    };
    const options =
      path === "custom"
        ? {
            // Below Full access: the sandbox of the SDK is on, and the Tool is a custom tool.
            sandbox: true,
            customTools: {
              [TOOL_NAME]: {
                description: TOOL_DESCRIPTION,
                inputSchema: INPUT_SCHEMA,
                execute: async (input) => {
                  const result = threadRead(thread, input);
                  calls.push({
                    input,
                    isError: result.isError === true,
                    kinds: result.content.map((part) => part.type),
                  });
                  return result;
                },
              },
            },
          }
        : harness === "codex"
          ? {
              extraArgs: [
                "-c",
                `mcp_servers.cogwork.command=${JSON.stringify(stdio.command)}`,
                "-c",
                `mcp_servers.cogwork.args=${JSON.stringify(stdio.args)}`,
                ...(variant === "approve"
                  ? ["-c", 'mcp_servers.cogwork.default_tools_approval_mode="approve"']
                  : []),
              ],
            }
          : { mcpServers: { cogwork: { type: "stdio", ...stdio } } };
    const session = await open(harness, { label: name, cwd, ...options });
    if (session.openError) return { pass: false, openError: session.openError };
    const steps = {};
    let seen = 0;
    const step = async (id, prompt, check) => {
      const turn = await session.turn(prompt);
      const made = allCalls().slice(seen);
      seen += made.length;
      steps[id] = {
        ...check(turn.text, made),
        text: short(turn.text, 240),
        error: turn.error,
        calls: made.map((call) => ({
          ...call.input,
          ...(call.isError ? { isError: true } : {}),
          result: call.kinds.join("+"),
        })),
      };
    };
    try {
      await step(
        "oneItem",
        `Call the tool ${TOOL_NAME} with the item reference "${FACTS.passphraseRef}". Reply with the passphrase that the item holds, and no other text.`,
        (text, made) => ({
          pass:
            text.includes(FACTS.passphrase) && made.some((call) => call.input.item === FACTS.passphraseRef),
        }),
      );
      await step(
        "longItemInParts",
        `The item with the reference "${FACTS.longRef}" is long, and the tool ${TOOL_NAME} gives a long text in parts. Do not change maxCharsPerItem. Read the parts until you find the line that starts with "FINAL VERDICT". Reply with that line only.`,
        (text, made) => ({
          pass:
            text.includes(FACTS.verdict) &&
            made.filter((call) => call.input.item === FACTS.longRef && (call.input.textOffset ?? 0) > 0)
              .length >= 2,
          parts: made
            .filter((call) => call.input.item === FACTS.longRef)
            .map((call) => call.input.textOffset ?? 0),
        }),
      );
      await step(
        "range",
        `Use the tool ${TOOL_NAME} to read the 3 items after position 12. Reply with the first word of the text of each item, in order, with a space between them.`,
        (text, made) => ({
          pass:
            FACTS.rangeWords.every((word) => text.includes(word)) &&
            made.some((call) => call.input.after === 12),
        }),
      );
      await step(
        "search",
        `Use the search of the tool ${TOOL_NAME} to find the item of this thread that holds the word "${FACTS.searchWord}". Reply with the reference of that item only.`,
        (text, made) => ({
          pass: text.includes(FACTS.searchRef) && made.some((call) => typeof call.input.query === "string"),
        }),
      );
      await step(
        "image",
        `Read attachment 1 of the item "${FACTS.imageRef}" with the tool ${TOOL_NAME}. Describe the image in one sentence: its shape and its two colors.`,
        (text, made) => ({
          pass:
            /circle|disc|disk|dot/iu.test(text) &&
            /red/iu.test(text) &&
            /yellow|gold/iu.test(text) &&
            made.some((call) => call.input.attachment === 1 && call.kinds.includes("image")),
          toolGaveAnImage: made.some((call) => call.kinds.includes("image")),
        }),
      );
    } finally {
      await session.close();
    }
    const case16 = ["oneItem", "longItemInParts", "range", "search"].every((id) => steps[id]?.pass);
    const case17 = steps.image?.pass === true;
    return {
      pass: case16 && case17,
      note: Object.entries(steps)
        .map(([id, value]) => `${id} ${value.pass ? "pass" : "FAIL"}`)
        .join(", "),
      case16,
      case17,
      path,
      serverLogExists: existsSync(callsFile),
      steps,
    };
  };
}

await runCases("thread-read", {
  // Codex asks for an approval of an MCP tool call that has no `readOnlyHint`. The prototype gives
  // no approval, so the plain case shows the block.
  "16-codex": reads("codex", "mcp"),
  "16-codex-readonly": reads("codex", "mcp", "readonly"),
  "16-codex-approve": reads("codex", "mcp", "approve"),
  "16-cursor-mcp": reads("cursor", "mcp"),
  "16-cursor-custom": reads("cursor", "custom"),
  "16-claude-code": reads("claude-code", "mcp"),
});
process.exit(0);
