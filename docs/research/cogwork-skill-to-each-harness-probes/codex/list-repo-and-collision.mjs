import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { startAppServer } from "./app-server.mjs";

const skillRoot = fileURLToPath(new URL("../skill", import.meta.url));
const scratch = realpathSync(mkdtempSync(join(tmpdir(), "cw1750-collision-")));
const cwd = join(scratch, "cwd");
const secondRoot = join(scratch, "second-root");
const collidingName = process.env.PROBE_COLLIDING_NAME ?? "tdd";

const writeSkill = (folder, name) => {
  mkdirSync(folder, { recursive: true });
  writeFileSync(
    join(folder, "SKILL.md"),
    `---\nname: ${name}\ndescription: A probe Skill named ${name}.\n---\n\nProbe.\n`,
  );
};

mkdirSync(join(cwd, ".git"), { recursive: true });
writeSkill(join(cwd, ".agents", "skills", "repo-probe"), "repo-probe");
writeSkill(join(secondRoot, collidingName), collidingName);

const server = await startAppServer({ cwd, timeoutMs: 60_000 });
await server.request("skills/extraRoots/set", { extraRoots: [skillRoot, secondRoot] });
const { data } = await server.request("skills/list", { cwds: [cwd], forceReload: true });
const shown = new Set(["repo-probe", "cogwork-probe-stack", collidingName]);

console.log(
  JSON.stringify(
    {
      scopes: Object.fromEntries(
        Object.entries(Object.groupBy(data[0].skills, (skill) => skill.scope)).map(([scope, skills]) => [
          scope,
          skills.length,
        ]),
      ),
      entries: data[0].skills
        .filter((skill) => shown.has(skill.name))
        .map(({ name, scope, path, enabled }) => ({ name, scope, path, enabled })),
      errors: data[0].errors,
    },
    null,
    1,
  ),
);
await server.stop();
