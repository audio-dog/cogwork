# Sandbox and permissions today: the inventory of layers

Part of [sandbox-and-permissions-cogwork-today.md](./sandbox-and-permissions-cogwork-today.md).
Date: 2026-12-09. Commit: `18e512be7`.

**Labels.** Each row is **read in source** at the `path:line` it gives. Each size is **ran**
(`wc -l <file>`). Each origin is **ran** (`git log -S'<symbol>' --reverse` or
`git log --diff-filter=A --follow -- <file>`, then `git log -1 --format=%b <commit>`). A cell that is
an **inference** says so.

**Paths.** A file name with no folder is in `packages/engine/src/`.

**Size column.** `source / test` lines. `part` means that the layer is a part of a larger file, and
the line range in the "Policy is written in" column is its size.

## Layers that Cogwork code decides or enforces

| # | Layer (glossary term) | It restricts | Policy is written in | Enforcer | Harnesses | Origin | Size |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Permission profile, and its Policy profile preset | File write, Tool default, network capability | Operation field `permissionProfile` (`packages/contracts/src/workflow.ts:337`); presets `tools/policy.ts:41-51` | Cogwork code for the Owned tool set. The TanStack adapter maps the preset to native flags for Claude Code and Codex. | All | `67375468e` 2026-08-11, Refs #200 | 139 / 44 |
| 2 | Hard-deny rule | Command (13 globs) | `tools/policy.ts:25-39` | Cogwork code (`tools/policy.ts:93-99`) for the provider runner. Claude Code permission rules (row 14). Codex: none. Cursor: none. | Provider runner, Claude Code | `67375468e`, Refs #200 | part |
| 3 | Operation command rules | Command (`gh` globs) | Operation field `commands` (`packages/contracts/src/workflow.ts:338`); `stacked-command-rules.ts:1-13`, `:46-66`; templates `issue-workflow-catalog.ts:279-281`, `:325-327`, `stacked-implement-template.ts:40-42`, `stacked-follow-up-template.ts:53-55`; validation `anchored-deny-rule` (`packages/contracts/src/workflow-validation.ts:437`) | Same as row 2 | Provider runner, Claude Code | `77d132c86` 2026-11-23, Refs #1209; `34479f72f`, Refs #1661; engine ADR 0019 | 66 / 177 |
| 4 | Push rules (push owner) | Command (`git push`, `gh api` ref writes) | `tools/policy.ts:53`; `stacked-command-rules.ts:15-44`; selection `run-plan-resolution.ts:145-153`, `:283-291` | Same as row 2 | Provider runner, Claude Code | `50bdcf5ad` 2026-10-28; `34440bac5` 2026-12-08, Refs #1626; ADR 0045 | part / 132 |
| 5 | Push URL block | `git push` from the Worktree | `apps/cli/src/platform.ts:302-320` sets `remote.<remote>.pushurl` to `cogwork-invalid://engine-owned-push`; `worktree.ts:151-160` | Git, from a Git config value that Cogwork writes | All (each Run in a Worktree whose push owner is the engine) | `9b1f395b5` 2026-10-28 | part |
| 6 | Connection grant, and Run access | Credentials (`GH_TOKEN`), network (allowed domains) | Operation field `connections` (`packages/contracts/src/workflow.ts:339`); `run-access.ts:24-33`, `:56-97` | Cogwork code resolves it and injects the secret (`external-harness-runtime-workspace.ts:74-92`). The domain list: Claude Code only. On or off: Codex. | See the enforcer | `85ef86f86` 2026-11-30; engine ADR 0019 | 97 + 21 / 154 |
| 7 | Ask-compiles-to-deny | An `ask` decision | `tools/policy.ts:109-113` | Cogwork code | Provider runner | `67375468e`, Refs #200 | part |
| 8 | Owned tool set gate | Tool (`read`, `glob`, `grep`, `write`, `edit`, `webfetch`, `bash`) | `tools/policy.ts:64-72`, `:101-107`; `tools/owned-tools.ts:176-178` | Cogwork code | Provider runner | `f6710acf8` 2026-08-11 (#199) | 229 / 348 |
| 9 | Path confinement | The path argument of an owned Tool, and the `cwd` of `bash` | `tools/confinement.ts:19-30`; callers `tools/owned-tools.ts:35`, `:56`, `:73`, `:108` | Cogwork code | Provider runner | `f6710acf8` (#199) | 30 / 33 |
| 10 | Worktree sandbox | Working directory only | `tools/sandbox.ts:20-24` | TanStack `localProcessSandbox`. It gives no isolation (see the Harness settings part). | Provider runner | `f6710acf8` (#199) | 69 / 129 |
| 11 | Environment allow list | Environment variables | `external-harness-runtime.ts:183-215`; per-Harness lists (`packages/claude-code/src/harness.ts:48-56`, `packages/codex-cli/src/harness.ts:369`, `packages/cursor-acp/src/harness.ts:50-57`); `external-harness-runtime-local-process.ts:24-32`, `:66-110` | Cogwork code, through `passEnv` and `scrubEnv` of the TanStack provider | Claude Code, Codex, Cursor | `b5fb94890` 2026-09-17; PR #676 for issue #653 | 134 / 98 |
| 12 | Per-Run cache directory | `XDG_CACHE_HOME` | `external-harness-runtime-launch.ts:178-190`, `:261-265` | Cogwork code | Claude Code, Codex, Cursor | `06ffa416b` 2026-12-01, Refs #1307 | part |
| 13 | Git writable paths | File write outside the checkout | `external-harness-runtime-launch.ts:115-169` | The Harness native sandbox, through `--add-dir` (`packages/claude-code/src/harness.ts:388`, `packages/codex-cli/src/harness.ts:378`) | Claude Code, Codex | `4651db084` 2026-09-08 | part |
| 14 | Native Sandbox policy and Native Run access | File write, network, process, credentials, command, MCP | `packages/claude-code/src/harness-native-arguments.ts:27-62` | Claude Code native sandbox and Claude Code permission rules | Claude Code | `0800a77a4` 2026-09-02; `fbd70664e`, Refs #1212; `ad7af129a` 2026-12-07 | 78 / part of 305 + 239 |
| 15 | Claude Code launch flags | Tool, MCP, the person's settings | `packages/claude-code/src/harness.ts:339-390`; `harness-native-arguments.ts:64-78` | Claude Code CLI flags | Claude Code | `58f50aae7` 2026-09-02; `7e0cb4114`, Closes #1651; `b9006e321`, Refs #1341 | part |
| 16 | Unattended runtime policy and Connection-gated network | File write, network, approval | `packages/codex-cli/src/harness.ts:374-380` | Codex native sandbox | Codex | Engine ADR 0010; `16d5e5f7d` 2026-11-30, Refs #1213; ADR 0023 | part / part of 322 |
| 17 | Declared policy posture | Nothing. It states that Cursor has no enforcement. | `packages/cursor-acp/src/harness.ts:380-389`, `:432-433` | None | Cursor | ADR 0025 (2026-09-17, amended 2026-11-11) | part |
| 18 | Harness posture check | A Run that a Harness cannot confine: refused before launch | `harness.ts:279-296`; `external-harness-runtime-launch.ts:62-88` | Cogwork code | All | `d2844d45d` 2026-09-17 | part / part of 520 |
| 19 | Tool gate | MCP Tool calls, MCP methods, the vendor bearer | Plugin MCP server files `packages/engine/plugins/bundles/*/mcp/*.json` (`tools.read`, `tools.write`); `tool-gate.ts:40-41`, `:69-82`; `tool-gate-http.ts:23-30`, `:62-86`, `:155-156` | Cogwork code (a loopback HTTP endpoint) | All | `6a6ba384e` 2026-12-01; ADR 0042, ADR 0047 | 107 + 170 / 65 + 231 |
| 20 | Worktree setup sandbox | File write, process escapes, the daemon socket | `apps/cli/src/platform-setup-sandbox.ts:27-80` | The OS, from a Seatbelt profile that Cogwork writes | Not a Harness: the setup process | `a0ef7a7d8` 2026-12-05, Refs #1578; `90174cb79`, Refs #1605; `7cbcb2fa9`, Refs #1605, #1607, #1524 | 184 + 165 / 296 + 439 |
| 21 | `worktree-setup` Tool and the setup readiness rule | The one path to a dependency install in a Run | `worktree-setup-tool.ts:21-23`; `run-plan-resolution.ts:155-158`, `:273-281` | Cogwork code | All writable Runs | `fb0041ad5` 2026-11-19, Refs #1030; `0e88f78f9` 2026-12-05 | 35 / 155 + 198 |
| 22 | Subagent limits | The Tools of a child, depth, call count | `subagent-runner.ts:72-78`; `external-harness-runtime.ts:272-279`, `:324` | Cogwork code | All | `f7d170001` 2026-11-17; ADR 0038 | part |
| 23 | Secret scrub | A secret value in a Run event | `external-harness-runtime-workspace.ts:137-152`; `external-harness-runtime-events.ts:83-92` | Cogwork code | Claude Code, Codex, Cursor | `85ef86f86` | part |
| 24 | Daemon socket file mode | Local connections to the daemon | `apps/cli/src/rpc.ts:58-59` (folder `0o700`), `:86` (socket `0o600`) | OS file permissions | Not a Harness | not searched | part |

## Layers that are only an instruction to the agent

| # | Layer | It restricts | Text | Enforcer |
| --- | --- | --- | --- | --- |
| 25 | GitHub access rules in the Operating Instructions | Writes with `gh`: only to move the pull request forward | `packages/engine/operating-instructions/implement-agent/INSTRUCTIONS.md:25-30`; `follow-up-agent/INSTRUCTIONS.md:26`; `stacked-implement-agent/INSTRUCTIONS.md:30`; `stacked-follow-up-agent/INSTRUCTIONS.md:37` | Only the prompt. The text says: "the Operation's deny rules are guardrails, not a boundary. These rules are the boundary (engine ADR 0019)." |
| 26 | "Install with the `worktree-setup` tool, never by hand" | `pnpm install` in a Run | `implement-agent/INSTRUCTIONS.md:70`; `follow-up-agent/INSTRUCTIONS.md:65`; `stacked-implement-agent/INSTRUCTIONS.md:67`; `stacked-follow-up-agent/INTEGRATE-BASE.md:48` | Only the prompt |
| 27 | Stack rules "Push from the shell" | Which branch a shell push can go to, and how | `packages/engine/operating-instructions/shared/stack-rules/STACK-RULES.md:130-142` | The prompt, plus rows 4 and 5 where a Harness enforces them |
| 28 | "A sandbox limit, not a pass and not a fail" | How to read a test that the Run sandbox blocks (`listen EPERM`) | `follow-up-agent/INSTRUCTIONS.md:122`; `stacked-follow-up-agent/LOCAL-GATE.md:39` | Only the prompt |

## Things that limit a Run but are not access restrictions

These are not in the counts of the main file.

| Item | Source |
| --- | --- |
| Run budget: 15 minutes for `read-only`, 2 hours for `full` | `provider-runner.ts:108-111`; `workflow-run.ts:306` |
| Loop budget of the provider runner: 12 for `read-only`, 40 for `full` | `provider-runner.ts:103-106` |
| Bash deadline of the owned `bash` Tool: 5 minutes | `tools/owned-tools.ts:21` |
| Worktree setup command deadline: 30 minutes | `apps/cli/src/platform-worktree-fs.ts:17` |
| Branch lease: one writable Run for each branch | `run-preparation.ts:348`; `workflow-run.ts:202-207` |

## Terms that the request named and that the code does not have

| Term in the request | Result | Search (**ran**) |
| --- | --- | --- |
| Private folder for local sockets | Not found | `rg -n 'allowUnixSockets\|allowLocalBinding\|allowAllUnixSockets' .` gives no match |
| `CI=true` for a Run | Not found | `rg -n 'CI=true' .` gives no match. `configs/test/base.ts:10` reads `CI` for a test worker limit only. |
| Shared pnpm store grant in the setup sandbox | Not found at this commit. Commit `d682825db` removed the pnpm home, cache, and state grants. | `git log -1 --format=%b d682825db` |
| `excludedCommands` | Not rendered. The word is only in `packages/claude-code/GLOSSARY.md:41`, below _Avoid_. | `rg -n 'excludedCommands' .` |
| File read deny rules (`.env`, `denyRead`) | Not found | `rg -n 'denyRead' .` and `rg -n '\*\*/\.env' .` give no match |
| Codex writable roots, Codex `sandbox_mode` in Cogwork code | Not found. The TanStack adapter sets `--sandbox`. | `rg -n 'writable_roots\|writableRoots\|sandbox_mode\|sandboxMode' apps packages` gives no match in Cogwork source |
| A `prek` special case | Not found in restriction code. `prek` is only in `scripts/install-commit-hook.mjs:13`, `:24`. | `rg -n 'prek' apps packages scripts` |
