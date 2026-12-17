import { execFileSync, spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const probesRoot = dirname(here);

export const scratch = process.env.PROBE_SCRATCH;
if (!scratch)
  throw new Error("Set PROBE_SCRATCH to a folder that has node_modules/@anthropic-ai/claude-agent-sdk.");

export const { query } = await import(join(scratch, "node_modules/@anthropic-ai/claude-agent-sdk/sdk.mjs"));

export const claudePath = process.env.PROBE_CLAUDE ?? join(homedir(), ".local/bin/claude");
export const skillName = "cogwork-probe-stack";
export const codeWord = readFileSync(join(probesRoot, "skill", skillName, "SKILL.md"), "utf8").match(
  /[A-Z]+-\d{4}/,
)[0];
export const question = "What is the Cogwork stack code word?";

const passedVariables = ["HOME", "PATH", "USER", "LOGNAME", "LANG", "TMPDIR", "SHELL", "TERM"];
export const cleanEnv = (extra = {}) => ({
  ...Object.fromEntries(
    passedVariables.flatMap((name) => (process.env[name] ? [[name, process.env[name]]] : [])),
  ),
  ...extra,
});

const fixtures = join(scratch, "fixtures");
const skillSource = join(probesRoot, "skill", skillName);
const copySkillInto = (skillsFolder) =>
  cpSync(skillSource, join(skillsFolder, skillName), { recursive: true });

const bundleServer = {
  command: "node",
  args: [join(probesRoot, "mcp-probe-server.mjs"), "--stdio", "--log", join(scratch, "bundle-mcp.log")],
};

export const stageFixtures = () => {
  const paths = {
    skillFile: join(fixtures, "package-skills", skillName, "SKILL.md"),
    plugin: join(fixtures, "plugin", "cogwork"),
    pluginNoManifest: join(fixtures, "plugin-no-manifest", "cogwork-bare"),
    pluginWithMcp: join(fixtures, "plugin-with-mcp", "cogwork-bundle"),
    pluginSkipMcp: join(fixtures, "plugin-skip-mcp", "cogwork-skip"),
    addedFolder: join(fixtures, "added-folder"),
    configFolder: join(fixtures, "config-folder"),
  };
  const bundles = [
    { name: "cogwork-bundle", path: paths.pluginWithMcp },
    { name: "cogwork-skip", path: paths.pluginSkipMcp },
  ];
  if (existsSync(fixtures)) return paths;
  copySkillInto(join(fixtures, "package-skills"));
  cpSync(join(here, "plugin", "cogwork"), paths.plugin, { recursive: true });
  copySkillInto(join(paths.pluginNoManifest, "skills"));
  bundles.forEach(({ name, path }) => {
    cpSync(join(here, "plugin", "cogwork"), path, { recursive: true });
    writeFileSync(
      join(path, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name, version: "0.0.0", description: "Probe bundle with one MCP server." }),
    );
    writeFileSync(join(path, ".mcp.json"), JSON.stringify({ mcpServers: { "bundle-probe": bundleServer } }));
  });
  copySkillInto(join(paths.addedFolder, ".claude", "skills"));
  copySkillInto(join(paths.configFolder, "skills"));
  return paths;
};

export const freshWorkingFolder = (label) => {
  mkdirSync(join(scratch, "runs"), { recursive: true });
  return mkdtempSync(join(scratch, "runs", `${label}-`));
};

export const startMcpServer = ({ only = "tools,prompts,resources", instructions, log }) => {
  const args = [join(probesRoot, "mcp-probe-server.mjs"), "--port", "0", "--only", only, "--log", log];
  const child = spawn("node", instructions ? [...args, "--instructions", instructions] : args, {
    stdio: ["ignore", "pipe", "inherit"],
  });
  const lines = createInterface({ input: child.stdout });
  return new Promise((resolve) =>
    lines.once("line", (url) => resolve({ url, config: { type: "http", url }, stop: () => child.kill() })),
  );
};

const requestLabel = ({ method, params }) => (params?.name ? `${method}:${params.name}` : method);

export const readLog = (log) => {
  if (!existsSync(log)) return [];
  return readFileSync(log, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .flatMap((entry) => (entry.method ? [requestLabel(entry)] : []));
};

export const waitingInput = () => {
  const gate = Promise.withResolvers();
  const messages = {
    [Symbol.asyncIterator]: () => ({
      next: () => gate.promise.then(() => ({ done: true, value: undefined })),
    }),
  };
  return { messages, end: gate.resolve };
};

export const baseOptions = ({ cwd, env = cleanEnv(), timeoutMs = 120_000 }) => {
  const abortController = new AbortController();
  AbortSignal.timeout(timeoutMs).addEventListener("abort", () => abortController.abort());
  return {
    cwd,
    env,
    abortController,
    pathToClaudeCodeExecutable: claudePath,
    model: "haiku",
    stderr: (text) => process.env.PROBE_DEBUG && process.stderr.write(text),
  };
};

const probeNames = /cogwork|probe/i;
export const matching = (names) => names.filter((name) => probeNames.test(name));

const home = homedir();
const globalConfigFile = join(home, ".claude.json");
const readGlobalConfig = () => JSON.parse(readFileSync(globalConfigFile, "utf8"));
const changedKeys = (before, after) =>
  [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
    (key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]),
  );

export const startWriteMeasure = (label, cwd) => {
  const marker = join(scratch, "runs", `${label}.marker`);
  const before = readGlobalConfig();
  writeFileSync(marker, "");
  const encodedCwd = cwd.replaceAll(/[^a-zA-Z0-9]/g, "-");
  return (sessionId = "no-session") => {
    const written = execFileSync("find", [cwd, join(home, ".claude"), globalConfigFile, "-newer", marker], {
      encoding: "utf8",
    })
      .split("\n")
      .filter(Boolean);
    const after = readGlobalConfig();
    const isOfThisRun = (file) => file.includes(sessionId) || file.includes(encodedCwd);
    const outside = written.filter((file) => !file.startsWith(cwd));
    return {
      inWorkingFolder: written.filter((file) => file.startsWith(cwd) && file !== cwd),
      ofThisRun: outside.filter(isOfThisRun),
      other: outside.filter((file) => !isOfThisRun(file) && !file.includes("/.claude/projects/")),
      otherTranscripts: outside.filter((file) => !isOfThisRun(file) && file.includes("/.claude/projects/"))
        .length,
      globalConfigKeysChanged: changedKeys(before, after).map(
        (key) => `${key}: ${changedKeys(before[key] ?? {}, after[key] ?? {}).join(", ")}`,
      ),
    };
  };
};
