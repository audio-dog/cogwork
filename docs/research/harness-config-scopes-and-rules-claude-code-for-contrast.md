## 7. Claude Code, for contrast (docs only)

Worth recording because it is the closest system to cogwork and it disagrees with Codex on the one
question that matters most for MCP.

Settings precedence, highest first (<https://code.claude.com/docs/en/settings>): managed settings →
command-line `--settings` → `.claude/settings.local.json` → `.claude/settings.json` →
`~/.claude/settings.json`. And critically:

> **Lists merge instead of overriding.** When you set the same list key, such as `permissions.allow`,
> in more than one file, Claude Code combines the lists instead of picking one.

with two named exceptions (`fallbackModel` takes the whole value from the highest file because
position is meaningful; `availableModels` is replaced outright by the top managed source). Permission
rules then resolve **by rule kind, not by scope** — "an `allow` rule there doesn't outrank an `ask`
rule from a project or managed file".

But MCP servers use a _different_ scope set (local / project / user, in
`~/.claude.json` and `.mcp.json`) and a _different_ rule
(<https://code.claude.com/docs/en/mcp>):

> When the same server is defined in more than one place, Claude Code connects to it once, using the
> definition from the highest-precedence source. **The entire server entry from that source is used;
> fields are not merged across scopes.**

So Claude Code: lists union, named MCP servers replace whole. Codex: lists replace, named MCP servers
merge field-by-field. **The two most prominent harnesses have opposite answers on both halves.**
