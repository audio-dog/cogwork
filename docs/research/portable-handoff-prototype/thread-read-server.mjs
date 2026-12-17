// PROTOTYPE for cogwork issue 1744. A scripted MCP server on stdio with one tool, `thread-read`.
//   node thread-read-server.mjs <thread.json> <calls.jsonl> [readonly]
// With `readonly`, the tool has the annotation `readOnlyHint: true`.
// It appends each call that it gets to <calls.jsonl>: the case script reads the calls from there.
import { appendFileSync, readFileSync } from "node:fs";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import { TOOL_DESCRIPTION, TOOL_NAME, threadRead } from "./thread-read-core.mjs";

const [threadFile, callsFile, hint] = process.argv.slice(2);
const thread = JSON.parse(readFileSync(threadFile, "utf8"));

const server = new McpServer({ name: "cogwork", version: "0.0.0" });
server.registerTool(
  TOOL_NAME,
  {
    description: TOOL_DESCRIPTION,
    ...(hint === "readonly" ? { annotations: { readOnlyHint: true } } : {}),
    inputSchema: {
      thread: z.string().optional().describe("The thread. The default is the thread of the caller."),
      item: z.string().optional().describe("The reference of one item."),
      textOffset: z
        .number()
        .int()
        .min(0)
        .optional()
        .describe("With `item`: where the part of a long text starts."),
      attachment: z
        .number()
        .int()
        .min(1)
        .optional()
        .describe("With `item`: the number of an attachment of the item, from 1."),
      after: z
        .number()
        .int()
        .optional()
        .describe("Give the items after this position, from old to new. -1 starts at the first item."),
      before: z.number().int().optional().describe("Give the items before this position, from new to old."),
      limit: z.number().int().min(1).max(100).optional().describe("The number of items. The default is 20."),
      view: z
        .enum(["messages", "activity"])
        .optional()
        .describe("`messages`: only the messages. `activity`: each item. The default is `activity`."),
      maxCharsPerItem: z
        .number()
        .int()
        .min(1)
        .max(20_000)
        .optional()
        .describe("The characters of text for each item. The default is 4000."),
      query: z.string().optional().describe("Search the text of the thread for these words."),
    },
  },
  async (input) => {
    const result = threadRead(thread, input);
    appendFileSync(
      callsFile,
      `${JSON.stringify({ input, isError: result.isError === true, kinds: result.content.map((part) => part.type) })}\n`,
    );
    return result;
  },
);
await server.connect(new StdioServerTransport());
