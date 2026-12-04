## 7. Defense in depth, and what each layer is actually for

These are not alternatives. They fail differently, which is the point.

| Layer                                                    | Stops                                                       | Fails when                                                                 |
| -------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------- |
| Engine owns PR creation                                  | the reason to reach for the tool                            | never — but it does not remove the tool                                    |
| Codex `PreToolUse` hook / Claude `PreToolUse` hook       | the tool call, including subagents and shell wrappers       | the Harness is Cursor; or the hook is not trusted — **silently**, see §8.3 |
| Codex execpolicy `forbidden` / Claude `permissions.deny` | the obvious invocations, declaratively and testably offline | complex shell scripts; absolute paths; `curl`; MCP                         |
| Scoped credential                                        | every route to `POST /pulls` at once                        | classic PATs; needs a GitHub App and a per-Run `GH_CONFIG_DIR`             |
| Network proxy MITM                                       | the HTTP request itself, whatever ran it                    | beta; Codex-only; drops `sandbox_mode`                                     |
| `stuck` ↔ PR reconciliation                              | the damage, after the fact                                  | it is a repair, not a control                                              |

**One control does the most work: the engine opens the PR.** Add the hook as the backstop, the execpolicy
rule because it costs almost nothing and is testable with `codex execpolicy check`, and the reconciliation
because the incident proved the state machine cannot currently tell "failed" from "failed with a PR open".

Two smaller fixes fall out of this research and should be taken regardless:

- Claude Code's Harness inherits `GH_TOKEN` and `GITHUB_TOKEN` (`packages/claude-code/src/harness.ts:35`).
  The other two Harnesses do not. Scrub them.
- `hardDenyCommands` (`packages/engine/src/tools/policy.ts:16`) reaches only the owned provider runner.
  Either project it into the two external Harnesses through their real mechanisms — Codex execpolicy,
  Claude `permissions.deny` / hooks — or stop claiming it as a policy.
