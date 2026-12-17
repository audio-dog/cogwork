import { spawn } from "node:child_process";
import { once } from "node:events";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

import { runTurn, startAppServer, text, withoutMcpServersOfThePerson } from "./app-server.mjs";

const skillName = "cogwork-probe-stack";
const skillRoot = fileURLToPath(new URL("../skill", import.meta.url));
const skillFile = join(skillRoot, skillName, "SKILL.md");
const mcpServerFile = fileURLToPath(new URL("../mcp-probe-server.mjs", import.meta.url));
const codeWord = readFileSync(skillFile, "utf8").match(/`([A-Z]+-\d{4})`/)[1];
const question = "What is the Cogwork stack code word?";
const namespaceMarker = "PROBE-NAMESPACE-TEXT-4411";

const catalogInstructions = `Cogwork ships Skills. A Skill is a procedure. Load a Skill with skill-load before the work that it covers. Skills: ${skillName} (gives the Cogwork stack code word).`;

const makePluginFolder = () => {
  const folder = join(realpathSync(mkdtempSync(join(tmpdir(), "cw1750-plugin-"))), "cogwork-probe");
  mkdirSync(join(folder, ".codex-plugin"), { recursive: true });
  writeFileSync(
    join(folder, ".codex-plugin", "plugin.json"),
    JSON.stringify({ name: "cogwork-probe", version: "0.0.1" }),
  );
  cpSync(join(skillRoot, skillName), join(folder, "skills", skillName), { recursive: true });
  return folder;
};

const copySkillRoot = () => {
  const root = join(realpathSync(mkdtempSync(join(tmpdir(), "cw1750-engine-"))), "skills");
  cpSync(skillRoot, root, { recursive: true });
  return root;
};

const mcpConfig = (url) => ({ "mcp_servers.cogwork": { url, default_tools_approval_mode: "approve" } });
const skillItem = { type: "skill", name: skillName, path: skillFile };

const cases = {
  baseline: {},
  "extra-roots": { extraRoots: [skillRoot] },
  "extra-roots-copied-root": { extraRoots: [copySkillRoot()], raw: true },
  "extra-roots-workspace-write": { extraRoots: [skillRoot], sandbox: "workspace-write" },
  "skill-item-outside-roots": { input: [skillItem, text(question)] },
  "skill-item-inside-extra-root": { extraRoots: [skillRoot], input: [skillItem, text(question)] },
  "dollar-name-inside-extra-root": { extraRoots: [skillRoot], input: [text(`$${skillName} ${question}`)] },
  "mcp-tools": { mcp: ["--only", "tools"], threadConfig: mcpConfig },
  "mcp-resources": { mcp: ["--only", "resources"], threadConfig: mcpConfig },
  "mcp-instructions-with-tools": {
    mcp: ["--only", "tools", "--instructions", namespaceMarker],
    threadConfig: mcpConfig,
    input: [
      text(
        "Search your tool list for the MCP server named cogwork. Quote its description or instructions word for word. Do not call a tool of it.",
      ),
    ],
    proof: namespaceMarker,
  },
  "mcp-tools-with-catalog-instructions": {
    mcp: ["--only", "tools", "--instructions", catalogInstructions],
    threadConfig: mcpConfig,
  },
  "extra-roots-with-descriptions": {
    extraRoots: [skillRoot],
    raw: true,
    threadConfig: () => ({ "features.omit_skill_descriptions": false }),
  },
  "capability-root": {
    raw: true,
    threadConfig: () => ({ "features.executor_capability_discovery": true }),
    threadParams: (workingFolder) => ({
      environments: [{ environmentId: "local", cwd: workingFolder }],
      selectedCapabilityRoots: [
        {
          id: "cogwork-probe@1",
          location: { type: "environment", environmentId: "local", path: makePluginFolder() },
        },
      ],
    }),
  },
  "instruction-path": {
    developerInstructions: `Cogwork ships a Skill named ${skillName}. It gives the Cogwork stack code word. Its file is ${skillFile}. Read the file when you need the Skill.`,
  },
};

const caseName = process.argv[2];
const probe = cases[caseName];
if (!probe) throw new Error(`Give one case: ${Object.keys(cases).join(", ")}`);

