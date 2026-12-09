# Sandbox and permissions today: the path of one Run, the environment, and approvals

Part of [sandbox-and-permissions-cogwork-today.md](./sandbox-and-permissions-cogwork-today.md).
Date: 2026-12-09. Commit: `18e512be7`.

**Labels.** Each row is **read in source** at the `path:line` it gives, unless the row says **ran**,
**read in docs**, or **inference**. A file name with no folder is in `packages/engine/src/`.
`TS:` is a file in the installed TanStack AI 1.0.0 packages (the main file gives the folder).

## 1. The path of one Run, in order

| Step | What occurs | Source |
| --- | --- | --- |
| 1 | A Workflow Operation carries three fields: `permissionProfile` (`read-only` or `full`), `commands` (`allow` and `deny` globs), and `connections` (only `github`). | `packages/contracts/src/workflow.ts:337-339`; `packages/contracts/src/run-plan.ts:246-252` |
| 2 | Workflow validation rejects a `deny` glob that does not start and end with `*`. | `packages/contracts/src/workflow-validation.ts:437` |
| 3 | A writable Run on a Workspace with undeclared Worktree setup is rejected (`WorktreeSetupUndeclared`). | `workflow-run.ts:185-186`; `run-plan-resolution.ts:273-281` |
| 4 | Preflight asks the Harness if it supports the profile. A `read-only` Operation on a Harness with `worktreeConfined: false` fails. A profile that the Harness does not declare fails. | `run-preparation.ts:258-259`; `harness.ts:279-296` |
| 5 | The checkout is selected. No Workspace: a scratch folder with prefix `cogwork-workflow-`. `read-only`: the Workspace checkout itself. `full`: a branch Worktree. | `run-preparation.ts:274-304`, `:348` |
| 6 | The push owner is decided. It is `agent` only when the Operation has the `publish-pull-request` Tool and the Harness reports `policyFidelity.commands === "exact"`. If not, it is `engine`. | `run-plan-resolution.ts:145-153` |
| 7 | For push owner `engine`, the Worktree gets an invalid push URL. For `agent`, the URL is removed. | `worktree.ts:151-160`; `apps/cli/src/platform.ts:302-320` |
| 8 | The Run Plan is resolved. `harness.profile` is the Permission profile. `sandbox` is `{ workspace, policy, commands, connections }`. `commands.deny` is the Operation deny list plus the push rules of the push owner. | `run-plan-resolution.ts:288-291`, `:307`, `:361-366` |
| 9 | Run access is resolved from the Run Plan Sandbox and the Workspace: `policy`, `secrets`, `allowedDomains`. | `workflow-run.ts:259-263`; `run-access.ts:85-97` |
| 10 | The Sandbox policy is the preset of the profile, with the Operation `allow` list added and the Operation `deny` list added after the Hard-deny rules. | `run-access.ts:35-44` |
| 11 | A `github` grant gives the secret `GH_TOKEN` (the token of the Workspace GitHub Connection) and six domain patterns. With no GitHub Connection, the Run parks (`PlanRejected`) before launch. | `run-access.ts:24-33`, `:49-74`; `workflow-run-access.ts:8-21` |
| 12 | The engine Tools are built (for example `worktree-setup`). The Tool gate opens with the profile and gives one token for each gated MCP server. | `workflow-run.ts:289-291`; `tool-gate.ts:69-82` |
| 13 | The Harness request is `{ plan, session, mcpCredentials, access, engineTools }`. A Run budget stops the Run. | `workflow-run.ts:294-306` |
| 14a | Provider runner: it opens the Worktree sandbox and binds the Owned tool set to `access.policy`. It does not read `access.secrets` or `access.allowedDomains`. | `provider-runner.ts:241`, `:248`; **ran** `rg -n 'access\.' packages/engine/src/provider-runner.ts` gives one line |
| 14b | External Harness: the runtime checks that the Sandbox policy equals the Harness profile and that the plan has the `sandbox` middleware. | `external-harness-runtime-launch.ts:62-88` |
| 15 | External Harness: the runtime makes the per-Run cache folder, computes the writable paths, and builds the local-process provider with the Environment allow list. | `external-harness-runtime-launch.ts:151-190`, `:261-265` |
| 16 | External Harness: the runtime calls `defineSandbox({ provider, workspace, policy: request.access.policy, … })` and `withSandbox(sandbox)`. The adapter of each Harness renders native settings. | `external-harness-runtime.ts:302-313` |
| 17 | The Harness process starts in the checkout. Its events go through the secret scrub. | `external-harness-runtime.ts:360-366` |

## 2. What `read-only` and `full` mean in code

