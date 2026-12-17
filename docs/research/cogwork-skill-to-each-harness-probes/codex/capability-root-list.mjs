import { cpSync, mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { startAppServer } from "./app-server.mjs";

const skillName = "cogwork-probe-stack";
const skillFolder = fileURLToPath(new URL(`../skill/${skillName}`, import.meta.url));
const scratch = realpathSync(mkdtempSync(join(tmpdir(), "cw1750-capability-")));
const cwd = join(scratch, "cwd");
const plugin = join(scratch, "cogwork-probe");

[cwd, join(plugin, ".codex-plugin")].forEach((folder) => mkdirSync(folder, { recursive: true }));
writeFileSync(
  join(plugin, ".codex-plugin", "plugin.json"),
  JSON.stringify({ name: "cogwork-probe", version: "0.0.1" }),
);
cpSync(skillFolder, join(plugin, "skills", skillName), { recursive: true });

const attempt = (promise) => promise.catch((error) => ({ error: error.message }));
const startThread = (server, config) =>
  attempt(
    server.request("thread/start", {
      cwd,
      ephemeral: true,
      sandbox: "read-only",
      approvalPolicy: "never",
      config,
      environments: [{ environmentId: "local", cwd }],
      selectedCapabilityRoots: [
        { id: "cogwork-probe@1", location: { type: "environment", environmentId: "local", path: plugin } },
      ],
    }),
  );

const stable = await startAppServer({ cwd, timeoutMs: 60_000 });
const withoutExperimentalApi = await startThread(stable, { "features.executor_capability_discovery": true });
await stable.stop();

const server = await startAppServer({ cwd, experimentalApi: true, timeoutMs: 60_000 });
const started = await startThread(server, { "features.executor_capability_discovery": true });
const { data } = await server.request("skills/list", { cwds: [cwd], forceReload: true });
const plugins = await attempt(server.request("plugin/installed", { cwds: [cwd] }));

console.log(
  JSON.stringify(
    {
      withoutExperimentalApi: withoutExperimentalApi.error ?? "accepted",
      withExperimentalApi: started.error ?? "accepted",
      probeSkillInSkillsList: data[0].skills.filter((skill) => skill.name.includes(skillName)),
      probePluginInPluginInstalled: JSON.stringify(plugins).includes("cogwork-probe"),
    },
    null,
    1,
  ),
);
await server.stop();
