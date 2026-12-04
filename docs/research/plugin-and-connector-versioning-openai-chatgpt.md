## 4. OpenAI / ChatGPT

Note on doc churn: `developers.openai.com/apps-sdk/*` now 301-redirects to `developers.openai.com/plugins/*`,
and the docs say "plugin" throughout. The legacy plugin-manifest reference pages are **gone** —
`platform.openai.com/docs/plugins` redirects to a 404. Findings below are from the current
[consolidated docs corpus](https://developers.openai.com/plugins/llms-full.txt) and OpenAI's archived repos.

### 4.1 Packaged plugins (`.codex-plugin/plugin.json`) — required semver, hard-validated

This is the strongest version enforcement OpenAI has, and it is recent. From
[Build plugins](https://developers.openai.com/plugins/build/plugins): "`name`, `version`, and `description`
identify the plugin."

Validation is explicit, per the
[submission errors reference](https://developers.openai.com/plugins/deploy/submission-errors):

| Error code                  | Rule                                                                                                          |
| --------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `plugin_version_missing`    | "`version` is required."                                                                                      |
| `plugin_version_wrong_type` | "`version` must be a string."                                                                                 |
| `plugin_version_empty`      | "`version` must be a non-empty semantic-version string, such as `1.0.0`."                                     |
| `plugin_version_not_semver` | "`version` must use semantic versioning, such as `1.0.0`."                                                    |
| `plugin_version_too_long`   | "`version` must be 64 characters or fewer."                                                                   |
| `plugin_version_unchanged`  | "A new release must use a different manifest `version`; reusing the published version requires confirmation." |

The version is also **resolved as an install path segment** — plugins install to
`~/.codex/plugins/cache/$MARKETPLACE_NAME/$PLUGIN_NAME/$VERSION/`, with `$VERSION` = `local` for local
plugins. Marketplace entries sourced from npm take an optional `version` that "accepts package versions,
distribution tags, and version ranges, but not path or URL selectors."

Notably, `.claude-plugin/plugin.json` is auto-converted to `.codex-plugin/plugin.json`, and the desktop app
reads a legacy-compatible marketplace at `$REPO_ROOT/.claude-plugin/marketplace.json` — the two ecosystems
are converging on one bundle shape.

**Inner capabilities: no versions.** The manifest points at `skills/`, `.mcp.json`, `.app.json`, and
`hooks/hooks.json`. There are zero `skill_version`/`mcp_version`/`hook_version` error codes in the
validation reference. The `apps` field is described as a "compatibility" field but only "points to
registered MCP server mappings" — it is not a version range.

### 4.2 Apps SDK (MCP-backed path) — versioning by review snapshot, not by number

There is no separate app manifest; the app _is_ the MCP server. The only version in code is MCP's
`serverInfo.version` ([build/mcp-server](https://developers.openai.com/plugins/build/mcp-server)), and
nothing in OpenAI's docs reads, compares, or displays it. The **Scan Tools** step enumerates exactly what
it captures — tool names/titles/descriptions, schemas, security schemes, `_meta`, annotations, linked UI
resource metadata, and server `instructions` — and `serverInfo.version` is not in that list
([app review](https://developers.openai.com/plugins/deploy/app-review)).

What OpenAI versions instead is the **reviewed metadata snapshot**:

> Treat the metadata exposed by your MCP server as a versioned API contract for the plugin. When you scan
> the MCP endpoint in the plugin submission portal, OpenAI stores the discovered metadata with that draft
> version… The published plugin uses this metadata snapshot while tool calls and UI resources continue to
> use your live MCP server.

> Once your plugin is published, its submitted information and reviewed metadata snapshot are locked for
> safety. To update either, create a new draft version of the existing plugin and resubmit that version for
> review.

Constraints: one published version and one in-review version per MCP server integration. Rollback exists in
a limited form — you can swap the published pointer among _approved_ versions — but not for your live
server: "If a deployment breaks the published version, roll back the server change rather than waiting for
a new version to complete review." Breaking changes to a published contract "aren't currently supported."
The MCP server origin cannot change between versions.

**Staged rollout, canary, and percentage rollout: silent** — zero occurrences across the docs corpus.
A user-facing version history or changelog is likewise not documented.

**Widgets are versioned by URI convention only.** The guidance is:

> Treat the resource URI as a cache key. When you make a breaking change to the HTML, JavaScript, or CSS,
> publish a new URI and update every tool that references it.

The documented example is `ui://project-board/v1.html`, and ChatGPT "may continue serving cached resource
contents for up to one hour." This is the closest thing in the whole survey to per-capability versioning —
but it is a substring in a URI with no schema backing, and OpenAI's own
[examples repo](https://github.com/openai/openai-apps-sdk-examples) mostly does not use it
(`ui://widget/pizza-map.html`).

**Skills are snapshot-frozen, not versioned:** "OpenAI imports skills from MCP as a submission-time
snapshot. Published plugins do not update those skills live."

### 4.3 ChatGPT enterprise connectors — frozen snapshot, no version identifiers

No version field in the connector config (endpoint URL, name, description, auth). The admin-side model is
snapshot plus manual refresh: after first approval "ChatGPT uses a 'frozen' snapshot of its available tools
and inputs. Changes made later by the app's developer are not applied until an admin reviews and publishes
an update." Enterprise/Edu admins get per-action enable/disable and a diff view on refresh — per-capability
_enablement_, not per-capability versioning. Drift handling is documented as weak: errors carry no
auto-prompt to update and admins are not proactively notified.

### 4.4 Legacy GPT Actions and plugins

**`ai-plugin.json` had `schema_version`, and never had a plugin version.** This is the clean distinction.
Recovered from OpenAI's own now-archived
[plugins-quickstart repo](https://github.com/openai/plugins-quickstart/blob/main/.well-known/ai-plugin.json),
the manifest is `schema_version`, `name_for_human`, `name_for_model`, `description_for_*`, `auth`, `api`,
`logo_url`, `contact_email`, `legal_info_url`. `schema_version` described the _manifest format_ and the
only value ever observed is `"v1"`. Whether it was formally required, and its full valid-value set, lived
on a page that now 404s — **not recoverable from primary sources**, so I do not assert it.

**GPT Actions today:** the OpenAPI schema carries `info.version`, but that is OpenAPI's own field
describing your API. OpenAI's docs say ChatGPT uses the `info` block's _description_ to judge relevance and
never mention consuming the version. Actions are addressed by operation ID, not version. **OpenAI-specific
enforcement of `info.version`: silent.**

**Custom GPTs have the most complete version history of any OpenAI surface** — draft autosave, explicit
Update, and a version-history menu that supports genuine restore-to-earlier-version, with the caveat that
"if you restore an older version of a GPT that uses actions, you may need to reconfigure its authentication"
([creating and editing GPTs](https://help.openai.com/en/articles/8554397-creating-and-editing-gpts)).
Versions are opaque — no developer-supplied number.

---
