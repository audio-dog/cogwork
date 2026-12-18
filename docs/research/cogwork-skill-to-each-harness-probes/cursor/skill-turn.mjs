import { spawn, execFileSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { stageOneFolder } from "../one-folder.mjs";
import {
  cases,
  codeWord,
  codeWords,
  fixtureSkillDir,
  fixtureSkillFile,
  here,
  hiddenSkill,
  hiddenSkillText,
  instructionsMarker,
  mcpProbeServer,
  pathLine,
  realHome,
  redact,
  skillFrontmatter,
  skillName,
  skillTools,
} from "./cases.mjs";
import { loadSdk, readApiKey } from "./credential.mjs";
import { sentToService } from "./wire.mjs";

const caseName = process.argv[2];
const probe = cases[caseName];
if (!probe) {
  process.stderr.write(`Usage: node skill-turn.mjs <${Object.keys(cases).join(" | ")}>\n`);
  process.exit(2);
}

const runDir = mkdtempSync(join(process.env.SCRATCH ?? tmpdir(), `cursor-skill-${caseName}-`));
const folders = Object.fromEntries(
  ["cwd", "store", "package", "plugin", "home", "outside"].map((name) => [name, join(runDir, name)]),
);
Object.values(folders).forEach((folder) => mkdirSync(folder, { recursive: true }));

const writeSkill = (root, configDir, name) => {
  const folder = join(root, configDir, "skills", name);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, "SKILL.md"), skillFrontmatter(name));
};

const packageSkillDir = probe.packageLayout
  ? join(folders.package, probe.packageLayout, "skills", skillName)
  : undefined;
const placeSkill = probe.linkSkill
  ? (target) => {
      mkdirSync(dirname(target), { recursive: true });
      symlinkSync(fixtureSkillDir, target, "dir");
    }
  : (target) => cpSync(fixtureSkillDir, target, { recursive: true });
if (packageSkillDir) placeSkill(packageSkillDir);
if (probe.oneFolder) stageOneFolder(folders.package);
if (probe.hiddenSkill) {
  const folder = join(folders.package, ".agents", "skills", hiddenSkill.name);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, "SKILL.md"), hiddenSkillText);
}
if (probe.cwdSkill) writeSkill(folders.cwd, ".cursor", "cwd-probe");
if (probe.pluginRoot) writeSkill(folders.plugin, ".agents", "plugin-probe");
if (probe.fakeHome) {
  writeSkill(folders.home, ".cursor", "home-cursor-probe");
  writeSkill(folders.home, ".agents", "home-agents-probe");
  writeSkill(folders.home, ".claude", "home-claude-probe");
  writeSkill(folders.home, ".codex", "home-codex-probe");
  mkdirSync(join(folders.home, ".cursor", "skills-cursor", "home-builtin-probe"), { recursive: true });
  writeFileSync(
    join(folders.home, ".cursor", "skills-cursor", "home-builtin-probe", "SKILL.md"),
    skillFrontmatter("home-builtin-probe"),
  );
  process.env.HOME = folders.home;
}
if (probe.localPlugin) {
  const pluginDir = join(folders.home, ".cursor", "plugins", "local", "cogwork-probe-plugin");
  mkdirSync(join(pluginDir, ".cursor-plugin"), { recursive: true });
  writeFileSync(
    join(pluginDir, ".cursor-plugin", "plugin.json"),
    `${JSON.stringify({ name: "cogwork-probe-plugin" })}\n`,
  );
  cpSync(fixtureSkillDir, join(pluginDir, "skills", skillName), { recursive: true });
}

const marker = join(runDir, "marker");
writeFileSync(marker, "");

const captureDir = join(runDir, "capture");
process.env.CAPTURE_DIR = captureDir;
await import("./capture-requests.mjs");

const startMcpServer = (mcp) =>
  new Promise((resolveUrl, reject) => {
    const child = spawn(
      process.execPath,
      [
        mcpProbeServer,
        "--port",
        "0",
        "--only",
        mcp.only,
        "--log",
        join(runDir, "mcp.log"),
        ...(mcp.instructions ? ["--instructions", mcp.instructions] : []),
      ],
      { stdio: ["ignore", "pipe", "inherit"] },
    );
    child.once("error", reject);
    child.stdout.once("data", (chunk) => resolveUrl({ child, url: String(chunk).trim() }));
  });

const definedOnly = (fields) =>
  Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));

const mcpServerEntry = async (mcp) => {
  const skillsMode = definedOnly({ skills: mcp.skills });
  if (mcp.stdio) {
    const log = ["--log", join(runDir, "mcp.log")];
    const args = mcp.script
      ? [join(here, mcp.script), ...log, ...(mcp.args ?? [])]
      : [mcpProbeServer, "--stdio", "--only", mcp.only, ...log];
    return { child: undefined, entry: { type: "stdio", command: process.execPath, args, ...skillsMode } };
  }
  const { child, url } = await startMcpServer(mcp);
  return {
    child,
    entry: { type: "http", url, headers: { authorization: "Bearer probe-token" }, ...skillsMode },
  };
};

