# Sandbox and permissions today: native Harness settings and what TanStack AI contributes

Part of [sandbox-and-permissions-cogwork-today.md](./sandbox-and-permissions-cogwork-today.md).
Date: 2026-12-09. Commit: `18e512be7`.

**Labels.** Each row is **read in source** at the `path:line` it gives, unless the row says **ran**,
**read in docs**, or **inference**. A file name with no folder is in `packages/engine/src/`.

**TanStack source.** The research checkout has no `node_modules` (**ran** `ls node_modules`). Thus I
read the TanStack AI packages from `/Users/taylorsteele/sites/cogwork/node_modules/.pnpm/`, as the
request permits. The installed version of each package is 1.0.0, and the checkout pins 1.0.0
(`pnpm-workspace.yaml:19-29`). `TS:<package>/<path>` is a file in
`node_modules/.pnpm/@tanstack+<package>@1.0.0_…/node_modules/@tanstack/<package>/`.

## 1. Claude Code (`packages/claude-code`)

The full settings object that Cogwork generates (`packages/claude-code/src/harness-native-arguments.ts:40-62`):

```json
{
  "attribution": { "commit": "", "pr": "", "sessionUrl": false },
  "permissions": {
    "allow": ["mcp__<name of each Run Plan MCP server>"],
    "deny": ["Bash(<each deny glob of the Sandbox policy>)"]
  },
  "sandbox": {
    "enabled": true,
    "failIfUnavailable": true,
    "allowUnsandboxedCommands": false,
    "autoAllowBashIfSandboxed": "<true for full, false for read-only>",
    "network": {
      "allowedDomains": ["<Run access domains>", "<host of each Tool gate endpoint>"],
      "allowMachLookup": ["com.apple.trustd.agent"]
    },
    "credentials": {
      "envVars": [
        { "name": "ANTHROPIC_API_KEY", "mode": "deny" },
        { "name": "ANTHROPIC_AUTH_TOKEN", "mode": "deny" }
      ]
    }
  }
}
```

| Setting | Value and condition | Source |
| --- | --- | --- |
| `permissions.deny` | The 13 Hard-deny rules, the Operation deny rules, and the push rules. Each one is `Bash(<glob>)`. | `harness-native-arguments.ts:45-48`; `run-access.ts:35-44` |
| `sandbox.network.allowMachLookup` | Present only when the Run access has allowed domains. It exists for `gh` and other Go programs. | `harness-native-arguments.ts:25-38` |
| Filesystem allow or deny list | Not rendered. No `excludedCommands`, no `permissions.ask`, no Unix socket setting. | `harness-native-arguments.ts:40-62`; **ran** `rg -n 'excludedCommands\|denyRead\|allowUnixSockets' .` |
| Command line that Cogwork adds | `[--effort <level>] --settings <json> --strict-mcp-config [--mcp-config <json>]` | `harness-native-arguments.ts:64-78` |
| Adapter configuration | `authMode: "host"`, `settingSources: []`, `cwd: "."`, `disallowedTools`, `env`, `addDirs: writablePaths` | `packages/claude-code/src/harness.ts:370-390` |
| `--disallowedTools` | `Write`, `Edit`, `MultiEdit`, `NotebookEdit`, `ScheduleWakeup`, `CronCreate`, `CronDelete`, `CronList` for each Run. `Bash` also for `read-only`. | `packages/claude-code/src/harness.ts:339-349` |
| `--permission-mode` | Cogwork does not set it. The TanStack adapter maps the policy `default`: `ask` gives `acceptEdits`, `allow` gives `bypassPermissions`. | `TS:ai-claude-code/src/adapters/policy-map.ts:44-53`; `TS:ai-claude-code/src/adapters/text.ts:307-312`; test `packages/claude-code/src/harness-host.test.ts:214-217` |
| `--add-dir` | Each writable path: the Git paths of a linked Worktree and the per-Run cache folder. None for `read-only`. | `TS:ai-claude-code/src/adapters/text.ts:317`; `external-harness-runtime-launch.ts:151-169` |
| `--permission-prompt-tool` | The adapter passes its `approval_prompt` Tool. | `TS:ai-claude-code/src/adapters/text.ts:357-359`; test `harness-host.test.ts:173` |
| Environment | `ENABLE_CLAUDEAI_MCP_SERVERS=false`; MCP timeouts | `packages/claude-code/src/harness.ts:354-368` |
| Declared fidelity | `policyFidelity: { commands: "profile-only", network: "exact" }` | `packages/claude-code/src/harness.ts:421` |

