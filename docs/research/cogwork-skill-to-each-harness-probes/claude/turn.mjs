import { join } from "node:path";

import {
  baseOptions,
  cleanEnv,
  codeWord,
  freshWorkingFolder,
  matching,
  query,
  question,
  readLog,
  scratch,
  skillName,
  stageFixtures,
  startMcpServer,
  startWriteMeasure,
} from "./probe-lib.mjs";

const paths = stageFixtures();
const skillDescription =
  "Gives the Cogwork stack code word and the procedure to place a pull request in a stack.";
const pathLine = `Cogwork ships Skills. A Skill is a procedure in a file. Skill ${skillName}: ${skillDescription} To use this Skill, first read the file ${paths.skillFile}.`;
const local = (path) => ({ type: "local", path });
const appended = (text) => ({ type: "preset", preset: "claude_code", append: text });

const variants = {
  plugin: { options: { plugins: [local(paths.plugin)] } },
  "plugin-slash": {
    options: { plugins: [local(paths.plugin)] },
    prompt: `/cogwork:${skillName} ${question}`,
  },
  "plugin-alias-slash": { options: { plugins: [local(paths.plugin)] }, prompt: `/${skillName} ${question}` },
  "plugin-sources-empty": { options: { plugins: [local(paths.plugin)], settingSources: [] } },
  "plugin-skills-filter": { options: { plugins: [local(paths.plugin)], skills: [`cogwork:${skillName}`] } },
  "added-folder": { options: { additionalDirectories: [paths.addedFolder] } },
  "config-folder": { env: { CLAUDE_CONFIG_DIR: paths.configFolder } },
  "mcp-tools": { mcp: { only: "tools" } },
  "mcp-prompts": { mcp: { only: "prompts" } },
  "mcp-prompt-slash": { mcp: { only: "prompts" }, prompt: `/cogwork-probe:${skillName} (MCP) ${question}` },
  "mcp-resources": { mcp: { only: "resources" } },
  "mcp-instructions-path": { mcp: { only: "prompts", instructions: pathLine } },
  "system-prompt-path": { options: { systemPrompt: appended(pathLine) } },
};

const probeTools =
  /^(Skill|Read|ListMcpResourcesTool|ReadMcpResourceTool|ToolSearch|mcp__cogwork-probe__.*)$/;

const collect = async (session) => {
  const messages = [];
  try {
    for await (const message of session) messages.push(message);
  } catch (error) {
    messages.push({ type: "probe-error", error: String(error) });
  }
  return messages;
};

const toolUses = (message) =>
  message.type === "assistant"
    ? message.message.content
        .filter((block) => block.type === "tool_use")
        .map((block) => `${block.name} ${JSON.stringify(block.input).slice(0, 160)}`)
    : [];

const initSummary = (init) =>
  init && {
    skills: matching(init.skills ?? []),
    skillCount: init.skills?.length,
    slashCommands: matching(init.slash_commands ?? []),
    plugins: init.plugins?.map((plugin) => plugin.name),
    pluginErrors: init.plugin_errors,
    probeTools: matching(init.tools ?? []),
    probeServers: (init.mcp_servers ?? []).filter((server) => matching([server.name]).length > 0),
  };

const runVariant = async (name) => {
  const { options = {}, env = {}, mcp, prompt = question } = variants[name];
  const cwd = freshWorkingFolder(`turn-${name}`);
  const log = join(scratch, "runs", `turn-${name}.mcp.log`);
  const server = mcp ? await startMcpServer({ ...mcp, log }) : undefined;
  const measureWrites = startWriteMeasure(`turn-${name}`, cwd);
  const asked = [];
  const session = query({
    prompt,
    options: {
      ...baseOptions({ cwd, env: cleanEnv(env), timeoutMs: 150_000 }),
      maxTurns: 6,
      canUseTool: async (toolName, input) => {
        const isProbeTool = probeTools.test(toolName);
        asked.push(
          `${isProbeTool ? "allowed" : "denied"} ${toolName} ${JSON.stringify(input).slice(0, 160)}`,
        );
        return isProbeTool
          ? { behavior: "allow", updatedInput: input }
          : { behavior: "deny", message: "This probe does not allow this tool." };
      },
      ...options,
      mcpServers: server ? { "cogwork-probe": server.config } : {},
    },
  });
  const messages = await collect(session);
  server?.stop();
  const init = messages.find((message) => message.type === "system" && message.subtype === "init");
  const result = messages.find((message) => message.type === "result");
  return {
    variant: name,
    prompt,
    hasCodeWord: (result?.result ?? "").includes(codeWord),
    reply: (result?.result ?? "").slice(0, 300),
    resultSubtype: result?.subtype,
    modelTurns: result?.num_turns,
    costUsd: result?.total_cost_usd,
    init: initSummary(init),
    toolUses: messages.flatMap(toolUses),
    permissionRequests: asked,
    mcpRequests: readLog(log),
    error: messages.find((message) => message.type === "probe-error")?.error,
    sessionId: init?.session_id,
    written: measureWrites(init?.session_id),
  };
};

const requested = process.argv.slice(2);
if (requested.length === 0) throw new Error(`Give one or more variants: ${Object.keys(variants).join(", ")}`);
const rows = await requested.reduce(
  async (earlier, name) => [...(await earlier), await runVariant(name)],
  Promise.resolve([]),
);
rows.forEach((row) => process.stdout.write(`${JSON.stringify(row, null, 1)}\n`));
process.exit(0);