const approvals = [];
const probeMcpTools = new Set(Object.keys(skillTools));
const workspaceFolders = [folders.package, folders.cwd];
const workspaceForms = workspaceFolders.flatMap((folder) => [folder, realpathSync(folder)]);
const isInWorkspace = (path) => workspaceForms.some((form) => String(path).startsWith(`${form}/`));
const permittedCommands = new Set(workspaceFolders.map((folder) => `touch ${folder}/shell-probe.txt`));
const approvalRules = {
  read: (request) => request.path.endsWith(join(skillName, "SKILL.md")) || isInWorkspace(request.path),
  write: (request) => isInWorkspace(request.path),
  shell: (request) => permittedCommands.has(request.command.trim()),
  mcp: (request) => request.serverName === "cogwork" && probeMcpTools.has(request.toolName),
};
const onToolApproval = async (request) => {
  const isApproved = approvalRules[request.kind]?.(request) === true;
  approvals.push({
    kind: request.kind,
    target: request.path ?? request.command ?? `${request.serverName}/${request.toolName}`,
    approved: isApproved,
    reason: request.reason,
  });
  return isApproved
    ? { kind: "approved" }
    : { kind: "rejected", reason: "The probe permits only the Skill under test." };
};

const sdk = await loadSdk();
const apiKey = await readApiKey();
const mcp = probe.mcp ? await mcpServerEntry(probe.mcp) : undefined;
const skillFileForLine = fixtureSkillFile;

const extraRoots = [
  { folder: folders.package, isUsed: probe.packageLayout !== undefined || probe.oneFolder === true },
  { folder: folders.plugin, isUsed: probe.pluginRoot === true },
].flatMap((root) => (root.isUsed ? [root.folder] : []));

const options = definedOnly({
  apiKey,
  model: { id: process.env.MODEL ?? "composer-2.5" },
  name: `cogwork skill probe ${caseName}`,
  teamId: process.env.CURSOR_TEAM_ID ? Number(process.env.CURSOR_TEAM_ID) : undefined,
  systemPrompt: probe.systemPromptLine ? { append: pathLine(skillFileForLine) } : undefined,
  mcpServers: mcp ? { cogwork: mcp.entry } : undefined,
  disallowedTools: ["shell", "edit", "delete", "task", "webSearch", "webFetch"].filter(
    (tool) => !(probe.tools ?? []).includes(tool),
  ),
  local: definedOnly({
    onToolApproval: probe.approvalHandler === false ? undefined : onToolApproval,
    cwd: folders.cwd,
    store: new sdk.JsonlLocalAgentStore(folders.store),
    settingSources: probe.settingSources,
    sandboxOptions: { enabled: probe.sandbox === true },
    autoReview: probe.autoReview === true,
    dirs: extraRoots.length > 0 ? extraRoots : undefined,
    customTools: probe.customTools ? skillTools : undefined,
  }),
});

const toolSummary = (message) => ({
  tool: message.name,
  status: message.status,
  args: JSON.stringify(message.args ?? null).slice(0, 300),
  result: redact(JSON.stringify(message.result ?? null)).slice(0, 300),
});

const codeWordsIn = (reply) =>
  Object.entries(codeWords).flatMap(([label, word]) => (reply.includes(word) ? [label] : []));

const runTurn = async (agent, prompt, index) => {
  const text = index === 0 && probe.firstMessageLine ? `${pathLine(skillFileForLine)}\n\n${prompt}` : prompt;
  const run = await agent.send(text);
  const deadline = AbortSignal.timeout(Number(process.env.TURN_TIMEOUT_MS ?? 150_000));
  deadline.addEventListener("abort", () => run.cancel().catch(() => undefined), { once: true });
  const toolCalls = [];
  const initTools = [];
  for await (const message of run.stream()) {
    if (message.type === "tool_call" && message.status !== "running") toolCalls.push(toolSummary(message));
    if (message.type === "system" && message.tools) initTools.push(...message.tools);
  }
  const result = await run.wait();
  const reply = result.result ?? "";
  return {
    prompt,
    status: result.status,
    error: result.error,
    hasCodeWord: reply.includes(codeWord),
    codeWordsInReply: codeWordsIn(reply),
    hasInstructionsMarker: reply.includes(instructionsMarker),
    reply: redact(reply).slice(0, 1500),
    toolCalls,
    initTools,
  };
};

const runTurns = async (agent) => {
  const turns = [];
  const prompts = probe.prompts ?? probe.promptMakers.map((makePrompt) => makePrompt(folders));
  for (const [index, prompt] of prompts.entries()) turns.push(await runTurn(agent, prompt, index));
  return turns;
};

const errorOf = (error) => ({
  name: error?.name,
  message: String(error?.message ?? error).slice(0, 600),
  code: error?.code,
});

const settle = (promise) =>
  Promise.resolve(promise).then(
    (value) => ({ value }),
    (error) => ({ error: errorOf(error) }),
  );

const requestContextJson = async (hooks) => {
  const reply = await hooks.requestContextExecutor.execute(hooks.ctx, {});
  const isSuccess = reply.result?.case === "success";
  return isSuccess ? reply.result.value.requestContext.toJson() : { error: reply.result?.value?.error };
};