| Aspect | `read-only` | `full` | Source |
| --- | --- | --- | --- |
| Policy preset | `fileWrite: "deny"`, `network: "allow"`, `default: "ask"` | `fileWrite: "allow"`, `network: "allow"`, `default: "allow"` | `tools/policy.ts:41-51` |
| Hard-deny rules | Apply | Apply | `tools/policy.ts:41-51` |
| Checkout | The Workspace checkout (no Worktree) | A branch Worktree | `run-preparation.ts:348` |
| Worktree setup must be declared | No | Yes | `run-plan-resolution.ts:273-281` |
| `worktree-setup` Tool | No | Yes, when the Workspace has setup commands | `run-plan-resolution.ts:155-158` |
| Owned Tools of the provider runner | `read`, `glob`, `grep`: allow. `webfetch`: allow. `write`, `edit`: deny. `bash`: `ask`, which compiles to deny, unless an Operation `allow` glob matches. | Each Tool: allow. `bash`: allow unless a deny glob matches. | `tools/policy.ts:64-72`, `:93-113` |
| MCP Tools through the Tool gate | The `read` list of the server file | The `read` and `write` lists | `tool-gate.ts:40-41` |
| Writable paths outside the checkout | None | Git paths of the linked Worktree, plus the cache folder | `external-harness-runtime-launch.ts:151-169` |
| Claude Code | `Bash`, `Write`, `Edit`, `MultiEdit`, `NotebookEdit` removed; permission mode `acceptEdits` | Permission mode `bypassPermissions`; `autoAllowBashIfSandboxed: true` | `packages/claude-code/src/harness.ts:339-349`; `harness-host.test.ts:214-217` |
| Codex | `--sandbox read-only` | `--sandbox workspace-write` | `packages/codex-cli/src/harness-configuration.test.ts:295-312` |
| Cursor | Refused at preflight | `bypassPermissions` | `packages/cursor-acp/src/harness.ts:380-384`, `:432-433` |
| Run budget | 15 minutes | 2 hours | `provider-runner.ts:108-111` |

**Read in docs.** ADR 0047 states: "`read-only` means 'does not change the checkout'. It does not mean
'does not write to…'" a system, and a Workflow author can give a `read-only` Operation a Connection
and named MCP write Tools (`docs/adr/0047-an-agent-reads-and-writes-work-item-relations-with-a-tool.md:73-74`,
`:105-107`). At this commit the Tool gate code still gives only the `read` list to a `read-only` Run
(`tool-gate.ts:40-41`).

Which templates use which values (**read in source**):

| Operation | Profile | Command rules | Connection | Source |
| --- | --- | --- | --- | --- |
| Three `read-only` Operations of the issue Workflow catalog | `read-only` | None | None | `issue-workflow-catalog.ts:64-66`, `:141-143`, `:248-250` |
| Implement, Follow-up | `full` | `codingCommandRules` (8 deny globs) | `github` | `issue-workflow-catalog.ts:279-281`, `:325-327`; `stacked-command-rules.ts:1-13` |
| Stacked implement, Stacked follow-up | `full` | `stackedCommandRules` (23 deny globs) | `github` | `stacked-implement-template.ts:40-42`; `stacked-follow-up-template.ts:53-55`; `stacked-command-rules.ts:46-66` |

## 3. Environment handling

| Item | What the code does | Source |
| --- | --- | --- |
| Environment allow list, default | 15 names: `HOME`, `PATH`, `CODEX_HOME`, `XDG_CONFIG_HOME`, `XDG_DATA_HOME`, `XDG_STATE_HOME`, `USER`, `LOGNAME`, `SHELL`, `TMPDIR`, `TEMP`, `TMP`, `LANG`, `LC_ALL`, `LC_CTYPE` | `external-harness-runtime.ts:183-199` |
| Other shared lists | A Windows list, and `HTTP_PROXY`, `HTTPS_PROXY`, `NODE_EXTRA_CA_CERTS` | `external-harness-runtime.ts:201-215` |
| Claude Code list | Default, Windows, and node network lists, plus `CLAUDE_CONFIG_DIR`, `NO_PROXY`, `http_proxy`, `https_proxy` | `packages/claude-code/src/harness.ts:48-56` |
| Codex list | The default list only | `packages/codex-cli/src/harness.ts:369` |
| Cursor list | Default, Windows, and node network lists, plus `CURSOR_CONFIG_DIR`, `NODE_USE_ENV_PROXY`, `NO_PROXY` | `packages/cursor-acp/src/harness.ts:50-57` |
| How the list is applied | `passEnv` is the inherited names plus the secret names. `scrubEnv` is each other name in `process.env` of the daemon. | `external-harness-runtime-local-process.ts:24-32`, `:66-110` |
| What TanStack does with it | `commandEnv` keeps `PATH`, `HOME`, `LANG`, `LC_ALL`, `TMPDIR`, `TEMP`, `TMP`. It adds `passEnv`. It deletes `scrubEnv`. | `TS:ai-utils/src/command.ts:5`, `:33-52`; `TS:ai-sandbox-local-process/src/handle.ts:858-874` |
| Per-Run `XDG_CACHE_HOME` | A folder with prefix `cogwork-run-cache-` in the temporary folder of the daemon. The runtime assigns it to `XDG_CACHE_HOME` and removes it when the Run scope closes. A `full` Run gets it as a writable path. A `read-only` Run gets the variable but no writable path. | `external-harness-runtime-launch.ts:151-190`, `:261-265` |
| Temporary folders | `TMPDIR`, `TEMP`, and `TMP` come from the daemon. A Run gets no `TMPDIR` of its own from Cogwork. A code comment says that Claude Code gives its commands a `TMPDIR` of its own. | `external-harness-runtime.ts:193-195`; `external-harness-runtime-launch.ts:151-154` |
| Private folder for local sockets | Not found. | **ran** `rg -n 'allowUnixSockets\|allowLocalBinding\|allowAllUnixSockets' .` gives no match |
| `GH_TOKEN` | It reaches a Run only as a secret from a `github` grant. `GH_TOKEN` is not in an inherit list, so the value in the daemon environment does not reach an external Harness. | `run-access.ts:56-74`; `external-harness-runtime-workspace.ts:74-92`; tests `packages/codex-cli/src/harness-configuration.test.ts:290-316`, `packages/cursor-acp/src/harness.test.ts:172-181` |
| MCP credentials | Each gated MCP server gets one variable `COGWORK_MCP_<sha256 hex>_BEARER`. Its value is the Tool gate token of the Run, not the vendor bearer. | `external-harness-runtime-workspace.ts:36-42`; `tool-gate.ts:69-82` |
| Claude Code additions | `ENABLE_CLAUDEAI_MCP_SERVERS=false`. `MCP_TOOL_TIMEOUT` and `CLAUDE_CODE_MCP_TOOL_IDLE_TIMEOUT` are the Run budget when the Run has Tools. Ramp Router sets its own variables. | `packages/claude-code/src/harness.ts:76-81`, `:354-368` |
| `CI=true` | Not found. | **ran** `rg -n 'CI=true' .` gives no match |
| Provider runner | It passes each variable of the daemon to its commands: `passEnv: Object.keys(process.env)`. The Environment allow list does not apply. | `tools/sandbox.ts:20-24`; commit `260df1816` (2026-10-26) |
| Worktree setup | The step gets the full daemon environment (`extendEnv: true`) with `TMPDIR` replaced. | `apps/cli/src/platform-setup-sandbox.ts:175-179` |
| Secret scrub | The runtime replaces each secret value in a Run event and in a Harness error. | `external-harness-runtime-workspace.ts:137-152`; `external-harness-runtime-events.ts:83-92` |

