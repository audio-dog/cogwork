## 3. Anthropic Connectors / Claude connector directory

**(a)/(b) No version field exists anywhere in the connector submission flow.** Verified against the
[submission docs](https://claude.com/docs/connectors/building/submission). The five submission requirements
are security, tool annotations (`title` plus `readOnlyHint`/`destructiveHint`), OAuth 2.0, privacy policy,
and documentation. Version is never mentioned. The eleven portal steps capture a server URL, transport,
listing copy, use cases, company details, auth mode, data handling, test credentials, and seven compliance
acknowledgments — no version string among them.

**(c) The directory tracks a live endpoint, not a versioned artifact.** From the Tools step:

> Your server's tools, prompts, and resources sync automatically from the connected server, grouped by
> whether their annotations declare them read-only or write.

Post-publication edits are editorial (tagline, description, categories, icon, support contact) and go back
through review; the URL slug is permanent. **There is no version history, no changelog, and no rollback.**
A developer shipping a breaking change to their server changes what directory users get, with no
directory-side gate. Notably this is the *opposite* design choice from OpenAI's frozen snapshot (§4.2).

The general [custom connectors article](https://support.claude.com/en/articles/11175166-about-custom-connectors-and-remote-mcp)
does not mention versioning at all; its only acknowledgement of drift is the security warning that "Server
developers may update tool behavior unexpectedly."

**One format version does exist**, on the desktop-extension path: MCPB bundles have a `manifest.json` with
`manifest_version`, referenced as "`manifest_version` 0.2+" in the privacy-policy requirements. That is a
manifest-format version, not a bundle release version.

**Claude Code `.mcp.json`: no version field, no pinning.** Entries are `{command, args, env}` or
`{type, url, headers}`. The only pinning available is incidental — baking `@1.2.3` into an `npx` command —
which is a package-manager mechanism the docs never present as version pinning.

---
