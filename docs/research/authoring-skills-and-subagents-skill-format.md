## 3. Skill format

### Frontmatter

Source: [frontmatter reference](https://code.claude.com/docs/en/skills#frontmatter-reference). "All fields are
optional. Only `description` is recommended." Booleans accept `yes`/`no`/`on`/`off`/`1`/`0` since v2.1.218.

| Field                        | Honored where                         | Notes                                                                                                                                                                                             |
| ---------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                       | Spec + Claude Code                    | In personal/project skills it is only the **display label**; the command name comes from the directory. In plugin skills it sets the last command segment                                         |
| `description`                | Spec + Claude Code                    | Falls back to the first paragraph of the body                                                                                                                                                     |
| `license`                    | Spec + Claude Code                    | "Claude Code accepts the field but doesn't act on it"                                                                                                                                             |
| `compatibility`              | Spec + Claude Code                    | Max 500 chars; accepted but not acted on by Claude Code                                                                                                                                           |
| `metadata`                   | Spec + Claude Code                    | Free-form map; Claude Code drops a non-map value                                                                                                                                                  |
| `allowed-tools`              | Spec (experimental) + Claude Code CLI | **Not** honored for project/personal skills in SDK sessions — use the `allowedTools` option instead ([SDK skills](https://code.claude.com/docs/en/agent-sdk/skills#pre-approve-tools-for-skills)) |
| `when_to_use`                | Claude Code only                      | Appended to `description` in the listing                                                                                                                                                          |
| `argument-hint`, `arguments` | Claude Code only                      | Autocomplete hint; named positional args for `$name` substitution                                                                                                                                 |
| `disable-model-invocation`   | Claude Code only                      | Only you can invoke. Also blocks preloading into subagents and scheduled-task firing (v2.1.196+)                                                                                                  |
| `user-invocable`             | Claude Code only                      | `false` = only Claude can invoke                                                                                                                                                                  |
| `disallowed-tools`           | Claude Code only                      | Removes tools while the skill is active; clears at your next message                                                                                                                              |
| `model`, `effort`            | Claude Code only                      | Apply for the rest of the current turn; not saved to settings                                                                                                                                     |
| `context`                    | Claude Code only                      | `fork` runs the skill in a subagent                                                                                                                                                               |
| `agent`                      | Claude Code only                      | Which subagent type when `context: fork`; defaults to `general-purpose`                                                                                                                           |
| `background`                 | Claude Code only                      | Only with `context: fork`; default `true` (v2.1.218+)                                                                                                                                             |
| `hooks`                      | Claude Code only                      | Registered on invoke, kept for the session                                                                                                                                                        |
| `paths`                      | Claude Code only                      | Globs limiting auto-activation                                                                                                                                                                    |
| `shell`                      | Claude Code only                      | `bash` (default) or `powershell` for `!` injection                                                                                                                                                |

**Claude Code-specific vs portable.** claude.ai uploads, the Skills API, and `package_skill.py` accept only the
six spec fields — `name`, `description`, `license`, `compatibility`, `metadata`, `allowed-tools` — and fail
hard on anything else: `Unexpected key(s) in SKILL.md frontmatter: argument-hint. Allowed properties are:
allowed-tools, compatibility, description, license, metadata, name`
([using skill frontmatter outside Claude Code](https://code.claude.com/docs/en/skills#using-skill-frontmatter-outside-claude-code)).

Note `model` is **not** a spec field and is not honored outside Claude Code.

### Limits

| Limit              | Value                                                                                                                       | Source                                                                                                                            |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `name`             | 1–64 chars, lowercase alphanumeric + hyphens, no leading/trailing/consecutive hyphens, must match the parent directory name | [spec](https://agentskills.io/specification)                                                                                      |
| `description`      | 1–1024 chars, non-empty                                                                                                     | [spec](https://agentskills.io/specification)                                                                                      |
| Listing truncation | "the combined `description` and `when_to_use` text is truncated at 1,536 characters in the skill listing"                   | [frontmatter reference](https://code.claude.com/docs/en/skills#frontmatter-reference)                                             |
| API `name`         | Max 64 chars; no XML tags; reserved words "anthropic"/"claude" rejected                                                     | [Skills API guide](https://platform.claude.com/docs/en/api/skills-guide)                                                          |
| API `display_name` | Optional, max 255 chars                                                                                                     | [Skills API guide](https://platform.claude.com/docs/en/api/skills-guide)                                                          |
| API upload         | Under 30 MB uncompressed; `SKILL.md` at the upload root                                                                     | [Skills API guide](https://platform.claude.com/docs/en/api/skills-guide)                                                          |
| API per request    | Up to 20 skills via `container.skills`; requires the code execution tool                                                    | [Skills API guide](https://platform.claude.com/docs/en/api/skills-guide)                                                          |
| Body length        | "Keep `SKILL.md` under 500 lines" (both Claude Code and the spec)                                                           | [add supporting files](https://code.claude.com/docs/en/skills#add-supporting-files), [spec](https://agentskills.io/specification) |

### Progressive disclosure

The [spec](https://agentskills.io/specification) gives three levels with budgets:

1. **Metadata** (~100 tokens): `name` + `description` loaded at startup for all skills.
2. **Instructions** (< 5000 tokens recommended): the full `SKILL.md` body, loaded on activation.
3. **Resources** (as needed): files under `scripts/`, `references/`, `assets/`.

Conventions: relative paths from the skill root; "Keep file references one level deep from `SKILL.md`. Avoid
deeply nested reference chains." The engineering post frames the payoff as "the amount of context that can be
bundled into a skill is effectively unbounded"
([Equipping agents for the real world with Agent Skills](https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills)).

### Locations and precedence

| Location   | Path                                                                 |
| ---------- | -------------------------------------------------------------------- |
| Enterprise | [managed settings](https://code.claude.com/docs/en/managed-settings) |
| Personal   | `~/.claude/skills/<skill-name>/SKILL.md`                             |
| Project    | `.claude/skills/<skill-name>/SKILL.md`                               |
| Plugin     | `<plugin>/skills/<skill-name>/SKILL.md`                              |

"Across levels, enterprise overrides personal, and personal overrides project." **This inverts the subagent
ordering** — for subagents, project beats personal; for skills, personal beats project
([where skills live](https://code.claude.com/docs/en/skills#where-skills-live)). Plugin skills are namespaced
`plugin-name:skill-name` and cannot conflict. A skill beats a same-named `.claude/commands/` file, and any
local skill beats a claude.ai-synced one. Nested `.claude/skills/` below the working directory load lazily —
"the first time Claude reads or edits a file inside that subdirectory" — and appear under a directory-qualified
name such as `apps/web:deploy`.

### Content lifecycle — the part that bites multi-round skills

From [skill content lifecycle](https://code.claude.com/docs/en/skills#skill-content-lifecycle):

- "the rendered `SKILL.md` content enters the conversation as a single message and stays there for the rest of
  the session... **Claude Code does not re-read the skill file on later turns, so write guidance that should
  apply throughout a task as standing instructions rather than one-time steps.**"
- Re-invoking with identical rendered content adds a short "already loaded" note instead of a second copy.
- After auto-compaction, the most recent invocation of each skill is re-attached, keeping the first 5,000
  tokens each, against a combined 25,000-token budget across all re-attached skills.
- `allowed-tools` "grants permission for the listed tools during the turn that invokes the skill... The grant
  clears when you send your next message." For an interview loop, every human answer ends the grant. Use
  permission settings for anything that must survive the loop.
