# Sandbox and permissions in Cogwork today

**Answer.** Cogwork has 24 restriction layers in code and 4 that are only an instruction to the
agent, and most layers apply to only some of the four Harnesses. OS isolation of a Run comes only from the
native sandbox of Claude Code or Codex; the TanStack AI "Sandbox" object runs commands on the host
with no isolation, and Cursor and the provider runner have none. `read-only` and `full` each mean a
different set of native settings for each Harness, and the command deny rules are enforced only by
the provider runner and Claude Code. A person cannot approve an action during a Run: an `ask`
decision becomes a deny. The one OS profile that Cogwork writes is the Seatbelt profile for Worktree
setup, which is macOS-only and had five commits in three days.

Date: 2026-12-09. Commit: `18e512be7` (`origin/main`), checkout
`/Users/taylorsteele/sites/cogwork.worktrees/research-sandbox-and-permissions`.

## How to read this note

| Label | Meaning |
| --- | --- |
| **ran** | I ran the command that the text gives. |
| **read in source** | I read the code at the `path:line`. |
| **read in docs** | I read a glossary, an ADR, or Operating Instructions at the `path:line`. |
| **inference** | A conclusion from facts that the row cites. It is not a fact from one line. |

A file name with no folder is in `packages/engine/src/`. The checkout has no `node_modules`, so I
read TanStack AI 1.0.0 from `/Users/taylorsteele/sites/cogwork/node_modules/.pnpm/` (the request
permits this). The version is the same as the pin in `pnpm-workspace.yaml:19-29`.

| Part | Questions |
| --- | --- |
| [Inventory of layers](./sandbox-and-permissions-cogwork-today-inventory.md) | 1 |
| [The path of one Run, the environment, approvals](./sandbox-and-permissions-cogwork-today-run-path.md) | 2, 6, 7 |
| [Native Harness settings, TanStack AI, the word "Sandbox"](./sandbox-and-permissions-cogwork-today-harness-settings.md) | 3, 4 |
| [The Worktree setup sandbox](./sandbox-and-permissions-cogwork-today-worktree-setup.md) | 5 |
| This file | 8, 9 |

## Who enforces what, for each Harness

Each cell is **read in source** or **read in docs**; the parts give the `path:line` and the label.

| Restriction | Provider runner | Claude Code | Codex | Cursor |
| --- | --- | --- | --- | --- |
| OS isolation of the Run | None | Claude Code native sandbox, required | Codex native sandbox | None |
| File write for `read-only` | Tool gate decision in Cogwork | Tools removed, native sandbox | `--sandbox read-only` | Profile refused |
| Command deny rules | Cogwork glob match | Claude Code `Bash(<glob>)` rules | Not enforced | Not enforced |
| Network domain list | Not enforced | Enforced for sandboxed commands | On or off only | Not enforced |
| Environment allow list | No: full daemon environment | Yes | Yes | Yes |
| MCP Tools through the Tool gate | Yes | Yes | Yes | Yes |
| `git push` block in a Worktree (invalid push URL) | Only when the engine owns the push | Yes | Yes | Yes |
| The settings of the person | Not applicable | Excluded | Apply | Apply |
| Declared `policyFidelity` (commands, network) | `exact`, `exact` | `profile-only`, `exact` | `none`, `profile-only` | `none`, `none` |

Sources: `provider-runner.ts:186`; `packages/claude-code/src/harness.ts:421`;
`packages/codex-cli/src/harness.ts:354`; `packages/cursor-acp/src/harness.ts:389`.

## Count of moving parts (question 8)

