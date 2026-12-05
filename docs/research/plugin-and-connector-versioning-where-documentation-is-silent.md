## 8. Where documentation is silent

Stated explicitly rather than inferred:

- **Claude Code**: no `engines`-equivalent host compatibility field exists anywhere in the reference; host
  requirements appear only as prose and runtime error strings. No rollback command is documented.
- **Claude connector directory**: version is never mentioned in the submission flow, requirements, or
  listing management. No version history, changelog, or rollback is documented.
- **Anthropic remote-MCP / API connector docs**: silent on versioning; servers are configured by URL + auth.
- **OpenAI**: staged/gradual/canary/percentage rollout — zero occurrences across the docs corpus. A
  user-facing version history or changelog for Apps SDK plugins is not documented. Whether
  `serverInfo.version` is ever read or displayed is not stated (and it is absent from the Scan Tools list).
  OpenAI-specific enforcement of OpenAPI `info.version` is not stated.
- **Legacy `ai-plugin.json`**: whether `schema_version` was mandatory, and its full valid-value set, lived on
  a page that now 404s. Only `"v1"` survives, in an archived OpenAI repo. **Not recoverable.**
- **Cursor**: silent on `package.json`/`engines.vscode` for extensions (it inherits VS Code's, but never
  documents them). Silent on MCP protocol revision numbers. Silent on plugin version pinning, ranges, and
  conflict resolution. Silent on what happens when `hooks.json` `version` is omitted or unknown.
  `.cursorrules` is absent from current docs entirely.
- **VS Code**: the _prose docs_ never state a blanket policy on republishing an identical version — the
  documented uniqueness rule is on extension _name_. The duplicate-version rejection is only visible in
  `vscode-vsce` source, not in the published docs. Likewise, the docs describe the _outcome_ of an older
  client being held at the last compatible extension version, but **never document the Marketplace-side
  resolution algorithm** as a named feature, and never state what a user sees when no compatible version
  exists. Whether `engines.vscode` is re-checked at _activation_ time (as opposed to install/update) is
  also not stated. Devcontainer `customizations.vscode.extensions` and Profiles are silent on `@version`
  pinning.
