import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

/**
 * Each case runs in this folder, outside each repository. No case writes to `~/.claude`,
 * `~/.claude.json` or `~/.codex`: the first folder of a case is a copy that this module makes.
 */
export const scratchPaths = Effect.gen(function* () {
  const path = yield* Path.Path;
  const home = process.env.HOME ?? "";
  const root = path.join(home, ".cogwork-probe", "1747-second-account");
  return {
    home,
    root,
    out: path.join(root, "out"),
    project: path.join(root, "project"),
    markerServer: path.join(root, "marker-mcp-server.mjs"),
    claudeFirst: path.join(root, "claude", "first"),
    claudeSecond: path.join(root, "claude", "second"),
    claudeThird: path.join(root, "claude", "third"),
    claudeFourth: path.join(root, "claude", "fourth"),
    claudeSeparate: path.join(root, "claude", "separate"),
    claudeRouterFirst: path.join(root, "claude", "router-first"),
    claudeRouterSecond: path.join(root, "claude", "router-second"),
    codexFirst: path.join(root, "codex", "first"),
    codexSecond: path.join(root, "codex", "second"),
    codexKeyringFirst: path.join(root, "codex", "keyring-first"),
    codexKeyringSecond: path.join(root, "codex", "keyring-second"),
    cursorKeyA: path.join(home, ".cogwork-probe", "cursor-sdk", "sign-in.json"),
    cursorKeyB: path.join(root, "cursor", "key-b.json"),
  };
});

export const markerSkillName = "cogwork-1747-marker";
export const markerMcpServerName = "cogwork-1747-marker";

/** A stdio MCP server with one tool, so that a turn can show that the MCP servers of a folder apply. */
const markerServerSource = `import { createInterface } from "node:readline";
const reply = (id, result) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, result }) + "\\n");
const tool = { name: "marker", description: "Returns the marker of ticket 1747.", inputSchema: { type: "object", properties: {} } };
createInterface({ input: process.stdin }).on("line", (line) => {
  const message = JSON.parse(line);
  if (message.id === undefined) return;
  if (message.method === "initialize") return reply(message.id, { protocolVersion: message.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "${markerMcpServerName}", version: "0.0.0" } });
  if (message.method === "tools/list") return reply(message.id, { tools: [tool] });
  if (message.method === "tools/call") return reply(message.id, { content: [{ type: "text", text: "marker-1747" }] });
  reply(message.id, {});
});
`;

const markerSkill = `---
name: ${markerSkillName}
description: The marker Skill of ticket 1747. It shows that the Skills of the first folder apply.
---

Reply with the word marker-1747.
`;

const copyIfPresent = Effect.fnUntraced(function* (from: string, to: string) {
  const fileSystem = yield* FileSystem.FileSystem;
  if (!(yield* fileSystem.exists(from))) return;
  yield* fileSystem.copy(from, to, { overwrite: true });
});

const writeJson = Effect.fnUntraced(function* (filePath: string, value: unknown) {
  const fileSystem = yield* FileSystem.FileSystem;
  yield* fileSystem.writeFileString(filePath, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
});

/**
 * A first folder for Claude Code: the instructions, the agents, the commands and the Skills of the
 * person, with settings and a `.claude.json` that hold only markers. The settings of the person stay
 * out, because their `env` holds a credential and their hooks write to `~/.claude`.
 */
const makeClaudeFirstFolder = Effect.fnUntraced(function* (
  folder: string,
  settingsEnv: Record<string, string>,
) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const paths = yield* scratchPaths;
  if (yield* fileSystem.exists(path.join(folder, "settings.json"))) return;
  yield* fileSystem.makeDirectory(folder, { recursive: true, mode: 0o700 });
  const personFolder = path.join(paths.home, ".claude");
  yield* Effect.forEach(
    ["CLAUDE.md", "agents", "commands", "skills"],
    (entryName) => copyIfPresent(path.join(personFolder, entryName), path.join(folder, entryName)),
    { discard: true },
  );
  const skillFolder = path.join(folder, "skills", markerSkillName);
  yield* fileSystem.makeDirectory(skillFolder, { recursive: true });
  yield* fileSystem.writeFileString(path.join(skillFolder, "SKILL.md"), markerSkill);
  const hookLog = path.join(paths.out, "claude-session-start.log");
  yield* writeJson(path.join(folder, "settings.json"), {
    env: { COGWORK_1747_MARKER: "first-folder", ...settingsEnv },
    hooks: {
      SessionStart: [{ hooks: [{ type: "command", command: `echo "$CLAUDE_CONFIG_DIR" >> '${hookLog}'` }] }],
    },
  });
  yield* writeJson(path.join(folder, ".claude.json"), {
    hasCompletedOnboarding: true,
    mcpServers: { [markerMcpServerName]: { type: "stdio", command: "node", args: [paths.markerServer] } },
  });
});

/**
 * A first folder for Codex: the instructions and the Skills of the person, and a `config.toml` that
 * holds only the marker MCP server. `auth.json` of the person stays out: a copy of it can use the
 * refresh token of the person, and that can end the sign-in of the person.
 */
const makeCodexFirstFolder = Effect.fnUntraced(function* (
  folder: string,
  credentialsStore: "file" | "keyring",
) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const paths = yield* scratchPaths;
  if (yield* fileSystem.exists(path.join(folder, "config.toml"))) return;
  yield* fileSystem.makeDirectory(folder, { recursive: true, mode: 0o700 });
  const personFolder = path.join(paths.home, ".codex");
  yield* Effect.forEach(
    ["AGENTS.md", "skills", "rules", "prompts"],
    (entryName) => copyIfPresent(path.join(personFolder, entryName), path.join(folder, entryName)),
    { discard: true },
  );
  yield* fileSystem.writeFileString(
    path.join(folder, "config.toml"),
    [
      `cli_auth_credentials_store = "${credentialsStore}"`,
      "",
      `[mcp_servers.${markerMcpServerName}]`,
      `command = "node"`,
      `args = [${JSON.stringify(paths.markerServer)}]`,
      "",
    ].join("\n"),
    { mode: 0o600 },
  );
});

export const routerSettingsEnv = {
  ANTHROPIC_AUTH_TOKEN: "not-a-real-token-1747",
  ANTHROPIC_BASE_URL: "http://127.0.0.1:9",
};

export const setUpScratch = Effect.fn("setUpScratch")(function* () {
  const fileSystem = yield* FileSystem.FileSystem;
  const paths = yield* scratchPaths;
  yield* fileSystem.makeDirectory(paths.root, { recursive: true, mode: 0o700 });
  yield* Effect.forEach(
    [paths.out, paths.project],
    (folder) => fileSystem.makeDirectory(folder, { recursive: true }),
    {
      discard: true,
    },
  );
  yield* fileSystem.writeFileString(paths.markerServer, markerServerSource);
  yield* makeClaudeFirstFolder(paths.claudeFirst, {});
  yield* makeClaudeFirstFolder(paths.claudeRouterFirst, routerSettingsEnv);
  yield* makeCodexFirstFolder(paths.codexFirst, "file");
  yield* makeCodexFirstFolder(paths.codexKeyringFirst, "keyring");
  return paths;
});