| What | Count | Method |
| --- | --- | --- |
| Layers that code or the OS enforces | 24 | Rows 1 to 24 of the inventory part. One row for each pair of policy location and enforcer. **inference** (the count depends on where a layer ends). |
| Layers that are only an instruction | 4 | Rows 25 to 28 of the inventory part. |
| Different enforcers | 7 | Cogwork code, Claude Code, Codex, Seatbelt (a profile that Cogwork writes), Git config, OS file mode, the prompt. |
| Source files that exist only for restriction | 12 files, 1,130 lines | **ran** `wc -l` on: `apps/cli/src/platform-setup-sandbox.ts`, `tools/policy.ts`, `tools/confinement.ts`, `tools/sandbox.ts`, `run-access.ts`, `workflow-run-access.ts`, `stacked-command-rules.ts`, `tool-gate.ts`, `tool-gate-http.ts`, `external-harness-runtime-local-process.ts`, `worktree-setup-tool.ts`, `packages/claude-code/src/harness-native-arguments.ts` |
| Source files where restriction is one part | 15 files, 4,885 lines in total | **ran** `wc -l` on: `apps/cli/src/platform-worktree-fs.ts`, `apps/cli/src/platform.ts`, `tools/owned-tools.ts`, `external-harness-runtime.ts`, `external-harness-runtime-launch.ts`, `external-harness-runtime-workspace.ts`, `harness.ts`, `provider-runner.ts`, `run-plan-resolution.ts`, `packages/contracts/src/run-plan.ts`, `subagent-runner.ts`, `run-plan-mcp.ts`, and the three `harness.ts` files of the Harness packages. The restriction lines in these files were not counted apart. |
| Policy data files | 6 files, 160 lines | **ran** `wc -l packages/engine/plugins/bundles/*/mcp/*.json` |
| Test files only for restriction | 10 files, 1,385 lines | **ran** `wc -l` on: `platform-setup-sandbox.test.ts`, `tools/policy.test.ts`, `tools/confinement.test.ts`, `run-access.test.ts`, `workflow-templates-access.test.ts`, `tool-gate.test.ts`, `tool-gate-fixtures.ts`, `external-harness-runtime-local-process.test.ts`, `worktree-setup-tool.test.ts`, `run-plan-resolution-stack-tools.test.ts` |
| Test files where restriction is one part | 10 files, 3,206 lines in total | **ran** `wc -l` on: the two Claude Code host and environment tests, `harness-configuration.test.ts` (Codex), `harness.test.ts` (Cursor), `platform-worktree-fs.test.ts`, `tools/owned-tools.test.ts`, `external-harness-runtime-launch.test.ts`, `workflow-run-worktree-setup.test.ts`, `tools/sandbox.test.ts`, `harness.test.ts` (engine) |
| Deny globs in code | 13 Hard-deny, 8 coding, 15 more for stacked Operations, 4 engine push | **read in source** `tools/policy.ts:25-39`, `:53`; `stacked-command-rules.ts:4-11`, `:50-64` |
| Agent push globs | 111 for a base branch that is not `main` | **inference** by arithmetic from `stacked-command-rules.ts:15-44` |
| Commits whose message has "sandbox" or "seatbelt" | 81 | **ran** `git log --format=%h -i --grep=sandbox --grep=seatbelt \| wc -l` |
| ADR files with the word "sandbox" | 11 | **ran** `rg -l -i sandbox docs/adr packages/*/docs/adr \| wc -l`. ADR 0023, 0042, 0045, 0047 and engine ADR 0019 also define restriction and do not have the word. |

Special cases: a named exception for one tool or one vendor. Method: I read each restriction file and
listed each constant or branch that names a tool. All are **read in source**.

| Tool | Count | Special cases |
| --- | --- | --- |
| pnpm | 2 | Lock folder grant in the setup sandbox (`apps/cli/src/platform-setup-sandbox.ts:38-40`). The `worktree-setup` Tool, which exists for the dependency install (`worktree-setup-tool.ts:21-23`). |
| `gh` | 5 | Mach lookup `com.apple.trustd.agent` (`packages/claude-code/src/harness-native-arguments.ts:25-38`). Six GitHub domain patterns (`run-access.ts:26-33`). `GH_TOKEN` (`run-access.ts:56-74`). 8 coding deny globs and 15 stacked deny globs (`stacked-command-rules.ts:4-11`, `:50-64`). |
| Git | 4 | Engine push globs (`tools/policy.ts:53`). Agent push globs (`stacked-command-rules.ts:15-44`). Invalid push URL (`apps/cli/src/platform.ts:302-320`). Five entries of the common Git directory, with `packed-refs.lock` (`external-harness-runtime-launch.ts:115-122`). |
| Shell (`curl`, `wget`, `rm`) | 1 | Hard-deny list (`tools/policy.ts:25-39`). |
| Claude Code | 3 | Two Anthropic variables denied to commands (`harness-native-arguments.ts:55-60`). Wakeup and cron Tools removed (`packages/claude-code/src/harness.ts:339-349`). Ambient MCP off (`harness.ts:364`; `harness-native-arguments.ts:75`). |
| Codex | 3 | Hook trust flag (`packages/codex-cli/src/harness.ts:37-43`). MCP approval mode (`:288`). No `--add-dir` for `read-only`, because it removes the `.git` protection of Codex (`external-harness-runtime-launch.ts:151-154`). |
| Cursor | 1 | `full` only, with `bypassPermissions` (`packages/cursor-acp/src/harness.ts:380-384`, `:432-433`). |
| Proxy and CA variables | 1 | `HTTP_PROXY`, `NODE_EXTRA_CA_CERTS`, `NODE_USE_ENV_PROXY`, `NO_PROXY` in inherit lists (`external-harness-runtime.ts:211-215`). |
| Harness config folders | 1 | `CODEX_HOME`, `CLAUDE_CONFIG_DIR`, `CURSOR_CONFIG_DIR` in inherit lists (`external-harness-runtime.ts:186`; `packages/claude-code/src/harness.ts:48-56`; `packages/cursor-acp/src/harness.ts:50-57`). |
| Cache | 1 | Per-Run `XDG_CACHE_HOME` (`external-harness-runtime-launch.ts:178-190`). The code does not name the tool. |
| Seatbelt mechanics | 4 | Only `/usr/bin/sandbox-exec`; two `fcntl` commands and one `ioctl`; `/bin/rm` below the profile; exit code 71 for a nested sandbox (`apps/cli/src/platform-setup-sandbox.ts:27-28`, `:42-44`, `:84-97`, `:123-143`). |

