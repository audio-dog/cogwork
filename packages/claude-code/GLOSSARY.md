# Claude Code (harness adapter)

The Claude-specific [harness runner](../engine/GLOSSARY.md). It implements the engine harness contract through the installed Claude Code CLI with TanStack AI's Claude Code adapter. The engine knows nothing about Claude Code; this package knows nothing about scheduling.

## Language

**claudeCodeRunner**:
The factory that produces the Claude Code harness runner. It projects the Run Plan into the prepared checkout, starts Claude Code there, and returns native AG-UI events.
_Avoid_: Anthropic provider runner, Claude API runner

**Host login**:
Authentication owned by the Claude Code installation on the Runtime Host. Cogwork never injects an API key or auth token. The local Sandbox provider removes inherited `ANTHROPIC_API_KEY` and `ANTHROPIC_AUTH_TOKEN` values before every child process starts.
_Avoid_: Anthropic BYOK, inferred authentication

**Anthropic BYOK**:
Authentication owned by the principal through the Credential store. The runner resolves a fresh Anthropic provider key for each Run and projects it as an `ANTHROPIC_API_KEY` `SecretRef` into only the live Sandbox. The Claude adapter stays in host mode so it cannot copy ambient daemon credentials; the Sandbox receives only the explicit Run secret and removes inherited `ANTHROPIC_AUTH_TOKEN` values. A missing key fails before launch with the operator command that stores one. It never falls back to Host login.
_Avoid_: Claude Code API-key mode, ambient environment authentication, Host login fallback

**Sandbox lineage**:
The ownership boundary for an opaque Claude session handle. Resume is allowed only on the Runtime Host and in the Sandbox lineage that created the Session. The runner declares journal, takeover, and fork support for later orchestration work, but the shared runtime enables none of them.
_Avoid_: Transcript replay, cross-worktree resume

**MCP config projection**:
The Run's MCP servers travel through Claude's inline `--mcp-config` argument. The JSON holds only URLs and `${...}` environment references, so no generated MCP file can enter the driven checkout. The shared runtime resolves each bearer token onto the live Sandbox environment. A repository's own `.mcp.json` is untouched ambient state.
_Avoid_: `.mcp.json` (that name belongs to the repository), credential file, adapter patch

**Native Sandbox policy**:
Every Run starts Claude with the native Sandbox enabled and required. Native startup fails if isolation is unavailable, and commands cannot retry outside it. User, project, and local settings are excluded so merged settings cannot widen the boundary. The full profile allows sandboxed Bash; the read-only profile removes Bash and every native file-edit tool. A linked Worktree widens the boundary only to the Git paths its own commits need — its Worktree entry plus the common directory's `objects`, `refs`, `logs`, and its packed-ref files — and neither a read-only Run nor a checkout that owns its Git directory widens it at all, so a Run cannot write the shared `config`, install a hook, or disturb a sibling Worktree. Required instructions still arrive through the Harness Workspace.
_Avoid_: Ambient permission, optional Sandbox, unsandboxed retry

**Native Run access**:
The runner renders the Run access into Claude's inline `--settings` argument, so Claude Code refuses what the engine refuses. Each deny rule of the Sandbox policy, the hard-deny rules included, becomes a `permissions.deny` rule `Bash(<rule>)`. Claude applies deny rules in every permission mode and to sandboxed commands, and its `*` matches any text, as the engine's does. Claude checks a deny rule against each subcommand of a compound command, so a rule that contains a shell operator, such as `*curl*|*sh*`, may not match natively. The allowed domains go into `sandbox.network.allowedDomains`. They are an allowlist, not a restriction: in the full profile Claude's `bypassPermissions` mode lets sandboxed commands reach other hosts too, like the engine's own runtime. A `github` grant puts `GH_TOKEN` into the Sandbox environment only. An inherited `GITHUB_TOKEN` or `GH_TOKEN` never passes through. The capability profile says `exact` for commands and for network.
_Avoid_: Profile-only policy, engine-only enforcement

**Go TLS in the Sandbox**:
`gh` and other Go CLIs on macOS verify a TLS certificate through the `com.apple.trustd.agent` Mach service. Claude Code's Seatbelt profile blocks that lookup by default, so `gh` fails with `tls: failed to verify certificate: x509: OSStatus -26276`, and `curl` still succeeds. This was the unexplained `gh` failure of #1037. A Run with allowed domains gets `sandbox.network.allowMachLookup: ["com.apple.trustd.agent"]`. Claude Code renders this as the same Seatbelt rule that `sandbox.enableWeakerNetworkIsolation` adds for Go TLS, but it does not loosen the rest of the network boundary. A Run with no allowed domains does not get the lookup.
_Avoid_: `excludedCommands` (runs `gh` outside the Sandbox), `enableWeakerNetworkIsolation`

**Setup handoff**:
Readiness checks installation, supported CLI version, and the runner's explicit authentication binding independently. Host login checks `claude auth status` and gives the operator a `claude auth login` path. Anthropic BYOK checks the Credential store and gives the operator a `cogwork login key --provider anthropic` path. A failed binding never tries the other mode. An unavailable Claude Code runner does not block other registered Harnesses.
_Avoid_: Daemon startup check, provider fallback

**Stage-result interface**:
The runner passes the engine-owned root JSON Schema to Claude Code and returns one terminal `structured-output.complete` event. The executor, not this package, decodes the result before coordination changes.
_Avoid_: Text-result parser, result footer

**Terminal file diff**:
Claude emits one native whole-worktree diff at the end of a turn. The shared runtime renames it to `sandbox.file.diff` without changing its payload or metadata. The capability profile therefore says `terminal-only`, not exact change delivery.
_Avoid_: Live file watcher, exact file events

Run `pnpm --filter @cogwork/claude-code test:claude-live` only when an authenticated Claude Code CLI is available. It is the opt-in compatibility probe for fresh launch, session resume, and structured output.
