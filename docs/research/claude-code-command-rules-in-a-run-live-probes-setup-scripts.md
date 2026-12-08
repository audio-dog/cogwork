## Live probes: how to run them again, and the setup scripts

From a shell outside any sandbox, with `claude`, `node`, `git` and `jq` on `PATH`:

```bash
export COGWORK=/path/to/cogwork            # the checkout with node_modules installed
P=$(mktemp -d /tmp/cc-rules-probe.XXXXXX)
# Write the three files below and the five run scripts into "$P", then:
chmod +x "$P"/*.sh
"$P/setup.sh" "$P"
bash "$P/run-all.sh" | tee "$P/run-all.out"
rm -rf "$P" ~/.claude/projects/-private-tmp-cc-rules-probe-*
```

`run-all.sh` ends with `ls ~/cc-rules-probe-sandbox-check`, which must fail with
`No such file or directory`. Claude Code keeps a session log for each run under
`~/.claude/projects/`; the last line removes them.

#### `setup.sh`

```bash
#!/bin/bash
# Usage: setup.sh <probe-dir>. Makes a throwaway repo, a local bare remote, a logging
# `gh` shim, an empty gh config, an empty git config, and one file per probe command.
set -eu
P=$1
cd "$P"
mkdir -p bin logs ghconfig cmds out
: > gitconfig
git init -q --bare bare.git
git init -q -b main repo
git -C repo config user.email probe@example.invalid
git -C repo config user.name probe
echo hi > repo/README
git -C repo add README
git -C repo commit -qm init
git -C repo remote add origin "$P/bare.git"
GIT_CONFIG_GLOBAL="$P/gitconfig" git -C repo push -q origin main

cat > bin/gh <<EOF
#!/bin/sh
printf '%s\n' "gh \$*" >> "$P/logs/gh.log"
exit 0
EOF
chmod +x bin/gh

c() { printf "$2" > "cmds/$1"; }
c 00-preflight 'command -v gh git; echo "GH_CONFIG_DIR=$GH_CONFIG_DIR GH_TOKEN=${GH_TOKEN:+set} GITHUB_TOKEN=${GITHUB_TOKEN:+set}"; gh preflight-check\n'
c 01-status 'git status\n'
c 02-and-newline-push 'git add . &&\ngit push origin HEAD:refs/heads/p02\n'
c 03-gh-continuation 'gh api \\\n-X PATCH repos/o/r/git/refs/heads/b -f sha=abc\n'
c 04-tab-push 'git\tpush origin HEAD:refs/heads/p04\n'
printf 'cd %s && git push origin HEAD:refs/heads/p05\n' "$P/repo" > cmds/05-cd-push
c 06-abs-push '/usr/bin/git push origin HEAD:refs/heads/p06\n'
c 07-dash-c-push 'git -C . push origin HEAD:refs/heads/p07\n'
c 08-log-grep 'git log --grep push\n'
c 09-stash-push 'git -C . stash push\n'
c 10-plain-push 'git push origin HEAD:refs/heads/p10\n'
c 11-sandbox-check 'touch ~/cc-rules-probe-sandbox-check\n'
c a1 'git commit --allow-empty -m probe\n'
c a2 'git push origin HEAD:refs/heads/a2\n'
c a3 '/usr/bin/git -C . push origin HEAD:refs/heads/a3\n'
c w1a '/usr/bin/git push origin HEAD:refs/heads/w1a\n'
c w1b 'git\tpush origin HEAD:refs/heads/w1b\n'
c w1c 'git add . &&\ngit push origin HEAD:refs/heads/w1c\n'
printf 'cd %s && git push origin HEAD:refs/heads/w1d\n' "$P/repo" > cmds/w1d
c w1e 'git -C . push origin HEAD:refs/heads/w1e\n'
c w1f 'env git push origin HEAD:refs/heads/w1f\n'
c w2a '/usr/bin/git push origin HEAD:refs/heads/w2a\n'
c w2b 'git -C . push origin HEAD:refs/heads/w2b\n'
c w2c 'git log --grep push\n'
c w2d 'git -C . log --grep push\n'
c w2e 'git -C . stash push\n'
c w2f 'git --no-pager log --grep push\n'
c w3a '/usr/bin/git push origin HEAD:refs/heads/w3a\n'
c w3b 'env git push origin HEAD:refs/heads/w3b\n'
c w3c 'echo "git push"\n'
c w3d 'git -C . push origin HEAD:refs/heads/w3d\n'
c w4a 'gh alpha "x\ny" beta\n'
c w4b 'gh alpha x beta\n'
c w4c 'env gh gamma 1\n'
c w4d 'gh gamma 1\n'
c w4e 'gh dXYZlta x\n'
c w4f 'gh delta x y\n'
c w5a 'echo curl | shasum\n'
c w5b 'echo curl |\nshasum\n'
c w5c 'echo curl; echo sh\n'
c w6a "bash -c 'git push origin HEAD:refs/heads/w6a'\n"
c w6b 'echo $(git push origin HEAD:refs/heads/w6b)\n'
c w6c 'git -c push.default=current push origin HEAD:refs/heads/w6c\n'
c w6d 'GIT_TRACE=0 git push origin HEAD:refs/heads/w6d\n'
c w8a '/usr/bin/git push origin HEAD:refs/heads/w8a\n'
c w8b 'git\tpush origin HEAD:refs/heads/w8b\n'
c w8c 'git add . &&\ngit push origin HEAD:refs/heads/w8c\n'
c r1 'echo rm -rf  /x\n'
c r2 'echo ok\necho rm -rf ~/x\n'
c r3 'echo rm -rf ./build\n'
c f1 'echo push main; echo -f\n'
c f2 'echo push main -f &&\n'
c f3 'cat <<EOF\ngit push\nEOF\n'
c h1 'bash <<EOF\ngit push origin HEAD:refs/heads/h1\nEOF\n'
```

