import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import {
  baseOptions,
  cleanEnv,
  freshWorkingFolder,
  matching,
  query,
  readLog,
  scratch,
  stageFixtures,
  startMcpServer,
  startWriteMeasure,
  waitingInput,
} from "./probe-lib.mjs";

const paths = stageFixtures();
const defaultProjectSkillName = "local-marker-skill";
const personSkillName = process.env.PROBE_PERSON_SKILL ?? "grilling";
const local = (path, extra = {}) => ({ type: "local", path, ...extra });
const mcp = (only, instructions) => ({ only, instructions });

const variants = {
  baseline: {},
  plugin: { options: { plugins: [local(paths.plugin)] } },
  "plugin-sources-empty": { options: { plugins: [local(paths.plugin)], settingSources: [] } },
  "plugin-sources-all": {
    options: { plugins: [local(paths.plugin)], settingSources: ["user", "project", "local"] },
  },
  "plugin-sources-project": { options: { plugins: [local(paths.plugin)], settingSources: ["project"] } },
  "plugin-sources-user": { options: { plugins: [local(paths.plugin)], settingSources: ["user"] } },
  "plugin-initialize": { options: { plugins: [local(paths.plugin)], pluginDelivery: "initialize" } },
  "plugin-with-mcp": { options: { plugins: [local(paths.pluginWithMcp)] } },
  "plugin-skip-mcp": { options: { plugins: [local(paths.pluginSkipMcp, { skipMcpDiscovery: true })] } },
  "plugin-name-clash": {
    options: { plugins: [local(paths.plugin)] },
    projectSkillName: "cogwork-probe-stack",
  },
  "added-folder-name-clash": {
    options: { additionalDirectories: [paths.addedFolder] },
    projectSkillName: "cogwork-probe-stack",
  },
  "plugin-no-manifest": { options: { plugins: [local(paths.pluginNoManifest)] } },
  "plugin-parent-folder": { options: { plugins: [local(dirname(paths.plugin))] } },
  "plugin-is-skills-folder": { options: { plugins: [local(dirname(dirname(paths.skillFile)))] } },
  "plugin-is-one-skill": { options: { plugins: [local(dirname(paths.skillFile))] } },
  "plugin-two": {
    options: { plugins: [local(paths.plugin), local(paths.pluginSkipMcp, { skipMcpDiscovery: true })] },
  },
  "plugin-env-variable": { env: { CLAUDE_CODE_PLUGIN_DIRS: paths.plugin } },
  "plugin-skills-filter": {
    options: { plugins: [local(paths.plugin)], skills: ["cogwork:cogwork-probe-stack"] },
  },
  "plugin-skills-all": { options: { plugins: [local(paths.plugin)], skills: "all" } },
  "added-folder": { options: { additionalDirectories: [paths.addedFolder] } },
  "added-folder-sources-empty": {
    options: { additionalDirectories: [paths.addedFolder], settingSources: [] },
  },
  "added-folder-sources-user": {
    options: { additionalDirectories: [paths.addedFolder], settingSources: ["user"] },
  },
  "added-folder-sources-project": {
    options: { additionalDirectories: [paths.addedFolder], settingSources: ["project"] },
  },
  "config-folder": { env: { CLAUDE_CONFIG_DIR: paths.configFolder } },
  "mcp-tools": { mcp: mcp("tools") },
  "mcp-prompts": { mcp: mcp("prompts") },
  "mcp-resources": { mcp: mcp("resources") },
  "mcp-instructions": {
    mcp: mcp("tools", "Cogwork ships Skills. Call skill-list before work that a Skill can cover."),
  },
};

const commandNames = (commands) => commands.flatMap((command) => [command.name, ...(command.aliases ?? [])]);

const listVariant = async (name) => {
  const { options = {}, env = {}, mcp: served, projectSkillName = defaultProjectSkillName } = variants[name];
  const cwd = freshWorkingFolder(`list-${name}`);
  const projectSkill = join(cwd, ".claude", "skills", projectSkillName);
  mkdirSync(projectSkill, { recursive: true });
  writeFileSync(
    join(projectSkill, "SKILL.md"),
    `---\nname: ${projectSkillName}\ndescription: A marker Skill of the Project folder.\n---\n\nMarker.\n`,
  );
  const log = join(scratch, "runs", `list-${name}.mcp.log`);
  const server = served ? await startMcpServer({ ...served, log }) : undefined;
  const measureWrites = startWriteMeasure(`list-${name}`, cwd);
  const input = waitingInput();
  const session = query({
    prompt: input.messages,
    options: {
      ...baseOptions({ cwd, env: cleanEnv(env), timeoutMs: 90_000 }),
      ...options,
      mcpServers: server ? { "cogwork-probe": server.config } : {},
    },
  });
  const init = await session.initializationResult();
  const reloaded = await session.reloadSkills();
  const servers = await session.mcpServerStatus();
  const names = commandNames(init.commands);
  input.end();
  await Array.fromAsync(session);
  server?.stop();
  return {
    variant: name,
    probeCommands: init.commands
      .filter((command) => matching(commandNames([command])).length > 0)
      .map(({ name: commandName, aliases, description }) => ({ name: commandName, aliases, description })),
    probeInReloadSkills: matching(commandNames(reloaded.skills)),
    personSkill: names.includes(personSkillName),
    projectSkill: names.includes(defaultProjectSkillName),
    commandCount: init.commands.length,
    pluginsApplied: init.plugins_applied,
    accountFields: Object.keys(init.account ?? {}),
    probeServers: servers
      .filter((server) => matching([server.name]).length > 0)
      .map(({ name: serverName, status, scope, tools }) => ({
        serverName,
        status,
        scope,
        tools: tools?.map((tool) => tool.name),
      })),
    personServers: servers.filter((server) => matching([server.name]).length === 0).length,
    mcpRequests: readLog(log),
    written: measureWrites(),
  };
};

const requested = process.argv.slice(2);
const names = requested.length > 0 ? requested : Object.keys(variants);
const rows = await names.reduce(
  async (earlier, name) => [
    ...(await earlier),
    await listVariant(name).catch((error) => ({ variant: name, error: String(error) })),
  ],
  Promise.resolve([]),
);
rows.forEach((row) => process.stdout.write(`${JSON.stringify(row)}\n`));
process.exit(0);