Total: 22 special cases for a tool or a vendor, and 4 for Seatbelt mechanics. `prek`: no special case
found (**ran** `rg -n prek apps packages scripts`: only `scripts/install-commit-hook.mjs`).

## Where layers overlap or disagree (question 9)

| # | Fact | Label and source |
| --- | --- | --- |
| 1 | Two matchers decide the same deny globs. The engine uses `evaluateCommand` on each simple command. Claude Code uses its own matcher. "Claude Code denies more command forms than the engine does, so the two decisions are not the same." | **read in source** `tools/policy.ts:93-99`; **read in docs** `packages/claude-code/GLOSSARY.md:36` |
| 2 | Codex and Cursor do not enforce a command rule. This includes the Hard-deny rules, which a commit calls "a floor". | **read in source** `packages/codex-cli/src/harness.ts:354`, `packages/cursor-acp/src/harness.ts:389`; **ran** `git log -1 --format=%b 85ef86f86` |
| 3 | The deny rules, the blocked push, and the allowed domains "are guardrails, not a boundary… The Operating Instructions and the human who gates the merge are the real controls." | **read in docs** `packages/engine/docs/adr/0019-full-runs-act-on-github-with-the-connection-token.md:19` |
| 4 | Three layers restrict `git push` on Claude Code: `Bash(*git push*)` rules, the invalid push URL, and the instruction. On Codex and Cursor, two: the push URL and the instruction. | **read in source** `tools/policy.ts:53`, `apps/cli/src/platform.ts:302-320`; **read in docs** `packages/engine/operating-instructions/shared/stack-rules/STACK-RULES.md:130-134` |
| 5 | The push owner is `agent` only for a Harness with command fidelity `exact`. Only the provider runner declares `exact`. | **read in source** `run-plan-resolution.ts:145-153`; **inference** from the fidelity values |
| 6 | Both presets say `network: "allow"`. The allowed domains are a second network rule, apart from the policy. | **read in source** `tools/policy.ts:41-51`, `run-access.ts:13-17` |
| 7 | The provider runner declares network fidelity `exact`. No code reads `allowedDomains` for it. | **read in source** `provider-runner.ts:186`, `:248`; **ran** `rg -n allowedDomains apps packages` |
| 8 | A `read-only` Codex Run with a grant gets `GH_TOKEN` and no network. A `read-only` Claude Code Run with a grant has no `Bash` Tool. | **read in docs** `packages/codex-cli/GLOSSARY.md:69-71`; **read in source** `packages/claude-code/src/harness.ts:339-349` |
| 9 | The preset value `default: "ask"` has three results: deny (provider runner), permission mode `acceptEdits` (Claude Code), and no effect (Codex, `approvalPolicy: "never"`). | **read in source** `tools/policy.ts:109-113`; `packages/claude-code/src/harness-host.test.ts:214-217`; `packages/codex-cli/src/harness.ts:374` |
| 10 | External Harnesses get an Environment allow list. The provider runner and Worktree setup get the full daemon environment. | **read in source** `external-harness-runtime-local-process.ts:66-110`; `tools/sandbox.ts:20-24`; `apps/cli/src/platform-setup-sandbox.ts:175-179` |
| 11 | `GH_TOKEN` comes only from a grant, but `HOME` is inherited. "A Cursor Run without a grant can still push and use `gh` as the human." | **read in docs** `packages/cursor-acp/GLOSSARY.md:45`; **read in source** `external-harness-runtime.ts:183-199` |
| 12 | Claude Code excludes the settings of the person. Codex and Cursor use them. Codex Hooks of the person run outside the Codex sandbox and keep the network. | **read in source** `packages/claude-code/src/harness.ts:378`; **read in docs** `packages/codex-cli/GLOSSARY.md:54`, `:72` |
| 13 | A `read-only` Run uses the checkout of the Workspace itself, not a Worktree. | **read in source** `run-preparation.ts:348` |
| 14 | `XDG_CACHE_HOME` is set for each external Run. Its folder is a writable path only for a `full` Run. | **read in source** `external-harness-runtime-launch.ts:155-169`, `:261-265` |
| 15 | The Operating Instructions say "The sandbox denies writes to the package manager's store". Each Harness gets this text. Only Claude Code and Codex have a native sandbox. | **read in docs** `packages/engine/operating-instructions/implement-agent/INSTRUCTIONS.md:70`; **inference** |
| 16 | A dependency install has two sandboxes: the Run cannot do it, and the `worktree-setup` Tool does it in the setup sandbox, which also cannot write the shared pnpm store. | **read in source** `worktree-setup-tool.ts:22-23`; **ran** `git log -1 --format=%b d682825db` |
| 17 | Worktree setup runs only on macOS. The Environment allow list has a Windows list. | **read in source** `apps/cli/src/platform-setup-sandbox.ts:153-158`; `external-harness-runtime.ts:201-209` |
| 18 | ADR 0047 says that a `read-only` Run can get named MCP write Tools. The Tool gate code gives a `read-only` Run only the `read` list. | **read in docs** `docs/adr/0047-an-agent-reads-and-writes-work-item-relations-with-a-tool.md:105-107`; **read in source** `tool-gate.ts:40-41` |
| 19 | A Subagent of an external Harness gets no Tools. A Subagent of the provider runner gets the same Tools as its parent. | **read in source** `external-harness-runtime.ts:272-279`, `:324`; `provider-runner.ts:284-288` |
| 20 | The word "Sandbox" names the TanStack object (no isolation), the OS isolation of a Harness, the Seatbelt profile for setup, and policy data. | See the Harness settings part, section 6 |