Does the configuration of the person still apply?

| Item | Fact | Source |
| --- | --- | --- |
| User, project, and local settings files | Excluded: `settingSources: []`. The test reads `--setting-sources ""`. | `packages/claude-code/src/harness.ts:370-390`; `harness-host.test.ts:213`; `packages/claude-code/GLOSSARY.md:32` (**read in docs**) |
| MCP servers of the person, and claude.ai connectors | Excluded: `--strict-mcp-config` and `ENABLE_CLAUDEAI_MCP_SERVERS=false`. | `harness-native-arguments.ts:75`; `harness.ts:354-368` |
| Login | Applies. The Run uses the host login. `HOME` and `CLAUDE_CONFIG_DIR` are inherited. | `packages/claude-code/src/harness.ts:48-56`, `:370-390` |
| Managed (enterprise) settings, `CLAUDE.md` memory files | Not found in Cogwork source. Claude Code decides these. | **ran** `rg -n -i 'managed.settings\|managed-settings' packages/claude-code/src` gives no match |

## 2. Codex (`packages/codex-cli`)

| Setting | Value and condition | Source |
| --- | --- | --- |
| Sandbox mode | Cogwork does not set it. The TanStack adapter maps `fileWrite: "deny"` to `--sandbox read-only`. Its default is `workspace-write`. | `TS:ai-codex/src/adapters/policy-map.ts:33-58`; `TS:ai-codex/src/adapters/text.ts:65-69`, `:226-230`, `:247`; test `packages/codex-cli/src/harness-configuration.test.ts:295-312` |
| Approval policy | `approval_policy="never"` | `packages/codex-cli/src/harness.ts:374`; test `harness-configuration.test.ts:316` |
| Network | `sandbox_workspace_write.network_access` is `true` only when the Run access has allowed domains. It is on or off for each host. There is no domain list. | `packages/codex-cli/src/harness.ts:377`; `TS:ai-codex/src/adapters/text.ts:236-237`; test `harness-configuration.test.ts:313` |
| Network in a `read-only` Run | Codex `read-only` blocks the network. A `read-only` Run with a grant gets `GH_TOKEN` but cannot reach GitHub. | **read in docs** `packages/codex-cli/GLOSSARY.md:64-73` |
| Writable roots | No `writable_roots` value. Each writable path is one `--add-dir`. | `packages/codex-cli/src/harness.ts:378`; `TS:ai-codex/src/adapters/text.ts:255-257` |
| `CODEX_HOME` | Cogwork does not assign it. It is inherited from the daemon. | `external-harness-runtime.ts:186`; test `harness-configuration.test.ts:138` |
| MCP | Each MCP server has `default_tools_approval_mode = "approve"`. | `packages/codex-cli/src/harness.ts:277-288` |
| Hooks | A wrapper adds `--dangerously-bypass-hook-trust` to `codex exec`. | `packages/codex-cli/src/harness.ts:37-43`; ADR 0023 |
| Other flags of the adapter | `--skip-git-repo-check` | `TS:ai-codex/src/adapters/text.ts:254` |
| Command rules | Not rendered. `policyFidelity: { commands: "none", network: "profile-only" }` | `packages/codex-cli/src/harness.ts:354`; `packages/codex-cli/GLOSSARY.md:75-82` (**read in docs**) |

