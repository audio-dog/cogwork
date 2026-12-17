import { cpSync, mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  baseOptions,
  freshWorkingFolder,
  matching,
  query,
  scratch,
  skillName,
  waitingInput,
} from "./claude/probe-lib.mjs";
import { startAppServer } from "./codex/app-server.mjs";

const skillSource = fileURLToPath(new URL(`./skill/${skillName}`, import.meta.url));
const root = join(mkdtempSync(join(scratch, "one-folder-")), "cogwork");
const skillsFolder = join(root, ".agents", "skills");

mkdirSync(join(root, ".claude-plugin"), { recursive: true });
writeFileSync(
  join(root, ".claude-plugin", "plugin.json"),
  JSON.stringify({ name: "cogwork", skills: "./.agents/skills" }),
);
cpSync(skillSource, join(skillsFolder, skillName), { recursive: true });

const listOnClaude = async () => {
  const input = waitingInput();
  const session = query({
    prompt: input.messages,
    options: {
      ...baseOptions({ cwd: freshWorkingFolder("one-folder-claude") }),
      plugins: [{ type: "local", path: root }],
    },
  });
  const init = await session.initializationResult();
  const reloaded = await session.reloadSkills();
  input.end();
  await Array.fromAsync(session);
  return {
    commands: init.commands
      .filter(({ name, aliases = [] }) => matching([name, ...aliases]).length > 0)
      .map(({ name, aliases }) => ({ name, aliases })),
    reloadSkills: matching(reloaded.skills.map(({ name }) => name)),
  };
};

const listOnCodex = async () => {
  const cwd = realpathSync(mkdtempSync(join(tmpdir(), "cw1750-one-folder-codex-")));
  const server = await startAppServer({ cwd, timeoutMs: 60_000 });
  await server.request("skills/extraRoots/set", { extraRoots: [skillsFolder] });
  const { data } = await server.request("skills/list", { cwds: [cwd] });
  await server.stop();
  return data
    .flatMap(({ skills }) => skills)
    .filter(({ name }) => matching([name]).length > 0)
    .map(({ name, scope, path }) => ({ name, scope, path }));
};

console.log(JSON.stringify({ root, claude: await listOnClaude(), codex: await listOnCodex() }, null, 2));
