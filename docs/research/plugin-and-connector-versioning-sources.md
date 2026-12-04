## Sources

**Claude Code plugins**

- Plugins reference (manifest schema, version management) — https://code.claude.com/docs/en/plugins-reference
- Plugin marketplaces (marketplace.json, sources, version resolution, channels) — https://code.claude.com/docs/en/plugin-marketplaces
- Constrain plugin dependency versions (semver ranges, `--v` tags, conflicts) — https://code.claude.com/docs/en/plugin-dependencies
- Skills frontmatter (`compatibility`, `license`, no version) — https://code.claude.com/docs/en/skills
- Subagents frontmatter — https://code.claude.com/docs/en/sub-agents
- Hooks — https://code.claude.com/docs/en/hooks
- MCP in Claude Code (`.mcp.json`) — https://code.claude.com/docs/en/mcp
- Agent Skills spec — https://agentskills.io

**MCP specification**

- Versioning and compatibility (2026-07-28, per-request version, `UnsupportedProtocolVersionError`) — https://modelcontextprotocol.io/specification/latest/basic/lifecycle
- Lifecycle (2025-06-18 handshake model) — https://modelcontextprotocol.io/specification/2025-06-18/basic/lifecycle
- Spec versioning policy — https://modelcontextprotocol.io/specification/versioning
- `schema.ts` 2026-07-28 (`Implementation.version`, `serverInfo` disclaimer, Tool/Resource/Prompt) — https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/schema/2026-07-28/schema.ts
- `schema.ts` 2025-06-18 — https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/schema/2025-06-18/schema.ts
- Schema revision list — https://github.com/modelcontextprotocol/modelcontextprotocol/tree/main/schema

**MCP Registry**

- `server.schema.json` (required `name`/`description`/`version`, range rejection, `latest` ban) — https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/server-json/draft/server.schema.json
- Registry versioning (uniqueness, immutability, `isLatest` ordering) — https://github.com/modelcontextprotocol/registry/blob/main/docs/modelcontextprotocol-io/versioning.mdx
- Registry OpenAPI (version endpoints, status lifecycle, optional PUT/DELETE) — https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/api/openapi.yaml
- Official registry requirements — https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/server-json/official-registry-requirements.md
- Generic server.json — https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/server-json/generic-server-json.md

**Anthropic connectors**

- Connectors Directory submission — https://claude.com/docs/connectors/building/submission
- Managing your listing — https://claude.com/docs/connectors/building/managing-your-listing
- About custom connectors and remote MCP — https://support.claude.com/en/articles/11175166-about-custom-connectors-and-remote-mcp
- Anthropic Software Directory Policy — https://support.claude.com/en/articles/13145358-anthropic-software-directory-policy
- MCPB bundle format — https://github.com/modelcontextprotocol/mcpb

**OpenAI**

- Consolidated plugins docs corpus — https://developers.openai.com/plugins/llms-full.txt
- Build plugins (`.codex-plugin/plugin.json`, install cache path, npm ranges) — https://developers.openai.com/plugins/build/plugins
- Submission errors (`plugin_version_*` codes) — https://developers.openai.com/plugins/deploy/submission-errors
- Plugin submission (draft/review/publish, one published + one in review) — https://developers.openai.com/plugins/deploy/submission
- App review (metadata snapshot, locked versions, change table, 1-hour cache) — https://developers.openai.com/plugins/deploy/app-review
- Build MCP server (`serverInfo`, URI versioning checklist) — https://developers.openai.com/plugins/build/mcp-server
- ChatGPT UI / widget bridge — https://developers.openai.com/plugins/build/chatgpt-ui
- App guidelines — https://developers.openai.com/plugins/app-guidelines
- Apps SDK examples repo — https://github.com/openai/openai-apps-sdk-examples
- Archived `ai-plugin.json` (`schema_version: "v1"`) — https://github.com/openai/plugins-quickstart/blob/main/.well-known/ai-plugin.json
- GPT Actions getting started (OpenAPI `info.version`) — https://developers.openai.com/api/docs/actions/getting-started
- Configuring actions in GPTs — https://help.openai.com/en/articles/9442513-configuring-actions-in-gpts
- Creating and editing GPTs (version history, restore) — https://help.openai.com/en/articles/8554397-creating-and-editing-gpts
- Developer mode and MCP apps in ChatGPT (frozen snapshot) — https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt

**Cursor**

- Plugins — https://cursor.com/docs/plugins
- Plugins reference (manifest fields, required vs optional) — https://cursor.com/docs/reference/plugins
- MCP (`mcp.json` schema, capability matrix, update procedure) — https://cursor.com/docs/mcp
- MCP install links (deeplink params) — https://cursor.com/docs/mcp/install-links
- Rules — https://cursor.com/docs/rules
- Skills — https://cursor.com/docs/skills
- Subagents — https://cursor.com/docs/subagents
- Hooks (`hooks.json` `version`) — https://cursor.com/docs/hooks
- CLI configuration (`cli-config.json` required `version`) — https://cursor.com/docs/cli/reference/configuration
- Extensions (Open VSX proxy, install cooldown) — https://cursor.com/help/customization/extensions
- VS Code migration / engine pinning — https://cursor.com/docs/configuration/migrations/vscode
- Changelog 1.2 and 2.1 — https://cursor.com/changelog/1-2, https://cursor.com/changelog/2-1
- Agent Plugins standard — https://agent-plugins.org

**VS Code**

- Extension manifest reference (required fields, `engines.vscode`, dependencies) — https://code.visualstudio.com/api/references/extension-manifest
- Publishing extensions (auto-increment, pre-release rules, compatibility gating, unpublish) — https://code.visualstudio.com/api/working-with-extensions/publishing-extension
- Extension Marketplace (Install Another Version, auto-update, `--show-versions`) — https://code.visualstudio.com/docs/configure/extensions/extension-marketplace
- Contribution points reference (no per-contribution versions) — https://code.visualstudio.com/api/references/contribution-points
- VS Code API reference (`McpServerDefinition.version`, `LanguageModelChat.version`) — https://code.visualstudio.com/api/references/vscode-api
- MCP servers in VS Code (`.vscode/mcp.json`, no version field) — https://code.visualstudio.com/docs/copilot/customization/mcp-servers
- Language model tools guide (`languageModelTools`, unversioned `inputSchema`) — https://code.visualstudio.com/api/extension-guides/ai/tools
- Manage extensions in enterprise environments (`extensions.allowed`, exact versions only) — https://code.visualstudio.com/docs/enterprise/extensions
- Command line interface (`--install-extension ext@1.2.3`, `--show-versions`) — https://code.visualstudio.com/docs/configure/command-line
- v1.30 release notes (Install Another Version) — https://code.visualstudio.com/updates/v1_30
- `vscode-vsce` validation (`validateVersion`, `validateEngineCompatibility`) — https://github.com/microsoft/vscode-vsce/blob/main/src/validation.ts
- `vscode-vsce` publish (duplicate-version rejection, `--skip-duplicate`) — https://github.com/microsoft/vscode-vsce/blob/main/src/publish.ts
- `vscode-vsce` packaging (pre-release gating, dependency serialization) — https://github.com/microsoft/vscode-vsce/blob/main/src/package.ts
