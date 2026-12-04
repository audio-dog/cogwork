## 1. Claude Code plugins

### (a)/(b) Version field: exists, optional

`plugin.json` has exactly one required field. From the
[plugins reference](https://code.claude.com/docs/en/plugins-reference):

> If you include a manifest, `name` is the only required field.

`version` is optional, and the docs describe it as a _pin_, not a label:

> Optional. Semantic version. Setting this pins the plugin to that version string, so users only receive
> updates when you bump it, except for a `command` source. If also set in the marketplace entry,
> `plugin.json` wins.

The marketplace manifest carries `version` in two places, both optional: a top-level "Marketplace manifest
version", and a `version` on each plugin entry
([plugin marketplaces](https://code.claude.com/docs/en/plugin-marketplaces)). Setting both is discouraged
— "Claude Code always uses the `plugin.json` value without warning, so a stale manifest version can mask a
version you set in `marketplace.json`."

### (c) Enforcement: the most developed of any system surveyed

**Resolution chain.** From
[Version management](https://code.claude.com/docs/en/plugins-reference#version-management), the version is
resolved from the first of these that is set:

1. `version` in `plugin.json`
2. `version` in the marketplace entry
3. the git commit SHA, for `github`, `url`, `git-subdir`, and relative-path sources
4. the SHA-256 digest, for `archive` sources (first 12 characters)
5. `unknown`, for `npm` sources or local dirs outside a git repo

`command` sources always append a 12-character content hash, and ignore the marketplace entry's version.

**Update detection.** "Claude Code uses the plugin's version as the cache key that determines whether an
update is available… Claude Code computes the current version and skips the update if it matches what's
already installed." The cache path is literally versioned:
`cache/<marketplace>/<plugin>/<version>/`. Auto-update is off by default for non-Anthropic marketplaces.

**Semver dependency ranges — unique to Claude Code among these platforms.** From
[Constrain plugin dependency versions](https://code.claude.com/docs/en/plugin-dependencies), a plugin
declares `dependencies` with npm-style ranges (`~2.1.0`, `^2.0`, `>=1.4`, `=2.1.0`). Resolution is real
and enforced:

- Ranges resolve against git tags following a `{plugin-name}--v{version}` convention, created by
  `claude plugin tag --push`.
- Multiple constraints on one dependency are **intersected**; an unsatisfiable pair fails the install with
  `range-conflict`.
- A failed resolution is a hard error: `Dependency "secrets-vault@acme-tools" has no git tag satisfying ~2.1.0`.
- For `npm`/`archive`/`command` sources, where tag resolution does not apply, "the constraint is still
  checked at load time, and the dependent plugin is **disabled** with `dependency-version-unsatisfied`."
- Pre-releases are excluded unless the range opts in.
- Cross-marketplace dependencies are blocked unless allowlisted via `allowCrossMarketplaceDependenciesOn`.
- `claude plugin validate` "warns when the entry's `version` doesn't match the one in `plugin.json`".

**Pinning and rollback.** Git sources take an optional 40-character `sha` to "pin to an exact version".
npm sources take `version` accepting exact versions or ranges. Archive sources take a `sha256` pin. The
docs describe **no rollback command** — reverting means reinstalling at an older pin. Release channels
exist, with the constraint that "each channel must resolve to a different version."

**Host compatibility range: none.** There is no `engines`-equivalent field. Grepping the full reference
for `engines`, `minimum`, and `compatib` returns nothing. Host requirements appear only as prose and a
runtime failure string, e.g. for `archive` sources: "Requires Claude Code v2.1.224 or later. On versions
v2.1.120 through v2.1.223, installing the plugin fails with `This plugin uses a source type your Claude
Code version does not support.`"

### (d) Inner capabilities: no independent versions

Verified against the frontmatter/config field tables for each component type:

| Component                 | Version field?                                                                                      | Source                                                                 |
| ------------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Skills (`SKILL.md`)       | **No.** Allowed properties are `allowed-tools, compatibility, description, license, metadata, name` | [skills](https://code.claude.com/docs/en/skills)                       |
| Subagents                 | **No** — `name`, `description`, `tools`, `model`, `effort`, `maxTurns`, `memory`, `isolation`, …    | [sub-agents](https://code.claude.com/docs/en/sub-agents)               |
| Slash commands            | **No**                                                                                              | [plugins-reference](https://code.claude.com/docs/en/plugins-reference) |
| Hooks (`hooks.json`)      | **No**                                                                                              | [hooks](https://code.claude.com/docs/en/hooks)                         |
| MCP servers (`.mcp.json`) | **No**                                                                                              | [mcp](https://code.claude.com/docs/en/mcp)                             |
| LSP servers (`.lsp.json`) | **No**                                                                                              | [plugins-reference](https://code.claude.com/docs/en/plugins-reference) |

Worth noting: `SKILL.md` accepts a `compatibility` field — "Environment requirements for the skill, such
as intended products or system prerequisites… Accepts a string of up to 500 characters." But the docs are
explicit that it is inert: "Claude Code accepts the field but doesn't act on it." It is free text from the
[Agent Skills](https://agentskills.io) spec, not a machine-checked range.

---