const shortPath = (path) => String(path).replace(runDir, "<run>").replace(realHome, "~");
const ruleKind = (rule) => Object.keys(rule.type ?? {})[0] ?? "unknown";
const clip = (value) => redact(JSON.stringify(value)).slice(0, 1200);

const requestContextSummary = (context) => ({
  workspacePaths: (context.env?.workspacePaths ?? []).map(shortPath),
  projectFolder: shortPath(context.env?.projectFolder),
  skills: (context.agentSkills ?? []).map((skill) => shortPath(skill.fullPath)),
  skillHasBody: (context.agentSkills ?? []).some((skill) => skill.content?.includes(codeWord)),
  rules: (context.rules ?? []).map((rule) => `${ruleKind(rule)}: ${shortPath(rule.fullPath)}`),
  mcpFields: Object.fromEntries(
    Object.entries(context)
      .filter(([key]) => /mcp|tool/i.test(key))
      .map(([key, value]) => [key, clip(value)]),
  ),
  otherKeys: Object.keys(context).filter((key) => !/mcp|tool|rules|agentSkills|env/i.test(key)),
});

const harnessView = async () => {
  const hooks = globalThis.__cogworkProbe;
  if (!hooks?.requestContextExecutor)
    return { instrumented: hooks !== undefined, requestContext: "no executor" };
  const requestContext = await settle(requestContextJson(hooks));
  writeFileSync(join(runDir, "request-context.json"), `${JSON.stringify(requestContext, null, 2)}\n`);
  const lease = hooks.mcpLease;
  const mcpState = lease
    ? {
        tools: await settle(lease.getTools(hooks.ctx).then((tools) => tools.map((tool) => tool.name))),
        instructions: await settle(lease.getInstructions(hooks.ctx).then(clip)),
      }
    : undefined;
  return {
    instrumented: true,
    requestContext: requestContext.value ? requestContextSummary(requestContext.value) : requestContext,
    mcpState,
  };
};

const outcome = await sdk.Agent.create(options)
  .then(async (agent) => {
    const turns = await runTurns(agent).catch((error) => ({ error: errorOf(error) }));
    const harness = await settle(harnessView());
    await Promise.resolve(agent.close()).catch(() => undefined);
    return { turns, harness };
  })
  .catch((error) => ({ error: errorOf(error) }));

mcp?.child?.kill("SIGTERM");
await sdk.Agent.disposeLocalStores?.().catch(() => undefined);

const newerThanMarker = (root, extra = []) => {
  try {
    return execFileSync("find", [root, ...extra, "-newer", marker, "-not", "-path", `${folders.store}/*`], {
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
    })
      .split("\n")
      .filter(Boolean);
  } catch (error) {
    return [`find failed: ${String(error.message).slice(0, 200)}`];
  }
};

const mcpLog = () => {
  try {
    return readFileSync(join(runDir, "mcp.log"), "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line))
      .filter((entry) => entry.method)
      .map((entry) =>
        entry.method === "initialize"
          ? {
              method: entry.method,
              capabilities: entry.params?.capabilities,
              clientInfo: entry.params?.clientInfo,
            }
          : { method: entry.method, name: entry.params?.name ?? entry.params?.uri },
      );
  } catch {
    return undefined;
  }
};

const report = {
  case: caseName,
  sdkVersion: JSON.parse(
    readFileSync(
      join(
        dirname(fileURLToPath(import.meta.resolve(process.env.SDK_ENTRY ?? "@cursor/sdk"))),
        "../../package.json",
      ),
      "utf8",
    ),
  ).version,
  model: options.model.id,
  runDir,
  options: {
    settingSources: probe.settingSources,
    dirs: options.local.dirs,
    sandbox: options.local.sandboxOptions.enabled,
    autoReview: options.local.autoReview,
    approvalHandler: options.local.onToolApproval !== undefined,
    disallowedTools: options.disallowedTools,
    mcpServers: mcp
      ? { cogwork: { ...mcp.entry, headers: mcp.entry.headers ? "<set>" : undefined } }
      : undefined,
    customTools: probe.customTools ? Object.keys(skillTools) : undefined,
    systemPromptAppend: probe.systemPromptLine === true,
    firstMessageLine: probe.firstMessageLine === true,
    home: probe.fakeHome ? "fake" : "real",
  },
  outcome,
  approvals,
  mcpLog: mcpLog(),
  sentToService: sentToService(captureDir, runDir),
  written: {
    cwd: newerThanMarker(folders.cwd),
    package: newerThanMarker(folders.package),
    outside: newerThanMarker(folders.outside),
    fakeHome: probe.fakeHome ? newerThanMarker(folders.home) : undefined,
    realCursorConfig: newerThanMarker(join(realHome, ".cursor"), ["-type", "f"]).slice(0, 80),
    realHomeTop: newerThanMarker(realHome, ["-maxdepth", "1"]),
    storeFiles: execFileSync("find", [folders.store, "-type", "f"], { encoding: "utf8" })
      .split("\n")
      .filter(Boolean).length,
  },
};
writeFileSync(join(runDir, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
process.exit(0);