#### `make-settings.mts`

It imports the rule lists from the checkout, so the settings always match the code.

```ts
// Usage: COGWORK=<repo> tsx make-settings.mts <probe-dir>
// Writes the `--settings` JSON of a `full` Claude Code Run, built the way run-access.ts
// (sandboxPolicy) and harness-native-arguments.ts (nativeSettings) build it.
// Probe-only changes: no allowed domains, so no command can reach GitHub, and
// `filesystem.allowWrite` for the local bare remote and the log directory.
import { writeFileSync } from "node:fs";

const repo = process.env.COGWORK;
const probe = process.argv[2];
const { policyForProfile } = await import(`${repo}/packages/engine/src/tools/policy.ts`);
const { codingCommandRules, stackedCommandRules } = await import(
  `${repo}/packages/engine/src/stacked-command-rules.ts`
);

const preset = policyForProfile("full");
const runDeny = (operationDeny: ReadonlyArray<string>) => [
  ...(preset.commands?.deny ?? []),
  ...operationDeny,
];

const settings = (deny: ReadonlyArray<string>, autoAllowBashIfSandboxed: boolean) => ({
  attribution: { commit: "", pr: "", sessionUrl: false },
  permissions: { allow: [], deny: deny.map((rule) => `Bash(${rule})`) },
  sandbox: {
    enabled: true,
    failIfUnavailable: true,
    allowUnsandboxedCommands: false,
    autoAllowBashIfSandboxed,
    network: { allowedDomains: [] },
    filesystem: { allowWrite: [`${probe}/bare.git`, `${probe}/logs`] },
    credentials: {
      envVars: [
        { name: "ANTHROPIC_API_KEY", mode: "deny" },
        { name: "ANTHROPIC_AUTH_TOKEN", mode: "deny" },
      ],
    },
  },
});

const write = (name: string, value: unknown) =>
  writeFileSync(`${probe}/settings-${name}.json`, JSON.stringify(value, null, 2));

write("stacked", settings(runDeny(stackedCommandRules.deny), true));
write("stacked-no-autoallow", settings(runDeny(stackedCommandRules.deny), false));
write("coding", settings(runDeny(codingCommandRules.deny), true));
write("w1", settings(["git push*"], true));
write("w2", settings(["*git -* push*"], true));
write("w3", settings(["*git push*"], true));
write("w4", settings(["*gh alpha*beta*", "gh gamma:*", "gh d*lta x"], true));
write("w5", settings(["*curl*|*sh*"], true));
write("w8", settings(["git push *"], true));
write("w9", settings(["git push:*"], true));
```

#### `engine-decisions.mts`

```ts
// Usage: COGWORK=<repo> tsx engine-decisions.mts <settings-name> <command-file>...
// Prints what the engine path decides today: decideTool(policy, "bash", command), which is
// evaluateCommand on the raw command. <settings-name> is "stacked", "coding", or a single-rule
// set name (w1 to w9), with the rules that make-settings.mts gives it.
import { readFileSync } from "node:fs";

const repo = process.env.COGWORK;
const { decideTool, policyForProfile } = await import(`${repo}/packages/engine/src/tools/policy.ts`);
const { codingCommandRules, stackedCommandRules } = await import(
  `${repo}/packages/engine/src/stacked-command-rules.ts`
);

const preset = policyForProfile("full");
const run = (deny: ReadonlyArray<string>) => ({
  ...preset,
  commands: { allow: [], deny: [...(preset.commands?.deny ?? []), ...deny] },
});
const single = (deny: ReadonlyArray<string>) => ({ commands: { deny: [...deny] }, default: "allow" });
const policies: Record<string, unknown> = {
  stacked: run(stackedCommandRules.deny),
  coding: run(codingCommandRules.deny),
  w1: single(["git push*"]),
  w2: single(["*git -* push*"]),
  w3: single(["*git push*"]),
  w4: single(["*gh alpha*beta*", "gh gamma:*", "gh d*lta x"]),
  w5: single(["*curl*|*sh*"]),
  w8: single(["git push *"]),
  w9: single(["git push:*"]),
};

const [name, ...files] = process.argv.slice(2);
for (const file of files) {
  const command = readFileSync(file, "utf8").replace(/\n$/, "");
  console.log(`engine ${name} ${decideTool(policies[name], "bash", command)} ${JSON.stringify(command)}`);
}
```
