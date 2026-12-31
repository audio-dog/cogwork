# Claude Code (harness adapter)

The Claude-specific [harness runner](../engine/GLOSSARY.md). It implements the engine harness contract through the installed Claude Code CLI with TanStack AI's Claude Code adapter. The engine knows nothing about Claude Code; this package knows nothing about scheduling.

## Language

**claudeCodeRunner**:
The factory that produces the Claude Code harness runner. It projects the Run Plan into the prepared checkout, starts Claude Code there, and returns native AG-UI events.
_Avoid_: Anthropic provider runner, Claude API runner

**Host login**:
Authentication owned by the Claude Code installation on the Runtime Host. Cogwork never injects an API key or auth token. The local Sandbox provider removes inherited `ANTHROPIC_API_KEY` and `ANTHROPIC_AUTH_TOKEN` values before every child process starts.
_Avoid_: Anthropic BYOK, inferred authentication
_Note (2026-12-16)_: ADR [0069](../../docs/adr/0069-a-harness-has-one-or-more-accounts-and-a-usage-limit-is-a-state-of-an-account.md) keeps Host login as the default: it is the first **Harness account** of Claude Code. Each other account has a folder that Cogwork makes, with its own sign-in. This entry describes the code on `main` and changes with the build.

**Anthropic BYOK**:
Authentication owned by the principal through the Credential store. The runner resolves a fresh Anthropic provider key for each Run and projects it as an `ANTHROPIC_API_KEY` `SecretRef` into only the live Sandbox. The Claude adapter stays in host mode so it cannot copy ambient daemon credentials; the Sandbox receives only the explicit Run secret and removes inherited `ANTHROPIC_AUTH_TOKEN` values. A missing key fails before launch with the operator command that stores one. It never falls back to Host login.
_Avoid_: Claude Code API-key mode, ambient environment authentication, Host login fallback

**Ramp Router**:
Authentication through Ramp's LLM gateway, owned by the principal through the Credential store. The daemon registers it as a second Claude Code runner, `claude-ramp-router`, beside the host-login runner `claude`, so each Operation selects it by its Harness. The runner resolves a fresh Ramp Router provider key for each Run and projects it as an `ANTHROPIC_AUTH_TOKEN` `SecretRef`. The child environment points Claude Code at `https://api.router.com`, Router's Anthropic Messages endpoint. Its Harness option catalog adds the `org/` models of Router to the Claude models; the catalog of `claude` does not have them. The engine sees a `byok` binding. The person's own Router setup in `~/.claude/settings.json` has no effect, because the runner loads no settings files. A missing key fails before launch with `cogwork login key --provider ramp-router`, and a key that Router rejects (`Failed to authenticate. API Error: 401`) fails the Run as a credential failure with the same command. It never falls back to Host login.
_Avoid_: Router mode in the `claude` runner, OpenRouter (a different provider), gateway fallback

**Sandbox lineage**:
The ownership boundary for an opaque Claude session handle. Resume is allowed only on the Runtime Host and in the Sandbox lineage that created the Session. The runner declares journal, takeover, and fork support for later orchestration work, but the shared runtime enables none of them.
_Avoid_: Transcript replay, cross-worktree resume

**MCP config projection**:
The Run's MCP servers travel through Claude's inline `--mcp-config` argument. The JSON holds only URLs and `${...}` environment references, so no generated MCP file can enter the driven checkout. The shared runtime resolves each bearer token onto the live Sandbox environment. Claude loads only these servers: `--strict-mcp-config` drops every other MCP configuration, and `ENABLE_CLAUDEAI_MCP_SERVERS=false` drops the person's claude.ai connectors. A repository's own `.mcp.json` stays untouched.
_Avoid_: `.mcp.json` (that name belongs to the repository), credential file, adapter patch

