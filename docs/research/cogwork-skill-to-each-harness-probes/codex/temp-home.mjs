import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { startAppServer } from "./app-server.mjs";

const skillName = "cogwork-probe-stack";
const skillFolder = fileURLToPath(new URL(`../skill/${skillName}`, import.meta.url));
const scratch = realpathSync(mkdtempSync(join(tmpdir(), "cw1750-home-")));
const codexHome = join(scratch, "codex-home");
const cwd = join(scratch, "cwd");
const marketplace = join(scratch, "marketplace");
const plugin = join(marketplace, "plugins", "cogwork-probe");
const marketplaceFile = join(marketplace, ".agents", "plugins", "marketplace.json");

[codexHome, cwd, join(marketplace, ".agents", "plugins"), join(plugin, ".codex-plugin")].forEach((folder) =>
  mkdirSync(folder, { recursive: true }),
);
writeFileSync(
  marketplaceFile,
  JSON.stringify({
    name: "cogwork-probe-market",
    plugins: [{ name: "cogwork-probe", source: { source: "local", path: "./plugins/cogwork-probe" } }],
  }),
);
writeFileSync(
  join(plugin, ".codex-plugin", "plugin.json"),
  JSON.stringify({ name: "cogwork-probe", version: "0.0.1" }),
);
cpSync(skillFolder, join(plugin, "skills", skillName), { recursive: true });

const filesIn = (folder) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).replace(`${folder}/`, ""))
    .filter((file) => !file.startsWith("skills/.system/"));

const view = ({ data }) => ({
  scopes: Object.fromEntries(
    Object.entries(Object.groupBy(data[0].skills, (skill) => skill.scope)).map(([scope, skills]) => [
      scope,
      skills.length,
    ]),
  ),
  probe: data[0].skills
    .filter((skill) => skill.name.includes(skillName))
    .map(({ name, scope, path, pluginId, enabled }) => ({ name, scope, path, pluginId, enabled })),
  errors: data[0].errors,
});
const attempt = (promise) => promise.catch((error) => ({ error: error.message }));

const server = await startAppServer({
  cwd,
  env: { ...process.env, CODEX_HOME: codexHome },
  timeoutMs: 90_000,
});
const list = () => server.request("skills/list", { cwds: [cwd], forceReload: true }).then(view);

const emptyHome = await list();
const filesAfterFirstList = filesIn(codexHome);

cpSync(skillFolder, join(codexHome, "skills", skillName), { recursive: true });
const skillInCodexHome = await list();

const install = await attempt(
  server.request("plugin/install", { marketplacePath: marketplaceFile, pluginName: "cogwork-probe" }),
);
const afterInstall = await list();
const installed = await attempt(server.request("plugin/installed", { cwds: [cwd] }));
const configBeforeThread = readFileSync(join(codexHome, "config.toml"), "utf8");
const threadStart = await attempt(
  server.request("thread/start", { cwd, ephemeral: true, sandbox: "workspace-write" }),
);

console.log(
  JSON.stringify(
    {
      codexHome: server.initialized.codexHome,
      emptyHome,
      filesAfterFirstList,
      skillInCodexHome,
      install,
      afterInstall,
      installedPlugins:
        installed.error ??
        installed.marketplaces?.flatMap((entry) =>
          entry.plugins.filter((item) => item.installed).map((item) => item.id),
        ),
      filesAtEnd: filesIn(codexHome),
      configTomlAfterInstall: configBeforeThread,
      threadStartWithWorkspaceWrite: threadStart.error ?? "accepted",
      configTomlAfterThreadStart: readFileSync(join(codexHome, "config.toml"), "utf8"),
    },
    null,
    1,
  ),
);
await server.stop();
