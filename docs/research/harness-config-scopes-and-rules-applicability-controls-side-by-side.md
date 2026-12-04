## 11. Applicability controls, side by side

| Control | Claude Code | Cursor | Codex | opencode | AGENTS.md spec |
|---|---|---|---|---|---|
| Always applied | default for `CLAUDE.md` and rules without `paths:` | `alwaysApply: true` ("Always included. Globs and description are ignored.") | default, only mode | default, only mode | implied, unspecified |
| Glob/path scoping | `paths:` list, brace expansion, budget of 1 000 expanded patterns / 4 MiB | `globs:` (comma-separated) | ✗ | ✗ | ✗ |
| Description-based / agent-requested | ✗ for rules; it is the SKILL.md mechanism | `alwaysApply: false` + `description` → "Agent evaluates relevance based on description" | ✗ | ✗ | ✗ |
| Manual `@rule-name` invocation | ✗ | yes (`alwaysApply: false`, no description/globs) | ✗ | ✗ | ✗ |
| Directory-scoped discovery | ancestors at launch; subdirectory `CLAUDE.md` loads on demand when Claude reads files there | nested `AGENTS.md` "combined with parent directories, with more specific instructions taking precedence" | ancestors, concatenated root→cwd | ancestors of the first matching filename | "the nearest file … the closest one takes precedence" |
| Nested rules directories | `.claude/rules/**` recursive, symlinks resolved, cycles detected | folders under `.cursor/rules/` (docs show the layout; scoping semantics for nesting not stated) | n/a | n/a | n/a |
| Exclusion | `claudeMdExcludes` globs, arrays merge across settings layers | not documented on the rules page | `skills.config` disables skills, not instruction files | env vars disable Claude-compat fallbacks | ✗ |
| Size limits | target < 200 lines; file > 4 MiB skipped | not stated | `project_doc_max_bytes`, default 32 KB, truncates mid-file | none found | ✗ |

Two asymmetries worth calling out. **Cursor's `alwaysApply: true` explicitly ignores `globs` and
`description`** — the fields are not composable, they select a mode. And **Claude Code's `paths:`
triggers on file reads, not on every tool use**, so a path-scoped rule can be absent from context for
an arbitrarily long stretch of a session, and reloads only when a matching file is read again
(including after `/compact`).
