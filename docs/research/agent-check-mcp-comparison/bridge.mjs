// Holds one MCP server open and lets a shell command call its tools, one call for each agent step.
// Usage: node bridge.mjs <name> <http-port> <env-json-file|-> -- <command> [args...]
// It writes <name>.tools.json (the tools/list result and the server instructions) and appends each
// call to <name>.calls.jsonl.
import { appendFile, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { countTokens } from "gpt-tokenizer";

const separator = process.argv.indexOf("--");
const [name, httpPort, envFile] = process.argv.slice(2, separator);
const [command, ...args] = process.argv.slice(separator + 1);
const out = path.join(import.meta.dirname, "out");
// "-" gives the server the environment of this process. A file gives it only the variables of
// that file, plus the few that the SDK always passes.
const environment = envFile === "-" ? process.env : JSON.parse(await readFile(envFile, "utf8"));

const transport = new StdioClientTransport({
  command,
  args,
  env: environment,
  stderr: "inherit",
});
const client = new Client({ name: "wf1534-bridge", version: "0.0.0" });
await client.connect(transport);

const { tools } = await client.listTools();
const toolsJson = JSON.stringify(tools);
const instructions = client.getInstructions() ?? "";
await writeFile(
  path.join(out, `${name}.tools.json`),
  JSON.stringify(
    {
      server: client.getServerVersion(),
      toolCount: tools.length,
      toolsBytes: Buffer.byteLength(toolsJson),
      toolsTokens: countTokens(toolsJson),
      instructionsBytes: Buffer.byteLength(instructions),
      instructionsTokens: countTokens(instructions),
      instructions,
      tools,
    },
    null,
    2,
  ),
);

let sequence = 0;
const server = createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  const { tool, arguments: toolArguments, note } = JSON.parse(body);
  const started = Date.now();
  sequence += 1;
  let result;
  try {
    result = await client.callTool({ name: tool, arguments: toolArguments ?? {} }, undefined, {
      timeout: 120_000,
    });
  } catch (error) {
    result = { isError: true, content: [{ type: "text", text: `PROTOCOL ERROR: ${error.message}` }] };
  }
  const texts = [];
  let imageBytes = 0;
  let imageIndex = 0;
  for (const part of result.content ?? []) {
    if (part.type === "text") texts.push(part.text);
    else if (part.type === "image") {
      const buffer = Buffer.from(part.data, "base64");
      imageBytes += buffer.length;
      imageIndex += 1;
      const file = path.join(out, `${name}-${sequence}-${imageIndex}.${part.mimeType.split("/")[1]}`);
      await writeFile(file, buffer);
      texts.push(`[image saved: ${file}, ${buffer.length} bytes]`);
    } else texts.push(`[${part.type} part]`);
  }
  const text = texts.join("\n");
  const requestJson = JSON.stringify({ tool, arguments: toolArguments ?? {} });
  await appendFile(
    path.join(out, `${name}.calls.jsonl`),
    `${JSON.stringify({
      sequence,
      tool,
      arguments: toolArguments ?? {},
      note,
      isError: result.isError === true,
      durationMs: Date.now() - started,
      requestTokens: countTokens(requestJson),
      responseBytes: Buffer.byteLength(text),
      responseTokens: countTokens(text),
      imageBytes,
      responseHead: text.slice(0, 300),
    })}\n`,
  );
  response.setHeader("content-type", "text/plain");
  response.end(`${result.isError ? "[isError] " : ""}${text}\n`);
});
server.listen(Number(httpPort), "127.0.0.1");

const stop = async () => {
  server.close();
  await client.close();
  process.exit(0);
};
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
