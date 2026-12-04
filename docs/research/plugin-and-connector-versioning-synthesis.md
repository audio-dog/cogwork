## Synthesis

**Is a required version field on the bundle the norm or the exception among agent-capability systems?**

It is **an even split, and "required" turns out to be the wrong axis to judge these systems on.** Of the
four agent-capability bundle formats surveyed, two require a version and two do not:

| Bundle format                       | `version` required?                        | Anything enforce/resolve it?                                                          |
| ----------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------- |
| Claude Code `plugin.json`           | **No** — `name` is the only required field | **Yes, extensively** — resolution chain, semver dependency ranges, cache key, pinning |
| MCP Registry `server.json`          | **Yes**                                    | **Yes** — uniqueness enforced, immutable once published, drives `isLatest`            |
| OpenAI `.codex-plugin/plugin.json`  | **Yes**, semver                            | **Yes** — six validation error codes, install path segment                            |
| Cursor `plugin.json`                | **No** — `name` only                       | **No** — nothing documented consumes it                                               |
| _(baseline)_ VS Code `package.json` | **Yes**, semver                            | **Yes** — marketplace-enforced, plus `engines.vscode` compat range                    |

The split does not track capability. **Claude Code has the most sophisticated version machinery of any
system here — including the only semver dependency ranges between bundles — while making the field
itself optional.** Cursor requires nothing and enforces nothing. So "required" and "enforced" are
independent axes, and the interesting one is enforcement.

Three findings matter more than the required/optional count:

1. **The real gap is host compatibility, not bundle identity.** VS Code's `engines.vscode` is required,
   cannot be `*`, and gates which extension version each client is offered. **No agent-capability system
   surveyed has an equivalent.** Claude Code expresses host requirements as _prose plus a runtime error
   string_ ("Requires Claude Code v2.1.224 or later"), never as a manifest field. This is the single
   clearest thing agent platforms have not yet copied from the mature baseline.

2. **Where the version field is optional, an identity is still mandatory — it is just derived.** Claude
   Code falls back to the resolved git commit SHA, then a SHA-256 archive digest, then a content hash of
   command output. An unversioned Claude Code plugin is not unidentified; it is content-addressed. This is
   arguably a _better_ default than an author-supplied string, because it cannot go stale.

3. **MCP's wire-level server version is required by schema and simultaneously forbidden from mattering.**
   `Implementation.version` is non-optional in the schema, and the spec says the value "is not verified by
   the protocol… Clients **SHOULD NOT** use it to change their behavior." That is the purest example in this
   survey of a version field that is structurally required and semantically inert.

**Do any of them version individual capabilities inside the bundle independently of the bundle?**

**No. Not one.** This is the most uniform finding in the survey. Across every platform, every inner
capability — Skills, subagents, slash commands, hooks, MCP servers, tools, resources, prompts, VS Code
contribution points — carries **no version field of any kind**. Everything inside a bundle is versioned
solely by its parent.

The three things that look like exceptions are not:

- **OpenAI widget resource URIs** (`ui://project-board/v1.html`) version independently, but that is a
  _naming convention in a string_, not a schema field. OpenAI's own examples mostly do not follow it.
- **VS Code's runtime `McpServerDefinition.version`** is optional, opaque, never range-matched, and exists
  only to prompt "tools changed, refresh?" — a cache-invalidation token, not a contract.
- **Config-schema discriminators** — Cursor's `hooks.json` `"version": 1`, VS Code's `tasks.json`
  `"version": "2.0.0"`, MCPB's `manifest_version` — version the _file format_, not the capability.

That a 10-year-old, 38-contribution-point ecosystem still versions exactly one level deep is worth
weighing before adding version fields to inner capabilities: the mature baseline deliberately did not.

---