Does the configuration of the person still apply? Yes. `HOME` and `CODEX_HOME` are inherited, so the
`config.toml`, the login, and the Codex Hooks of the person apply
(`packages/codex-cli/src/harness.ts:369`). **Read in docs:** "the operator's enabled Codex Hooks run
too" (`packages/codex-cli/GLOSSARY.md:54`), and Hooks run outside the Codex sandbox, so a Hook
keeps the network (`packages/codex-cli/GLOSSARY.md:72`).

## 3. Cursor (`packages/cursor-acp`)

| Setting | Value | Source |
| --- | --- | --- |
| Declared execution | `{ nonInteractive: true, worktreeConfined: false, profiles: ["full"] }` | `packages/cursor-acp/src/harness.ts:380-384` |
| Permission mode | `permissionMode: "bypassPermissions"`, `permissions: "headless"`. The ACP adapter allows each permission request. | `packages/cursor-acp/src/harness.ts:432-433`; `TS:ai-acp/src/permissions.ts:25-43` |
| Sandbox, network, command rules | None rendered. `policyFidelity: { commands: "none", network: "none" }`. `sharedGit: "none"`. | `packages/cursor-acp/src/harness.ts:389`, `:422` |
| Deny rules | Cursor reads `Shell(<glob>)` deny rules only from its configuration folder or from `.cursor/cli.json` in the checkout. A Run writes neither. | **read in docs** `packages/cursor-acp/GLOSSARY.md:47` |

Does the configuration of the person still apply? Yes. `HOME`, `XDG_CONFIG_HOME`, and
`CURSOR_CONFIG_DIR` are inherited (`packages/cursor-acp/src/harness.ts:50-57`). **Read in docs:** "a
Cursor Run without a grant can still push and use `gh` as the human"
(`packages/cursor-acp/GLOSSARY.md:45`). ADR 0025 accepts this risk: "Cursor has no Sandbox and no
worktree confinement" (`docs/adr/0025-cursor-declares-only-the-full-profile.md:42-45`).

## 4. Provider runner (`packages/engine`)

| Item | Fact | Source |
| --- | --- | --- |
| Native settings | None. There is no Harness CLI. The model calls the Owned tool set. | `provider-runner.ts:241-248` |
| Tool decision | `gateDecision(profile, tool, command)` before each handler | `tools/owned-tools.ts:176-178` |
| File Tools | Path confinement on the path argument | `tools/confinement.ts:19-30` |
| `bash` | It runs on the host through `localProcessSandbox`, with the full daemon environment. Only its `cwd` is confined. The command text is matched against globs. | `tools/sandbox.ts:20-24`; `tools/owned-tools.ts:108`; `tools/policy.ts:93-99` |
| Network | `webfetch` uses the `HttpClient` of the engine. No code reads `allowedDomains` for the provider runner. | `tools/owned-tools.ts:136-151`; **ran** `rg -n 'allowedDomains' apps packages` (matches only in `run-access.ts`, Claude Code, and Codex) |
| Declared fidelity | `policyFidelity: { commands: "exact", network: "exact" }` | `provider-runner.ts:186` |

## 5. What TanStack AI contributes

