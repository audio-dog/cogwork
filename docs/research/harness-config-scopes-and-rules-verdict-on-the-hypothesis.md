## 9. Verdict on the hypothesis

> _The same set of scopes is available to every capability type, but the merge rule differs per type
> (instructions concatenate across levels; named things like MCP servers override by id)._

**Confirmed:** the merge rule does differ per type, and in the direction predicted. Instructions
concatenate (Codex `AGENTS.md`, opencode `instructions` union, Claude Code CLAUDE.md
concatenation). Named things key by id (Codex `mcp_servers`, `permissions.<profile>`,
opencode `mcp.servers`, `agents`, `commands`).

**Refuted:** the scope set is _not_ uniform across capability types.

- Codex `skills.config` and `hooks.state`: User + SessionFlags only.
- Codex skill roots: Project/User/System only; four layer kinds contribute nothing.
- Codex project layers: twelve keys removed before merging.
- Claude Code MCP scopes (local/project/user) are a different set from Claude Code settings scopes
  (managed/CLI/local/project/user).

**Complicated, in four ways the hypothesis does not model:**

1. **Union is not the only alternative to override.** Codex hooks and exec-policy rules are read
   _per raw layer and appended_ — they never enter the merged document at all. That is "append the
   sources", not "union the values".
2. **Admin policy can be a second stack rather than a top layer.** Codex `requirements.toml` composes
   separately, with its own per-field rules, and then _constrains_ — producing errors that name the
   policy source instead of silent overrides.
3. **Precedence direction is itself per-type.** opencode deliberately reverses it for
   `experimental.policies` so user-global beats repo.
4. **"Override by id" hides a second question: whole-entry or field-wise?** Codex merges MCP server
   fields across layers; Claude Code explicitly does not. Both are defensible; they are not the same
   feature, and a spec that says only "override by id" fails to distinguish them.

**(inference)** A cleaner model to design against: _a capability's resolution is a triple of (scope
set, composition operator, direction)_, where the operator is one of `override-scalar`,
`merge-by-key`, `append-sources`, `union-values`, or `constrain`. Every behaviour observed in all
three codebases fits that triple; none of them fits "one ladder, one rule".

---

# Question 2 — is there an open standard for writing "rules"?
