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
Every Run starts Claude with the native Sandbox enabled and required. Native startup fails if isolation is unavailable, and commands cannot retry outside it. User, project, and local settings are excluded so merged settings cannot widen the boundary. The full profile allows sandboxed Bash; the read-only profile removes Bash and every native file-edit tool. The settings deny `ANTHROPIC_API_KEY` and `ANTHROPIC_AUTH_TOKEN` to sandboxed commands, so a command that the agent runs cannot read the Run's model key. A linked Worktree widens the boundary only to the Git paths its own commits need — its Worktree entry plus the common directory's `objects`, `refs`, `logs`, and its packed-ref files — and neither a read-only Run nor a checkout that owns its Git directory widens it at all, so a Run cannot write the shared `config`, install a hook, or disturb a sibling Worktree. Required instructions still arrive through the Harness Workspace.
_Avoid_: Ambient permission, optional Sandbox, unsandboxed retry

**Native Run access**:
The runner renders the Run access into Claude's inline `--settings` argument. Then Claude Code itself refuses what the engine refuses. Each deny rule of the Sandbox policy becomes a `permissions.deny` rule `Bash(<rule>)`. This includes the hard-deny rules. Claude applies deny rules in every permission mode and to sandboxed commands. Claude Code's own matcher decides these rules; `evaluateCommand` does not. Claude Code 2.1.337 splits a command at `&&`, `||`, `;`, `|` and newlines. It checks each part and the full command. It changes a run of whitespace into one space, removes `env` and leading variable assignments, and checks the command inside `$(…)`. A `*` matches any text, also text with a newline. A rule for `git` also matches `/usr/bin/git`. A `git push` rule does not match `git -C . push`; the rule `*git -* push*` exists for that form. Thus the native rules deny each command that #1554 lists, also `curl … |` + newline + `sh`. Claude Code does not look into `bash -c '…'` or into a heredoc that goes to a shell, but a rule that starts with `*` still matches `bash -c '…'` through the full command. Claude Code denies more command forms than the engine does, so the two decisions are not the same. For this reason the capability profile says `profile-only` for commands, not `exact`. A `full` Run starts Claude Code in `bypassPermissions` mode, so Claude Code never calls the `approval_prompt` tool of `@tanstack/ai-claude-code` for a Bash command, and it checks the deny rules before that tool in every mode. See [the research note on #1652](https://github.com/audio-dog/cogwork/issues/1652#issuecomment-7500525694). The allowed domains go into `sandbox.network.allowedDomains`. Claude Code lets sandboxed commands reach these hosts without a prompt. In the full profile, Claude's `bypassPermissions` mode also lets them reach other hosts, as the engine's own runtime does. The capability profile says `exact` for network. A `github` grant puts `GH_TOKEN` into the Sandbox environment. An inherited `GITHUB_TOKEN` or `GH_TOKEN` never passes through.
_Avoid_: Engine-only enforcement

**Go TLS in the Sandbox**:
On macOS, `gh` and other Go CLIs verify a TLS certificate through the `com.apple.trustd.agent` Mach service. Claude Code's Seatbelt profile blocks that lookup by default. Then `gh` fails with `tls: failed to verify certificate: x509: OSStatus -26276`, and `curl` still succeeds. This is the cause of the unexplained `gh` failure in #1037. A Run with allowed domains gets `sandbox.network.allowMachLookup: ["com.apple.trustd.agent"]`. Claude Code renders it as the same Seatbelt rule that `sandbox.enableWeakerNetworkIsolation` adds for Go TLS. The lookup is a path out of the Sandbox: trustd runs outside it and fetches the URLs in a certificate it checks, and the domain list does not cover those fetches. Only a Run with allowed domains gets the lookup, because such a Run needs `gh`.
_Avoid_: `excludedCommands` (it runs `gh` outside the Sandbox), `enableWeakerNetworkIsolation`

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
