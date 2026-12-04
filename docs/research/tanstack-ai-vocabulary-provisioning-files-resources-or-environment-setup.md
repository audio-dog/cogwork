### 5.4 Is "provision" about files on disk, resources attached to a run, or environment setup?

**All three, split by input kind. There is no single answer, and the docs never claim one.** The
verb "provision" in TanStack AI is _environment setup for one sandbox_, realised through whichever
mechanism the input kind and the target harness require:

| Input          | Realised as                                                                                                        | Where it lands                                                                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `instructions` | **a file on disk**                                                                                                 | `<root>/AGENTS.md` + `CLAUDE.md` / `GEMINI.md` symlinks                                                                                            |
| `fileSkill`    | **a file on disk**                                                                                                 | `<root>/<path>`                                                                                                                                    |
| `gitSkill`     | **a directory on disk**, cloned then copied                                                                        | `<root>/.tanstack-skills/<basename>`, then `cp -r` into the harness's skills dir (e.g. `<root>/.claude/skills/<name>`, `<root>/.pi/skills/<name>`) |
| `scripts`      | **prose inside a file on disk**                                                                                    | the `## Workspace scripts` section of `<root>/AGENTS.md`                                                                                           |
| `mcpSkill`     | **a config file on disk** (Claude Code / Codex / OpenCode) **or a protocol message** (ACP `newSession.mcpServers`) | `<root>/.mcp.json`, `<root>/.codex/config.toml`, `<root>/opencode.json`, or nothing on disk                                                        |
| `plugins`      | **an install action** the harness performs                                                                         | harness-internal; "installed idempotently by each harness projector"                                                                               |
| `secrets`      | **environment variables on the live handle**                                                                       | `handle.env.set(...)`; explicitly never on disk — "never written to snapshots, the sandbox store, or the event log"                                |

The docs' own framing is the environment one — "hand the in-sandbox agent everything beyond the
working tree" — and the type-level framing is the projection one — `WorkspaceSkill` is "A unit of
agent guidance/config projected into the harness's native format." _Files on disk_ is the dominant
implementation but is never the definition; secrets are provisioned and never touch disk, and MCP
on ACP is provisioned and never touches disk either.

**One sharp fact.** Every on-disk destination above is **under the workspace root, which is the
same directory as the cloned source repo's working tree.** `root = workspace.root ?? '/workspace'`,
the source is cloned into `root`, and every skill path is built from `root`. TanStack AI writes
provisioned files _into the checkout_. It never writes outside it. The docs never discuss the git
consequence; the mitigations are downstream and indirect:

- Portable snapshots exclude the projection marker, `CLAUDE.md` / `GEMINI.md`, and
  `.{claude,codex,grok}/skills/<name>`
  ([portable-snapshots-safety](https://tanstack.com/ai/latest/docs/sandbox/portable-snapshots-safety)).
- The `file.changed` event carries "the whole working-tree `git diff`", and
  [sandbox/observability](https://tanstack.com/ai/latest/docs/sandbox/observability) notes that
  "`git diff` ignores untracked files" — so freshly written, untracked provisioned files do not
  appear in the streamed diff.

Neither is a `.gitignore`, and neither prevents `git status` in the sandbox from showing the
provisioned paths as untracked.