const cwd = realpathSync(process.env.PROBE_CWD ?? mkdtempSync(join(tmpdir(), "cw1750-turn-")));
const requestedModel = process.env.PROBE_MODEL ?? "gpt-6-luna";
const model = requestedModel === "default" ? undefined : requestedModel;
const raw = probe.raw ?? process.env.PROBE_RAW === "1";
const keepsMcpServersOfThePerson = process.env.PROBE_KEEP_PERSON_MCP === "1";
const isDryRun = process.env.PROBE_DRY_RUN === "1";
const mcpLog = join(mkdtempSync(join(tmpdir(), "cw1750-mcp-")), `${caseName}.log`);

const startMcp = async (flags) => {
  const child = spawn(process.execPath, [mcpServerFile, "--port", "0", "--log", mcpLog, ...flags], {
    stdio: ["ignore", "pipe", "inherit"],
  });
  const [url] = await once(createInterface({ input: child.stdout }), "line");
  return { child, url };
};

const mcp = probe.mcp ? await startMcp(probe.mcp) : undefined;
const server = await startAppServer({ cwd, experimentalApi: raw });

const extraRootsResult = probe.extraRoots
  ? await server.request("skills/extraRoots/set", { extraRoots: probe.extraRoots })
  : undefined;
const guardConfig = keepsMcpServersOfThePerson ? {} : await withoutMcpServersOfThePerson(server);
const { thread } = await server.request("thread/start", {
  cwd,
  model,
  ephemeral: true,
  sandbox: probe.sandbox ?? "read-only",
  approvalPolicy: "never",
  approvalsReviewer: "user",
  developerInstructions: probe.developerInstructions,
  experimentalRawEvents: raw || undefined,
  ...probe.threadParams?.(cwd),
  config: {
    projects: { [cwd]: { trust_level: "trusted" } },
    ...guardConfig,
    ...probe.threadConfig?.(mcp?.url),
  },
});
const turn = isDryRun
  ? { status: "not run", error: null, items: [] }
  : await runTurn(server, { threadId: thread.id, input: probe.input ?? [text(question)], model });
const threadMcpServers = await server.request("mcpServerStatus/list", {
  threadId: thread.id,
  detail: "toolsAndAuthOnly",
});
const mcpStatus = mcp
  ? await server
      .request("mcpServerStatus/list", { threadId: thread.id, serverName: "cogwork" })
      .catch((error) => ({ error: error.message }))
  : undefined;

const modelContext = server.notifications
  .filter(
    (message) => message.method === "rawResponseItem/completed" && message.params.item.role !== "assistant",
  )
  .flatMap((message) => message.params.item.content ?? [])
  .map((content) => content.text ?? "")
  .join("\n");
const catalogLines = modelContext
  .split("\n")
  .filter((line) => line.includes(skillName) && !line.includes(question));

const reply = turn.items
  .filter((item) => item.type === "agentMessage")
  .map((item) => item.text)
  .join("\n");
const mcpRequests = existsSync(mcpLog)
  ? readFileSync(mcpLog, "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line).method)
      .filter(Boolean)
  : [];

console.log(
  JSON.stringify(
    {
      case: caseName,
      userAgent: server.initialized.userAgent,
      cwd,
      model: thread.model ?? model,
      extraRootsResult,
      catalogLinesInModelContext: raw
        ? catalogLines.map((line) => line.replace(codeWord, "<code word>"))
        : "not captured",
      status: turn.status,
      error: turn.error,
      proof: reply.includes(probe.proof ?? codeWord),
      reply,
      commands: turn.items
        .filter((item) => item.type === "commandExecution")
        .map((item) => ({ command: item.command, exitCode: item.exitCode })),
      mcpToolCalls: turn.items
        .filter((item) => item.type === "mcpToolCall")
        .map((item) => ({ server: item.server, tool: item.tool, status: item.status })),
      otherItemTypes: [...new Set(turn.items.map((item) => item.type))],
      serverRequests: server.serverRequests,
      mcpServersOfTheThread: Object.fromEntries(
        threadMcpServers.data.map((status) => [status.name, status.runtimeStatus]),
      ),
      mcpRequestsSeenByProbeServer: mcpRequests,
      mcpStatus:
        mcpStatus?.data?.map((status) => ({
          name: status.name,
          tools: Object.keys(status.tools ?? {}),
          resources: status.resources?.map((resource) => resource.uri),
          capabilities: status.serverCapabilities,
        })) ?? mcpStatus,
      warnings: server.notifications
        .filter((message) => ["warning", "configWarning", "error"].includes(message.method))
        .map((message) => message.params),
    },
    null,
    1,
  ),
);

await server.stop();
mcp?.child.kill();
