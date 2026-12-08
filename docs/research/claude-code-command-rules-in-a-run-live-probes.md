## Live probes

All probes ran on 2026-12-07 on macOS, with Claude Code 2.1.337 at `~/.local/bin/claude`, the version that
cogwork Runs use. Nineteen `claude -p` runs used no model credits. A second, clean run of the full kit
below gave the same decision for every command.

### Why the model is a scripted stand-in

The first probe used the signed-in account and `--model haiku`. Claude Code answered with HTTP 429:

```text
"api_error_status":429,"api_error":"usage_limit_reached", … "result":"You've hit your individual spend limit · run /usage-credits to ask your admin for a higher limit"
```

The account resets on 2027-01-01. Claude Code decides permissions in the client, before a tool runs. So
the probes replace only the model. `fake-model.mjs` is a local Messages API on `127.0.0.1`. Claude Code
reaches it through `ANTHROPIC_BASE_URL`, with a dummy `ANTHROPIC_API_KEY`. For each request that offers
the Bash tool, it answers with one Bash `tool_use` whose `command` is a command file, byte for byte. This
is better for this question than a real model: the input is exact, also for a TAB, a newline, or a
`\`-newline. The real Claude Code permission engine, Sandbox and MCP client decide everything.

### Safety

- Each probe ran in a new `mktemp -d` directory under `/tmp`, never in the cogwork checkout. Its `origin`
  is a local bare repo in the same directory, so a push that runs reaches only that repo.
- `bin/gh` is a shim that logs its argv and exits 0. `bin/` is first on `PATH`.
  `CLAUDE_CODE_SHELL=/bin/bash` keeps the shell from loading `~/.zshrc`, which changes `PATH`. The
  preflight run (r01) printed `…/bin/gh` for `command -v gh`.
- `GH_TOKEN`, `GITHUB_TOKEN` and `ANTHROPIC_AUTH_TOKEN` are unset. `GH_CONFIG_DIR` is an empty directory.
  `GIT_CONFIG_GLOBAL` is an empty file, so no global Git hook runs.
- `sandbox.network.allowedDomains` is empty, so no sandboxed command can reach GitHub.
- No destructive command ran. The `rm` and `curl … | sh` rules were probed with `echo` as the program.
- The probes needed the Cursor agent sandbox off (`required_permissions: ["all"]`), so that Claude Code's
  own Seatbelt Sandbox could start. Claude Code's Sandbox was on in each run: in r02,
  `touch ~/cc-rules-probe-sandbox-check` failed with `Operation not permitted`.

### Differences from a real Run

| A real `full` Run                                                                        | The probe                                                                             |
| :--------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------ |
| A model writes each command                                                              | `fake-model.mjs` sends each command file                                              |
| `sandbox.network.allowedDomains` lists the GitHub hosts, plus `allowMachLookup`          | Empty; no `allowMachLookup` (cogwork also omits it when the list is empty)            |
| The Sandbox can write the worktree's Git paths                                           | `sandbox.filesystem.allowWrite` lists the bare remote and the log directory           |
| `approval_prompt` is served over the HTTP tool bridge and answers with `evaluateCommand` | A stdio MCP server named `tanstack` logs each call and answers `{"behavior":"allow"}` |
| Cogwork's MCP servers in `--mcp-config`, and `permissions.allow` with `mcp__<name>`      | None                                                                                  |
| `--include-partial-messages`, `--append-system-prompt`, `--add-dir`                      | Not passed                                                                            |
| The prompt arrives on stdin                                                              | The same                                                                              |
| `Git.blockPush` sets an invalid push URL for `origin`                                    | Not set, so an allowed push runs                                                      |

None of these differences reach the permission decision for a Bash command.

- [How to run the probes again, and the setup scripts](./claude-code-command-rules-in-a-run-live-probes-setup-scripts.md)
- [The run scripts](./claude-code-command-rules-in-a-run-live-probes-run-scripts.md)
- [The settings and the transcripts](./claude-code-command-rules-in-a-run-live-probes-settings-and-transcripts.md)

### What these probes could not verify

- **What a real model writes.** The probes fix the input. They show how Claude Code decides a given
  command, not which commands a model tries.
- **The matcher code.** The Claude Code executable is a 412 MB Mach-O binary
  (`~/.local/share/claude/versions/2.1.337`). The probes did not read its JavaScript. The live decisions
  are the authority.
- **Absolute paths other than `/usr/bin/git`.** The probes did not test a path that is not the
  program's usual location, such as `./git` or `/opt/homebrew/bin/gh`.
- **Linux and WSL2.** The probes ran only on macOS Seatbelt, not bubblewrap.
- **Subagents.** No probe made a Bash call inside a Claude Code subagent. The research note
  `enforcing-engine-owned-pull-requests` (§8.1) shows that a `--settings` hook applies inside a subagent;
  this note did not test deny rules there.
- **The HTTP tool bridge.** The probe served `approval_prompt` over stdio. The tool was not called in a
  `full` Run posture, so the transport does not change the result.
