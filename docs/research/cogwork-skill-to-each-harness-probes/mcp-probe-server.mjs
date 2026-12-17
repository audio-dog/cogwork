import { appendFileSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";

const { values: flags } = parseArgs({
  options: {
    stdio: { type: "boolean", default: false },
    port: { type: "string", default: "0" },
    log: { type: "string", default: "/tmp/cogwork-mcp-probe.log" },
    instructions: { type: "string" },
    only: { type: "string", default: "tools,prompts,resources" },
  },
});

const skillName = "cogwork-probe-stack";
const skillFile = new URL(`./skill/${skillName}/SKILL.md`, import.meta.url);
const skillUri = `cogwork-skill://${skillName}/SKILL.md`;
const skillDescription =
  "Gives the Cogwork stack code word and the procedure to place a pull request in a stack. Use when the user asks for the Cogwork stack code word.";
const served = new Set(flags.only.split(","));

const skillText = () => readFileSync(skillFile, "utf8");
const textContent = (text) => ({ type: "text", text });
const record = (entry) =>
  appendFileSync(flags.log, `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`);

const tools = [
  {
    name: "skill-list",
    description:
      "Lists the Skills that Cogwork ships. A Skill is a procedure. Call this tool before work that a Skill can cover.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: "skill-load",
    description: "Gives the full text of one Skill that Cogwork ships. Give the name from skill-list.",
    inputSchema: {
      type: "object",
      properties: { name: { type: "string" } },
      required: ["name"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
];

const toolResults = {
  "skill-list": () => ({
    content: [textContent(JSON.stringify([{ name: skillName, description: skillDescription }]))],
  }),
  "skill-load": ({ name }) =>
    name === skillName
      ? { content: [textContent(skillText())] }
      : { isError: true, content: [textContent(`No Skill has the name ${name}.`)] },
};

const capabilityHandlers = {
  tools: {
    "tools/list": () => ({ tools }),
    "tools/call": ({ name, arguments: input }) =>
      toolResults[name]?.(input ?? {}) ?? {
        isError: true,
        content: [textContent(`No tool has the name ${name}.`)],
      },
  },
  prompts: {
    "prompts/list": () => ({ prompts: [{ name: skillName, description: skillDescription, arguments: [] }] }),
    "prompts/get": () => ({
      description: skillDescription,
      messages: [{ role: "user", content: textContent(skillText()) }],
    }),
  },
  resources: {
    "resources/list": () => ({
      resources: [
        { uri: skillUri, name: skillName, description: skillDescription, mimeType: "text/markdown" },
      ],
    }),
    "resources/templates/list": () => ({ resourceTemplates: [] }),
    "resources/read": () => ({ contents: [{ uri: skillUri, mimeType: "text/markdown", text: skillText() }] }),
  },
};

const servedCapabilities = Object.keys(capabilityHandlers).filter((capability) => served.has(capability));

const handlers = {
  initialize: (params) => ({
    protocolVersion: params?.protocolVersion ?? "2025-06-18",
    capabilities: Object.fromEntries(servedCapabilities.map((capability) => [capability, {}])),
    serverInfo: { name: "cogwork-probe", version: "0.0.0" },
    instructions: flags.instructions,
  }),
  ping: () => ({}),
  ...Object.assign({}, ...servedCapabilities.map((capability) => capabilityHandlers[capability])),
};

const answer = (message) => {
  record({ method: message.method, params: message.params });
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

const answerBody = (body) => {
  const parsed = JSON.parse(body);
  const isBatch = Array.isArray(parsed);
  const answers = (isBatch ? parsed : [parsed]).map(answer).filter((reply) => reply !== undefined);
  return isBatch ? answers : answers[0];
};

const readBody = async (request) => {
  const chunks = await Array.fromAsync(request);
  return Buffer.concat(chunks).toString("utf8");
};

const postReply = async (request, response) => {
  record({ transport: "http", authorization: request.headers.authorization ?? null });
  const reply = answerBody(await readBody(request));
  const hasNoReply = reply === undefined || (Array.isArray(reply) && reply.length === 0);
  if (hasNoReply) return response.writeHead(202).end();
  return response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(reply));
};

const httpReplies = {
  POST: postReply,
  DELETE: (_request, response) => response.writeHead(200).end(),
};

const serveHttp = () => {
  const server = createServer((request, response) =>
    (httpReplies[request.method] ?? ((_request, reply) => reply.writeHead(405).end()))(request, response),
  );
  server.listen(Number(flags.port), "127.0.0.1", () =>
    process.stdout.write(`http://127.0.0.1:${server.address().port}/mcp\n`),
  );
};

const serveStdio = () =>
  createInterface({ input: process.stdin }).on("line", (line) => {
    const reply = line.trim() ? answerBody(line) : undefined;
    if (reply !== undefined) process.stdout.write(`${JSON.stringify(reply)}\n`);
  });

(flags.stdio ? serveStdio : serveHttp)();
