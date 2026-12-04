## 5. Cursor

Cursor versions exactly two kinds of thing: **plugin bundles** (optional semver) and **config file schemas**
(integer discriminators). Nothing else.

| Surface               | Version field?                                                | Required?                           | Enforced/resolved?                                         | Inner versions? |
| --------------------- | ------------------------------------------------------------- | ----------------------------------- | ---------------------------------------------------------- | --------------- |
| Plugins `plugin.json` | **Yes, semver**                                               | **Optional** (`name` only required) | **No** — nothing documented consumes it                    | No              |
| `marketplace.json`    | Yes (entry + `metadata.version`)                              | Optional                            | Not documented                                             | No              |
| MCP `mcp.json`        | **No field documented**                                       | —                                   | Allowlist by command/URL pattern, never version            | No              |
| MCP install deeplink  | **No** (`name` + base64 `config` only)                        | —                                   | —                                                          | No              |
| Rules `.mdc`          | **No** (`description`, `globs`, `alwaysApply`)                | —                                   | Relevance truth table                                      | No              |
| Skills `SKILL.md`     | **No** (`name`, `description`, `paths`, …)                    | —                                   | Filesystem/GitHub discovery                                | No              |
| Subagents             | **No**                                                        | —                                   | Git only                                                   | No              |
| Extensions            | Not Cursor's — docs silent on `package.json`/`engines.vscode` | —                                   | Open VSX via `marketplace.cursorapi.com` proxy; no pinning | n/a             |
| Hooks `hooks.json`    | **Yes, integer** (`1`)                                        | Default `1`                         | Config _schema_ version                                    | No              |
| CLI `cli-config.json` | **Yes, integer**                                              | **Listed as required**              | Config _schema_ version                                    | No              |

Key details, all from [cursor.com/docs](https://cursor.com/docs):

- Cursor's plugin format follows the vendor-neutral Agent Plugins standard
  (`$schema: https://agent-plugins.org/schemas/1.0.0/plugin.schema.json`), alongside a Cursor-native
  `.cursor-plugin/plugin.json`. In both, only `name` is required; `version` is documented as
  "Semantic version (e.g., `1.0.0`)".
- **Distribution is git-branch tracking, not version resolution.** "Turn on **Enable Auto Refresh** to
  update plugins automatically whenever changes are pushed to the branch the marketplace tracks… Cursor
  re-indexes a marketplace at most once every 10 minutes, batching rapid pushes to the latest commit."
  The documented merge algorithm ("manifest values take precedence") never compares versions. The
  submission checklist requires a unique `name` and never mentions `version`.
- **MCP server updates are version-unaware.** The documented upgrade procedure is remove, `npm cache clean
  --force`, re-add ([cursor.com/docs/mcp](https://cursor.com/docs/mcp)). Cursor documents MCP _capability_
  support (Tools, Prompts, Resources, Roots, Elicitation, Apps) but no protocol revision string — **silent**
  on `2026-07-28`-style versions.
- **The VS Code engine is pinned per Cursor release**, deliberately behind upstream: "To ensure stability,
  Cursor often uses slightly older VS Code versions"
  ([migrations](https://cursor.com/docs/configuration/migrations/vscode)); "VS Code Extension API upgraded
  to v1.105.1" ([changelog 2.1](https://cursor.com/changelog/2-1)).
- **The only version-adjacent safety control gates on time, not version**: `extensions.installCooldownHours`
  lets team admins "defer extension installs and updates until a marketplace version has been published for
  a minimum number of hours" ([extensions](https://cursor.com/help/customization/extensions)).
- Compatibility is handled by silent field fallback rather than declared versions: "The legacy `globs` field
  is still accepted as a fallback for older skills, but new skills should use `paths`."
- `.cursorrules`: **docs are silent** — the legacy file is absent from current documentation entirely.

---