## Facts that a design must account for

- TanStack AI 1.0.0 gives no isolation: "It provides NO isolation, NO network policy"
  (`TS:ai-sandbox-local-process/src/handle.ts:5-6`).
- Cogwork renders no filesystem rule and no socket rule for Claude Code. The defaults of Claude Code
  decide these (`packages/claude-code/src/harness-native-arguments.ts:40-62`).
- No Harness has a path for a person to approve an action during a Run (`tools/policy.ts:109-113`).
- The GitHub token "cannot be narrowed" (engine ADR 0019, line 17).
- The technical disposition says "Enforce at the mechanism, not by instructing the agent"
  (`docs/agents/technical-disposition-engine-and-trust.md:76-81`), and four layers are instructions.
- Cursor has an accepted risk on record: ADR 0025, lines 42-45.

## Questions that the source did not answer

1. What the native sandbox of Claude Code allows by default for file write, file read, Unix sockets,
   and local ports. Cogwork renders no setting for these.
2. If Claude Code applies managed settings or `CLAUDE.md` files with `settingSources: []`.
3. The cause in source of the failures of `gh`, local sockets, Harness start, and Git hooks. I found
   special cases only for pnpm locks, Go TLS, and `packed-refs.lock`. The only socket text is
   `listen EPERM` in the Operating Instructions.
4. If repository Git hooks run in a Run, and what they can write. `rg -n -i 'no-verify|hooksPath|pre-commit' packages/engine/src apps/cli/src`
   gives no source match.
5. Which tool made the per-Run `XDG_CACHE_HOME` necessary. The commit names only #1307, which I did
   not read.
6. The content of the issues that commits name (#1030, #1209 to #1213, #1554, #1578, #1605, #1607,
   #1524, #1626, #1651, #1661). I read only the commit messages.
7. The Codex behaviour that the glossary states (network off in `read-only`, Hooks outside the
   sandbox). It is **read in docs**, not verified.
8. What `humanAttach: "codex-cli"` permits during a Run.
9. The exact count of restriction lines in the 15 mixed source files.
10. The origin commit of the daemon socket file mode. I did not search for it.
