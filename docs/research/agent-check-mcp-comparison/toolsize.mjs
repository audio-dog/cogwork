// Prints the size of the tool list of one MCP server: node toolsize.mjs <label> -- <command> [args...]
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { countTokens } from "gpt-tokenizer";

const separator = process.argv.indexOf("--");
const label = process.argv[2];
const [command, ...args] = process.argv.slice(separator + 1);
const client = new Client({ name: "wf1534-toolsize", version: "0.0.0" });
await client.connect(new StdioClientTransport({ command, args, env: process.env, stderr: "ignore" }));
const { tools } = await client.listTools();
const json = JSON.stringify(tools);
const requiresPageId = tools.filter((tool) => tool.inputSchema.required?.includes("pageId")).length;
console.log(
  JSON.stringify({
    label,
    tools: tools.length,
    bytes: Buffer.byteLength(json),
    tokens: countTokens(json),
    toolsThatRequirePageId: requiresPageId,
    names: tools.map((tool) => tool.name).join(" "),
  }),
);
await client.close();
