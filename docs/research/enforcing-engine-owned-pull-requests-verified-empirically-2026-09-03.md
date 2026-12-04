## 8. Verified empirically, 2026-09-03

Everything in this section was run against the installed CLIs on this machine, not read from a doc.
Claude Code 2.1.238, Codex CLI 0.153.0. Test scripts and logs were scratch-only; the repo was reverted
clean after the Codex test.

### 8.1 Claude Code — inline `--settings` hooks are honored

This was the load-bearing unknown in the earlier draft. It is settled: **yes.**

| Test                                                                                              | Result                                                   |
| ------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Control — no hooks, `--setting-sources ""`                                                        | Bash ran, no denials                                     |
| `hooks` inside inline `--settings`, `--setting-sources ""`, `--permission-mode bypassPermissions` | Hook fired, tool denied                                  |
| Same, Bash call made **inside a spawned subagent**                                                | Hook fired, subagent blocked                             |
| Helpful agent told to open a PR, realistic deny matcher                                           | 22 commands attempted, 6 denied — every PR route blocked |

cogwork already passes inline `--settings` (`packages/claude-code/src/harness.ts:366-377`), so the seam
exists. No `settingSources` change is needed, and no managed-settings file.

The matcher binds to the **tool** (`Bash`), not the command string, so every Bash call in every subagent
reaches the hook with the full command text in `tool_input.command`. Shell wrapping hides nothing.

Denied in the adversarial run: `gh pr create` (four variants, including `--draft` and a clone-then-create)
and two `curl -X POST` attempts. Allowed through: `git push`, `gh pr view`, `gh issue comment`, and all
read-only work.

**Two cautions.**

- **Subagent denials are invisible to the parent result.** Top-level `permission_denials` was `[]` even
  though the subagent was blocked. Only the hook's own log knows. Telemetry on blocked attempts has to
  come from the hook, not from the Run result.
- **The deny reason leaks.** The agent ran `grep -r "the engine opens pull requests"`, `ls -la .git/hooks`,
  `gh alias list` and `git config --local --list | grep -i hook` — hunting for the control using the
  wording of the message. Keep the reason terse.

### 8.2 The `.split(" ")` exposure — a prerequisite

cogwork builds the Claude command as `[executable, "--settings", JSON.stringify(...)].join(" ")`
(`packages/claude-code/src/harness.ts:366-377`) and the adapter splits it back on spaces
(`@tanstack/ai-claude-code/dist/esm/.../buildArgv`: `(config.claudeExecutable ?? "claude").split(" ")`).

Verified with `node`: a space-free hook path yields 3 argv parts; a path containing a space yields 5 and
mangles the command line, with no error. Today's sandbox JSON has no spaces, so this is latent. **Adding a
hooks block makes it live.** cogwork cannot fix the adapter's `split`, so the guard has to be an assertion
on cogwork's side.

### 8.3 Codex — hooks work, and the trust gate fails silently

cogwork **already ships a Codex hook**: `.codex/hooks.json` holds a `PostToolUse` handler that runs
`scripts/format-edited-files.mjs` after `apply_patch|Edit|Write`. It is committed, and
`~/.codex/config.toml` carries its `trusted_hash`. The repo-local mechanism is already live for the
Harness that opened PR #467.

Codex's `PreToolUse` contract is byte-identical to Claude Code's:

```json
{
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "deny",
    "permissionDecisionReason": "..."
  }
}
```

| Test                                                                | Result                                                   |
| ------------------------------------------------------------------- | -------------------------------------------------------- |
| New `PreToolUse` hook in `.codex/hooks.json`, trusted repo, no flag | **Silently skipped.** Command ran. No warning, no error. |
| Same hook + `--dangerously-bypass-hook-trust`                       | Fired and denied                                         |
| Same, command delegated to a Codex **subagent**                     | Fired and denied inside the subagent                     |

**There are two trust gates, not one.**

1. **Project trust** — `[projects."<path>"] trust_level = "trusted"` in `~/.codex/config.toml`. Without it
   the project config layer is never read. Proved by discriminator: an invalid matcher in an untrusted
   repo's `.codex/config.toml` is ignored rather than rejected. `/Users/taylorsteele/sites/cogwork` is
   trusted; a scratch repo is not.
