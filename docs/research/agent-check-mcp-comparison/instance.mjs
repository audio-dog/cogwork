// Prepares the environment of one isolated Cogwork instance. It is a copy of `prepareInstance` in
// `packages/scenarios/src/cogwork.mjs`, which does not export that function.
import { chmod, mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

// The comparison ran these files from a scratch folder, so the checkout comes from the environment.
export const repository = process.env.COGWORK_REPOSITORY;
if (!repository) throw new Error("Set COGWORK_REPOSITORY to the absolute path of the cogwork checkout.");
export const desktop = path.join(repository, "apps/desktop");

const fakeClis = {
  claude: "packages/claude-code/src/fixtures/fake-claude.mjs",
  codex: "packages/codex-cli/src/fixtures/fake-codex.mjs",
  agent: "packages/cursor-acp/src/fixtures/fake-cursor-agent.mjs",
};

export const electronBinary = () => createRequire(path.join(desktop, "package.json"))("electron");

export const prepareInstance = async () => {
  const root = await mkdtemp("/tmp/cogwork-scenario-");
  const bin = path.join(root, "bin");
  const home = path.join(root, "home");
  await mkdir(bin);
  await mkdir(home);
  await Promise.all(
    Object.entries(fakeClis).map(async ([name, cli]) => {
      const file = path.join(bin, name);
      await writeFile(file, `#!/bin/sh\nexec '${process.execPath}' '${path.join(repository, cli)}' "$@"\n`);
      await chmod(file, 0o755);
    }),
  );
  return {
    root,
    environment: {
      COGWORK_HOME: path.join(root, "data"),
      COGWORK_NODE: process.execPath,
      COGWORK_SKIP_LOGIN_SHELL: "1",
      HOME: home,
      PATH: [bin, "/usr/bin", "/bin", "/usr/sbin", "/sbin"].join(":"),
    },
  };
};