| TanStack item | What it does in 1.0.0 | Real isolation? | Source |
| --- | --- | --- | --- |
| `defineSandboxPolicy` | Returns its argument. | No | `TS:ai-sandbox/src/policy.ts:30-39` |
| `evaluateCommand` | Matches a command string against globs. `*` becomes `.*`, with anchors. Order: deny, ask, allow, default. | No. It is a string match. | `TS:ai-sandbox/src/policy.ts:42-48`, `:93-111` |
| `defineWorkspace` | Returns its argument. | No | `TS:ai-sandbox/src/workspace.ts:147-151` |
| `defineSandbox`, `withSandbox` | Middleware that gives the adapter a sandbox handle, the Workspace projection, and the policy. | No | `TS:ai-sandbox/src/sandbox.ts:199`; `TS:ai-sandbox/src/middleware.ts:492-502`, `:830-831` |
| `resolveApproval` | An `ask` with no client decision becomes a deny. | No | `TS:ai-sandbox/src/approvals.ts:56-74` |
| `localProcessSandbox` | Starts commands on the host. Source comment: "It provides NO isolation, NO network policy, and `exec` runs through a shell." | No | `TS:ai-sandbox-local-process/src/handle.ts:1-11`; `TS:ai-sandbox-local-process/src/provider.ts:136-140` |
| `localProcessSandbox` file API | Keeps a path of the `fs` API below the root. This does not apply to a command. | Partly: only the `fs` API | `TS:ai-sandbox-local-process/src/handle.ts:748-767` |
| `passEnv`, `scrubEnv` | Filter the environment of a command. | Environment only | `TS:ai-sandbox-local-process/src/provider.ts:33-49`; `TS:ai-sandbox-local-process/src/handle.ts:858-874` |
| Claude Code adapter | Maps the policy to `--permission-mode` and `--disallowedTools`. It writes four helper files into the working directory. It sets no `IS_SANDBOX` value on local-process. | The isolation is that of Claude Code. | `TS:ai-claude-code/src/adapters/policy-map.ts:44-83`; `TS:ai-claude-code/src/adapters/text.ts:558-588`, `:627-638` |
| Codex adapter | Maps the policy to `--sandbox`, approval, and network. | The isolation is that of Codex. | `TS:ai-codex/src/adapters/policy-map.ts:33-58` |
| ACP adapter | Answers the permission requests of the agent. | No | `TS:ai-acp/src/permissions.ts:25-43` |

**Inference.** In the installed version, TanStack AI gives Cogwork a data shape for policy, a glob
matcher, environment filtering, a working directory, and a translation of the policy to native Harness
flags. The OS isolation of a Run comes only from the native sandbox of Claude Code or Codex.

## 6. What the word "Sandbox" names

No glossary has the term "Sandbox" alone (**ran** `rg -n '^\*\*[^*]*[Ss]andbox[^*]*\*\*' --glob 'GLOSSARY*.md' .`,
which gives five terms).

| Use of the word | What it names | Source |
| --- | --- | --- |
| **Worktree sandbox** | The TanStack `localProcessSandbox` object on the checkout. The entry calls it "the process boundary a run's tools execute inside". | `packages/engine/GLOSSARY-sandbox.md:9-11` |
| **Policy profile** entry | "The local-process Sandbox provider is a trusted Runtime Host process boundary… it is not container or filesystem isolation." | `packages/engine/GLOSSARY-sandbox.md:26` |
| **Sandbox policy** | The allow, ask, and deny rules (data). | `packages/contracts/GLOSSARY-contributions.md:59-61` |
| **Native Sandbox policy** | The OS isolation of Claude Code. | `packages/claude-code/GLOSSARY.md:31-33` |
| Codex glossary | "Codex's native Sandbox is the worktree-confinement boundary." | `packages/codex-cli/GLOSSARY.md:60-61` |
| **Runtime Host process** (Cursor) | "not a container, Sandbox, or worktree-confinement mechanism" | `packages/cursor-acp/GLOSSARY.md:40-42` |
| **Sandbox lineage** | The owner of a Claude session handle. | `packages/claude-code/GLOSSARY.md:23-25` |
| Run Plan field `sandbox` | Data: `{ workspace, policy, commands, connections }` | `packages/contracts/src/run-plan.ts:255-262` |
| Middleware name `sandbox` | The TanStack `withSandbox` projection | `external-harness-runtime.ts:217-233`; `external-harness-runtime-launch.ts:76-82` |
| "setup sandbox" | The Seatbelt profile for Worktree setup | `worktree-setup-tool.ts:22-23`; `apps/cli/src/platform-setup-sandbox.ts:154-158` |
| "The sandbox" in the Operating Instructions | The native sandbox of the Harness: "The sandbox denies writes to the package manager's store". | `packages/engine/operating-instructions/implement-agent/INSTRUCTIONS.md:70` |

Thus the word names both: the TanStack AI object (which does not isolate) and the OS isolation (of a
Harness, or of Worktree setup). It also names policy data.