**Native Sandbox policy**:
A `read-only` Run starts Claude with the native Sandbox enabled and required. Native startup fails if isolation is unavailable, and commands cannot retry outside it. The read-only profile also removes Bash and every native file-edit tool. The settings deny `ANTHROPIC_API_KEY` and `ANTHROPIC_AUTH_TOKEN` to sandboxed commands. A `full` Run has no native Sandbox (ADR [0052](../../docs/adr/0052-a-thread-has-one-permission-mode-and-each-harness-enforces-it.md)). Its Bash commands can do what the person can do: they write outside the Worktree, reach each host, and read the environment of the Run, the model key included. The deny rules of **Native Run access** still apply. The cause is Electron: it registers a Mach service at its start, Claude Code's Seatbelt profile refuses `mach-register`, and no setting permits it. A `full` Run thus could not run the desktop app or a Scenario. User, project, and local settings are excluded in each profile. Required instructions still arrive through the Harness Workspace.
_Avoid_: Unsandboxed retry

**Native Run access**:
The runner renders the Run access into Claude's inline `--settings` argument. Then Claude Code itself refuses what the engine refuses. Each deny rule of the Sandbox policy becomes a `permissions.deny` rule `Bash(<rule>)`. This includes the hard-deny rules. Claude applies deny rules in every permission mode and to sandboxed commands. Claude Code's own matcher decides these rules; `evaluateCommand` does not. Claude Code 2.1.337 splits a command at `&&`, `||`, `;`, `|` and newlines. It checks each part and the full command. It changes a run of whitespace into one space, removes `env` and leading variable assignments, and checks the command inside `$(…)`. A `*` matches any text, also text with a newline. A rule for `git` also matches `/usr/bin/git`. A `git push` rule does not match `git -C . push`; the rule `*git -* push*` exists for that form. Thus the native rules deny each command that #1554 lists, also `curl … |` + newline + `sh`. Claude Code does not look into `bash -c '…'` or into a heredoc that goes to a shell, but a rule that starts with `*` still matches `bash -c '…'` through the full command. Claude Code denies more command forms than the engine does, so the two decisions are not the same. For this reason the capability profile says `profile-only` for commands, not `exact`. A `full` Run starts Claude Code in `bypassPermissions` mode, so Claude Code never calls the `approval_prompt` tool of `@tanstack/ai-claude-code` for a Bash command, and it checks the deny rules before that tool in every mode. See [the research note on #1652](https://github.com/audio-dog/cogwork/issues/1652#issuecomment-7500525694). The allowed domains and the hosts of the MCP servers of the Run go into `sandbox.network.allowedDomains` of a `read-only` Run. A `full` Run has no network limit, so the capability profile says `profile-only` for network. A `github` grant puts `GH_TOKEN` into the environment of the Run. An inherited `GITHUB_TOKEN` or `GH_TOKEN` never passes through.
_Avoid_: Engine-only enforcement

**Setup handoff**:
Readiness checks installation, supported CLI version, and the runner's explicit authentication binding independently. Host login checks `claude auth status` and gives the operator a `claude auth login` path. Anthropic BYOK checks the Credential store and gives the operator a `cogwork login key --provider anthropic` path. Ramp Router checks the Credential store and gives the operator a `cogwork login key --provider ramp-router` path. A failed binding never tries the other mode. An unavailable Claude Code runner does not block other registered Harnesses.
_Avoid_: Daemon startup check, provider fallback

**Stage-result interface**:
The runner passes the engine-owned root JSON Schema to Claude Code and returns one terminal `structured-output.complete` event. The executor, not this package, decodes the result before coordination changes.
_Avoid_: Text-result parser, result footer

**Terminal file diff**:
Claude emits one native whole-worktree diff at the end of a turn. The shared runtime renames it to `sandbox.file.diff` without changing its payload or metadata. The capability profile therefore says `terminal-only`, not exact change delivery.
_Avoid_: Live file watcher, exact file events

Run `pnpm --filter @cogwork/claude-code test:claude-live` only when an authenticated Claude Code CLI is available. It is the opt-in compatibility probe for fresh launch, session resume, and structured output.
