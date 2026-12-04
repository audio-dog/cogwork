## 6. VS Code extensions — the mature baseline

### (a)/(b) Required, semver, and the compat range is required too

From the [extension manifest reference](https://code.visualstudio.com/api/references/extension-manifest),
the required fields are `name`, `version`, `publisher`, and `engines`:

- `version` — "SemVer compatible version."
- `engines` — "An object containing at least the `vscode` key matching the versions of VS Code that the
  extension is compatible with. **Cannot be `*`.**"

### (c) Enforced end to end — in the tool, at the Marketplace, and on the client

**Packaging rejects non-semver outright.** `vsce`'s
[`validateVersion`](https://github.com/microsoft/vscode-vsce/blob/main/src/validation.ts) throws on a
missing version and again on `!semver.valid(version)`, and is called unconditionally from
`validateManifestForPackaging` alongside `validateEngineCompatibility`.

**Republishing the same version is rejected — client-side and server-side.**
[`publish.ts`](https://github.com/microsoft/vscode-vsce/blob/main/src/publish.ts) pre-checks
`extension.versions.some(v => v.version === manifest.version && v.targetPlatform === options.target)` and
throws "already exists", with an equivalent 409 path for the Marketplace's own rejection. `--skip-duplicate`
downgrades this to a silent no-op. Note the uniqueness key is `(version, targetPlatform)` — one version
string may be published once per platform target. Deleted versions cannot be reused, and the latest version
cannot be deleted.

**Publishing.** `vsce publish major|minor|patch` auto-increments and, in a git repo, "will also create a
version commit and tag via `npm-version`". Pre-releases use `--pre-release` with a hard constraint: "We
only support `major.minor.patch` for extension versions, `semver` pre-release tags are **not supported**…
if `1.2.3` is uploaded as a pre-release, the next regular release must be uploaded with a distinct version,
such as `1.2.4`." The documented convention is `major.EVEN_NUMBER.patch` for release and
`major.ODD_NUMBER.patch` for pre-release
([publishing](https://code.visualstudio.com/api/working-with-extensions/publishing-extension)).

That convention exists because **there is no channel dimension in the version string** — VS Code "will
automatically update extensions to the highest version available", so pre-release is carried out-of-band as
a VSIX manifest property rather than in the version. `vsce` even rejects the semver pre-release bump
keywords (`premajor`, `preminor`, `prepatch`, `prerelease`) as "Not supported". This is the mature baseline
solving a missing version dimension with **documented naming discipline instead of a new field**.

**`engines.vscode` gates delivery, not just install.** The mechanism is spelled out:

> If you want to publish an extension version that benefits from this API, you should indicate a version
> dependency of `^1.9.0`. In this way, your new extension version will only be available on VS Code
> `>=1.9.0`… Users with the VS Code Stable will only get the update when the Stable release reaches version
> `1.9.0`.

Insiders builds can be targeted by date tag (`^1.56.0-20210428`), and "VS Code 1.57 and later enforce the
date tag."

The grammar is **deliberately narrower than semver ranges**. `validateEngineCompatibility` accepts only
`*`, `^X.Y.Z`, `>=X.Y.Z`, or a bare `X.Y.Z` (with `x` wildcards and an optional prerelease tail). There is
no `~`, no `<`, and no compound range — **it is a floor, never an interval.** An extension cannot declare
itself incompatible with VS Code ≥ N.

**Client-side pinning and update control.** "If you want to install a specific version of an extension,
right-click the extension and select **Install Another Version**. You can then select a version from the
available list" — introduced in [v1.30](https://code.visualstudio.com/updates/v1_30) explicitly so "you can
now go back to a previous version of an extension if there are issues with the current version". The CLI
pins with `@{version}`: `--install-extension vscode.csharp@1.2.3`
([CLI docs](https://code.visualstudio.com/docs/configure/command-line)). Auto-update is on by default,
disableable globally or via `extensions.autoUpdate`, with `extensions.autoUpdateDelay` in hours; disabled
extensions are not auto-updated. `code --show-versions` lists installed versions.

**Enterprise pinning is an exact-version allowlist, not a range.** `extensions.allowed` (VS Code ≥ 1.96,
deployable org-wide via the `AllowedExtensions` policy) takes explicit version lists — "**Version ranges are
not supported, so you must list each version individually**", optionally suffixed by platform
(`"5.0.0@win32-x64"`). `"stable"` allows all stable versions while blocking pre-releases. "If you block an
extension or version that is already installed, the extension is disabled"
([enterprise extensions](https://code.visualstudio.com/docs/enterprise/extensions)).

**Where the baseline is weaker than expected:** `extensionDependencies` and `extensionPack` accept **IDs
only** — `${publisher}.${name}` — with **no version ranges**; `vsce` serializes both as flat comma-joined
ID strings. `extensions.json` recommendations are likewise bare IDs. There is no lockfile, no resolver, and
no transitive constraint solving anywhere in the ecosystem. **Claude Code's plugin dependency ranges are
strictly more expressive than VS Code's extension dependencies.**

### (d) Inner capabilities: no versions, with one instructive near-exception

Checked the full
[contribution points reference](https://code.visualstudio.com/api/references/contribution-points). Across
all 38 contribution points — `commands`, `languageModelTools`, `languageModelChatProviders`, `chatAgents`,
`chatSkills`, `chatPromptFiles`, `debuggers`, `taskDefinitions`, `mcpServerDefinitionProviders`, `views`,
and the rest — **no contribution point carries a version field.** The only `version` occurrences on the page
are the `tasks.json` format version (`"version": "2.0.0"`) and `enableForWorkspaceTypeScriptVersions`.

Two specifics worth naming: `languageModelTools` has no version and **no versioning of its `inputSchema`
either**, so a tool's contract can change shape between extension releases with nothing to signal it; and
`mcpServerDefinitionProviders` contributes only `id` and `label`. `.vscode/mcp.json` has no version field at
all, and the canonical example does not pin its `npx` package
([MCP servers](https://code.visualstudio.com/docs/copilot/customization/mcp-servers)).

**The near-exception:** the _runtime_ API type `McpServerDefinition` carries an optional version. From the
[VS Code API reference](https://code.visualstudio.com/api/references/vscode-api):

> `McpHttpServerDefinition.version?: string` — Optional version identification for the server. **If this
> changes, the editor will indicate that tools have changed and prompt to refresh them.**

This is a **cache-invalidation token, not a compatibility constraint** — optional, opaque, never
range-matched, and nothing is gated on it. `LanguageModelChat.version` follows the same pattern ("Opaque
version string of the model"). It is the closest anything in this survey comes to versioning a capability
inside a bundle, and it is deliberately not a contract.

---
