## 10. Inventory: what each tool reads, and from where

| Tool | Always-on instruction files | Modular rules dir | Applicability metadata | Lazily-loaded instructions |
|---|---|---|---|---|
| **Claude Code** | managed policy `CLAUDE.md` (`/Library/Application Support/ClaudeCode/`, `/etc/claude-code/`, `C:\Program Files\ClaudeCode\`) → `~/.claude/CLAUDE.md` → `./CLAUDE.md` or `./.claude/CLAUDE.md` (all ancestors) → `./CLAUDE.local.md`; `@path` imports, max 4 hops | `.claude/rules/**/*.md`, `~/.claude/rules/` | **`paths:` glob frontmatter** on rules; nothing on `CLAUDE.md` | `.claude/skills/*/SKILL.md` |
| **Cursor** | `AGENTS.md` in root and subdirectories | `.cursor/rules/**/*.mdc`, `~/.cursor/rules`, team rules from the dashboard | **`alwaysApply`, `globs`, `description`** | `.cursor/skills` |
| **Codex** | `~/.codex/AGENTS.override.md` or `~/.codex/AGENTS.md`; then every `AGENTS.override.md`/`AGENTS.md` from project root to cwd; `project_doc_fallback_filenames` adds names | none | **none** | `.codex/skills/*/SKILL.md` (+ optional `SKILL.json`) |
| **opencode** | one global (`~/.config/opencode/AGENTS.md`, else `~/.claude/CLAUDE.md`); then all ancestors of the first matching of `AGENTS.md`/`CLAUDE.md`/`CONTEXT.md`; plus `instructions[]` globs and URLs from config | `instructions[]` is the closest thing | **none** on instruction files | `.opencode/skills/*/SKILL.md`, plus `.claude/skills/` and `.agents/skills/` |
| **AGENTS.md convention** | `AGENTS.md` at repo root, nested files in monorepos | n/a | **none** | n/a |

Sources: <https://code.claude.com/docs/en/memory>; <https://cursor.com/docs/context/rules>;
`.repos/codex/codex-rs/core/src/agents_md.rs:1-16` and
<https://learn.chatgpt.com/docs/agent-configuration/agents-md>;
`.repos/opencode/packages/opencode/src/session/instruction.ts:60-168` and
`.repos/opencode/packages/web/src/content/docs/rules.mdx`; <https://agents.md/>.