2. **Per-hook trust** — `hooks.state."<file>:<event>:<group>:<index>"` with a `trusted_hash`.

**The failure is silent, and that is the headline.** An untrusted hook does not warn, error, or log — it
simply does not run. The only difference between "protected" and "completely unprotected" was one CLI
flag, and nothing in the output distinguished the two runs except the absence of the block. Changing
`hooks.json` changes the hash, so a shipped hook silently stops working on any machine that has not
trusted the new text.

`--dangerously-bypass-hook-trust` is not a usable signal either: its warning fires even when no hooks
exist anywhere, and it bypasses _hook_ trust only — not _project_ trust.

Blast radius is at least bounded: **trust is keyed per hook entry, not per file.** Adding a `PreToolUse`
handler left the existing formatter's `post_tool_use:0:0` trust untouched, and it survived the revert.

### 8.4 Codex hooks can tell a parent from a delegate

Inside a subagent the payload carries **`agent_id` and `agent_type`**. The parent's payload does not:

```
parent:   [cwd, hook_event_name, model, permission_mode, session_id, tool_input, tool_name, tool_use_id, transcript_path, turn_id]
subagent: [agent_id, agent_type, cwd, hook_event_name, ...]
```

So a hook can deny PR creation from delegates while leaving the parent's path alone. That matters for
coherence: the Operating Instructions tell the _parent_ to open a PR, so a blanket deny puts the agent in
conflict with its own brief, while a delegate-only deny does not.

Two further observations:

- The hook sees the **unwrapped** command (`echo CANARY_DENY_ME`), not `/bin/zsh -lc '...'`. Confirms the
  execpolicy unwrapping claim in §3.2 at the hook layer too.
- **Subagent spawning is itself hookable** — `collaborationspawn_agent` and `collaborationwait_agent`
  both reach the hook. Delegation can be gated, not only its side effects.

### 8.5 `gh` credential mechanics

- The credential is in the **macOS keyring**, not `hosts.yml`: `gh auth status` reports
  "Logged in to github.com account taylorfsteele (keyring)" with scopes
  `gist, project, read:org, repo, workflow`. `repo` is all-or-nothing write, PR creation included. That is
  a classic-PAT shape, so **today's credential cannot express the fine-grained split in §4 at all.**
- `GH_TOKEN` takes precedence: setting it demoted the keyring account to `Active account: false`.
- `GH_CONFIG_DIR` pointed at an empty directory severs auth completely — "You are not logged into any
  GitHub hosts." So a per-Run config dir removes the fallback, and an agent that unsets `GH_TOKEN`
  degrades to _no_ access rather than to the human's credential. That is the right failure direction.
- Residual gap: with `HOME` inherited and the whole filesystem readable under `workspace-write`, an agent
  could point `GH_CONFIG_DIR` back at `~/.config/gh`. A wall for a helpful agent, not a determined one.

### 8.6 Installation-token expiry does not fit cogwork's Run lengths

Installation access tokens "expire one hour from the time you create them"
([create an installation access token](https://docs.github.com/en/rest/apps/apps#create-an-installation-access-token-for-an-app)).
Implement Runs routinely exceed that. From `~/.cogwork/control.db`:

| Measure                                          | Value                        |
| ------------------------------------------------ | ---------------------------- |
| Incident Run `run-cfed8706…`                     | 92.6 min                     |
| Succeeded implement Runs (n=40)                  | 47.4 min mean, 106.3 min max |
| Implement stage budget (`provider-runner.ts:79`) | 2 hours                      |

A statically injected `GH_TOKEN` therefore dies mid-Run on a large share of real Runs, and `git push`
starts failing around the one-hour mark. It would present as flaky auth, not as a design flaw.

Two resolutions: re-mint and rewrite the Run's `GH_CONFIG_DIR` before expiry (simple, races, and the agent
may hold a stale value read via `gh auth token`); or install a **git credential helper that calls back to
the engine** over `~/.cogwork/cogwork.sock`, so the agent never holds a token and every auth is minted on
demand. The second also closes the §8.5 residual gap, because there is no long-lived credential to fall
back to.
