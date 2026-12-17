import { appendFileSync, readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";

const { values: flags } = parseArgs({
  options: { log: { type: "string" }, declare: { type: "boolean", default: false } },
});

const skillName = "cogwork-probe-stack";
const skillFile = new URL(`../skill/${skillName}/SKILL.md`, import.meta.url);
const skillUri = `skill://${skillName}/SKILL.md`;
const indexUri = "skill://index.json";
const extension = "io.modelcontextprotocol/skills";
const description =
  "Gives the Cogwork stack code word. Use when the user asks for the Cogwork stack code word.";

const index = () =>
  JSON.stringify({
    $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
    skills: [{ name: skillName, type: "skill-md", description, url: skillUri }],
  });

const contents = {
  [skillUri]: () => ({ uri: skillUri, mimeType: "text/markdown", text: readFileSync(skillFile, "utf8") }),
  [indexUri]: () => ({ uri: indexUri, mimeType: "application/json", text: index() }),
};

const handlers = {
  initialize: (params) => ({
    protocolVersion: params?.protocolVersion ?? "2025-06-18",
    capabilities: flags.declare ? { resources: {}, extensions: { [extension]: {} } } : { resources: {} },
    serverInfo: { name: "cogwork-skills-extension-probe", version: "0.0.0" },
  }),
  ping: () => ({}),
  "resources/list": () => ({
    resources: [
      { uri: indexUri, name: "index.json", mimeType: "application/json" },
      { uri: skillUri, name: skillName, description, mimeType: "text/markdown" },
    ],
  }),
  "resources/templates/list": () => ({ resourceTemplates: [] }),
  "resources/read": ({ uri }) => ({ contents: [contents[uri]?.() ?? { uri, text: "" }] }),
};

const answer = (message) => {
  appendFileSync(flags.log, `${JSON.stringify({ method: message.method, params: message.params })}\n`);
  const isNotification = message.id === undefined;
  if (isNotification) return undefined;
  const handler = handlers[message.method];
  return handler
    ? { jsonrpc: "2.0", id: message.id, result: handler(message.params) }
    : {
        jsonrpc: "2.0",
        id: message.id,
        error: { code: -32601, message: `Method not found: ${message.method}` },
      };
};

createInterface({ input: process.stdin }).on("line", (line) => {
  const reply = line.trim() ? answer(JSON.parse(line)) : undefined;
  if (reply !== undefined) process.stdout.write(`${JSON.stringify(reply)}\n`);
});
