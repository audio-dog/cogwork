## 7. Cross-platform matrix

| System | Version field | Required | Format enforced | Resolution / update | Ranges | Pinning | Rollback | Inner versions |
|---|---|---|---|---|---|---|---|---|
| Claude Code plugin | `version` | ✗ | semver by convention | ✓ 5-step resolution chain; version = cache key | ✓ **plugin→plugin semver ranges, intersected** | ✓ git `sha`, npm `version`, `sha256` | ✗ (reinstall at pin) | ✗ |
| MCP protocol | `protocolVersion` | ✓ per request | `YYYY-MM-DD` | ✓ **MUST-level error, `-32022`/`400`** | ✗ (supported *set*) | n/a | n/a | ✗ |
| MCP `serverInfo` | `version` | ✓ in schema | none (free string) | ✗ **spec forbids branching on it** | ✗ | ✗ | ✗ | ✗ |
| MCP Registry | `version` | ✓ | semver = SHOULD; ranges rejected | ✓ unique + immutable; drives `isLatest` | ✗ | n/a | soft-delete via status | ✗ |
| Claude connector directory | — | — | — | live sync from server | ✗ | ✗ | ✗ | ✗ |
| OpenAI packaged plugin | `version` | ✓ | **semver, 6 error codes** | ✓ install path segment | ✓ npm ranges in marketplace entry | ✓ npm version/tag | ✗ | ✗ |
| OpenAI Apps SDK (MCP) | opaque portal version | n/a | n/a | ✓ review-gated snapshot; 1 published + 1 in review | ✗ | snapshot = pin | ✓ swap among approved | URI convention only |
| ChatGPT enterprise connector | — | — | — | frozen snapshot + manual refresh | ✗ | ✗ | ✗ | per-action enable only |
| Cursor plugin | `version` | ✗ | semver by convention | ✗ **git-branch auto-refresh** | ✗ | ✗ | ✗ | ✗ |
| VS Code extension | `version` | ✓ | **semver, `vsce` + marketplace-enforced; duplicates rejected** | ✓ auto-update to highest compatible | `engines.vscode` **host floor**; deps are IDs only | ✓ Install Another Version, `@1.2.3`, enterprise allowlist | ✓ (same UI) | ✗ (runtime MCP cache token only) |

---