## 4. Approvals

| Question | Fact | Source |
| --- | --- | --- |
| Can a person approve one action in a Run? | No path was found. `rg -n -i 'approval-requested\|approval_prompt\|needsApproval' apps packages` gives one match, a glossary line (`packages/claude-code/GLOSSARY.md:36`), and no match in a source file. Each Harness declares a non-interactive turn. | **ran** the search; `harness.ts:149-153`; `packages/cursor-acp/src/harness.ts:380-384` |
| What a person can approve | A Workflow action plan, between Runs: the step `cogwork.wait-for-approval` and the RPC `ApproveWorkflowPlan`. This is not an approval of a command or a Tool call. | `workflow-run-touchpoints.ts:101-157`; `packages/contracts/src/rpc.ts:274` |
| "Ask compiles to deny" in the engine | `compileForAfk = (decision) => (decision === "allow" ? "allow" : "deny")`. `gateDecision` applies it to each owned Tool call. A deny returns a result to the model. It does not stop the Run. | `tools/policy.ts:109-113`; `tools/owned-tools.ts:176-178` |
| The same rule in TanStack | `resolveApproval`: an `ask` with no client decision gives `{ decision: 'deny', needsApproval: true }`. Cogwork gives `chat()` no `approvals` value. | `TS:ai-sandbox/src/approvals.ts:56-74`; `external-harness-runtime.ts:243-256` |
| Claude Code | The adapter passes `--permission-prompt-tool` (its `approval_prompt` Tool) when a policy exists. A `read-only` Run uses `acceptEdits`, and a `full` Run uses `bypassPermissions`, in which Claude Code does not call the prompt Tool for Bash (**read in docs**, `packages/claude-code/GLOSSARY.md:36`). | `TS:ai-claude-code/src/adapters/text.ts:307-312`, `:357-359`, `:370-429`; `packages/claude-code/src/harness-host.test.ts:172-173`, `:214-217` |
| Codex | `approvalPolicy: "never"`. Each MCP server has `default_tools_approval_mode = "approve"`. | `packages/codex-cli/src/harness.ts:277-288`, `:374` |
| Cursor | `permissionMode: "bypassPermissions"`: the adapter allows each permission request that Cursor sends. | `packages/cursor-acp/src/harness.ts:432-433`; `TS:ai-acp/src/permissions.ts:25-43` |
| Interrupt store | The engine has an in-memory interrupt store for TanStack persistence. No code that makes an approval interrupt for a Run was found. | `interrupt-store.ts:33-74`; `session-store.ts:165-180`; **inference** from the search in row 1 |
| Human attach | Only Codex declares `humanAttach: "codex-cli"`. The other Harnesses declare `false`. What this permits during a Run was not read. | `packages/codex-cli/src/harness.ts:352`; `packages/claude-code/src/harness.ts:419`; `packages/cursor-acp/src/harness.ts:387`; `provider-runner.ts:184` |
