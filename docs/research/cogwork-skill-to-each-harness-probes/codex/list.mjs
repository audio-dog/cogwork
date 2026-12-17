import { mkdtempSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { startAppServer } from "./app-server.mjs";

const skillRoot = fileURLToPath(new URL("../skill", import.meta.url));
const cwd = realpathSync(process.env.PROBE_CWD ?? mkdtempSync(join(tmpdir(), "cw1750-list-")));

const summary = ({ data }) =>
  data.map((entry) => ({
    cwd: entry.cwd,
    count: entry.skills.length,
    byScope: Object.groupBy(entry.skills, (skill) => skill.scope),
    errors: entry.errors,
  }));

const counts = (response) =>
  summary(response).map(({ count, byScope, errors }) => ({
    count,
    scopes: Object.fromEntries(Object.entries(byScope).map(([scope, skills]) => [scope, skills.length])),
    errors,
  }));

const probeSkill = ({ data }) =>
  data.flatMap((entry) => entry.skills).filter((skill) => skill.name.includes("cogwork-probe"));

const server = await startAppServer({ cwd, timeoutMs: 60_000 });
const before = await server.request("skills/list", { cwds: [cwd], forceReload: true });
const withPerCwdParameter = await server.request("skills/list", {
  cwds: [cwd],
  forceReload: true,
  perCwdExtraUserRoots: [{ cwd, extraUserRoots: [skillRoot] }],
});
const setResult = await server.request("skills/extraRoots/set", { extraRoots: [skillRoot] });
const after = await server.request("skills/list", { cwds: [cwd] });
const otherCwd = realpathSync(mkdtempSync(join(tmpdir(), "cw1750-list-other-")));
const afterOtherCwd = await server.request("skills/list", { cwds: [otherCwd] });
await server.request("skills/extraRoots/set", { extraRoots: [] });
const afterClear = await server.request("skills/list", { cwds: [cwd] });

console.log(
  JSON.stringify(
    {
      codexHome: server.initialized.codexHome,
      userAgent: server.initialized.userAgent,
      cwd,
      skillRoot,
      before: counts(before),
      probeSkillBefore: probeSkill(before),
      probeSkillWithPerCwdExtraUserRoots: probeSkill(withPerCwdParameter),
      setResult,
      skillsChangedNotifications: server.notifications.filter(
        (message) => message.method === "skills/changed",
      ).length,
      after: counts(after),
      probeSkillAfter: probeSkill(after),
      probeSkillInOtherCwd: probeSkill(afterOtherCwd).map((skill) => skill.path),
      afterClear: counts(afterClear),
      probeSkillAfterClear: probeSkill(afterClear),
      namesBefore: before.data[0].skills.map((skill) => `${skill.scope}:${skill.name}`),
    },
    null,
    1,
  ),
);
await server.stop();
