## 2. MCP: three independent version axes

MCP has three versions that are routinely conflated. They are separate, and only two of them are enforced.

### 2.1 Protocol version — required and hard-enforced

**The current spec removed the `initialize` handshake.** From
[Versioning and Compatibility (2026-07-28)](https://modelcontextprotocol.io/specification/latest/basic/lifecycle):

> There is no negotiation handshake. Every request carries its protocol version, and the server accepts or
> rejects each request independently.

> If the server does not implement the requested version… it **MUST** respond with an
> `UnsupportedProtocolVersionError` listing the versions it does support.

> The client **SHOULD** select a mutually supported version from the `supported` list and retry the
> request, or surface an error to the user if no compatible version exists.

Versions are `YYYY-MM-DD` strings. Shipped revisions in the
[spec repo](https://github.com/modelcontextprotocol/modelcontextprotocol/tree/main/schema): `2024-11-05`,
`2025-03-26`, `2025-06-18`, `2025-11-25`, `2026-07-28`, plus `draft`. Latest is `2026-07-28`.

In the modern model the version rides in `_meta` as `io.modelcontextprotocol/protocolVersion` and is
required; on Streamable HTTP it must also match the `MCP-Protocol-Version` header, and a mismatch is a
`400 Bad Request` with a `HeaderMismatch` error. Error code for an unsupported version is `-32022`.

Legacy behaviour (`2025-06-18` and earlier) was a counter-offer, not an error: the server "MUST respond
with another protocol version it supports" and a client that cannot accept it "SHOULD disconnect"
([2025-06-18 lifecycle](https://modelcontextprotocol.io/specification/2025-06-18/basic/lifecycle)).

`server/discover` returns `supportedVersions: string[]` — a server advertises a **set**, not one version.

**This is the only place in the entire survey where version mismatch produces a specified, machine-readable,
MUST-level failure.**

### 2.2 Server version (`Implementation.version`) — required by schema, inert by design

In [`schema.ts`](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/schema/2026-07-28/schema.ts),
the field is non-optional in both the current and prior revisions:

```ts
export interface Implementation extends BaseMetadata, Icons {
  version: string;          // no `?` — required
  description?: string;
  websiteUrl?: string;
}
```

There is **no format constraint** — it is a free string, not validated as semver.

But in `2026-07-28` the identity object itself moved into `_meta` and became optional
(`"io.modelcontextprotocol/serverInfo"?: Implementation`), with the spec explicitly forbidding behavioural
use:

> The value is self-reported by the server and is not verified by the protocol. It is intended for display,
> logging, and debugging. Clients **SHOULD NOT** use it to change their behavior, and **SHOULD NOT** rely
> on it for security decisions.

The mirrored language applies to `clientInfo`. In `2025-06-18` both `clientInfo` and `serverInfo` were
required members of `InitializeRequest.params` / `InitializeResult`.

**Verdict: required-when-present, unvalidated, and the spec instructs implementers not to branch on it.**

### 2.3 Capability-level versions — none

Verified directly against the `2026-07-28` schema. `Tool`, `Resource`, and `Prompt` all extend
`BaseMetadata` (`name` + optional `title`) and carry no version:

- `Tool`: `description?`, `inputSchema`, `outputSchema?`, `annotations?`, `_meta?`
- `Resource`: `uri`, `description?`, `mimeType?`, `annotations?`, `size?`, `_meta?`
- `Prompt`: `description?`, `arguments?`, `_meta?`

A grep of the whole 98 KB schema finds exactly one `version:` field — `Implementation.version` at line 980.
There is no per-tool compatibility range and no way for a capability to declare a protocol floor.

The nearest granular mechanism is **extension negotiation**: `capabilities.extensions` maps reverse-DNS
extension IDs (e.g. `io.modelcontextprotocol/tasks`, `io.modelcontextprotocol/ui`) to settings objects.
That is presence/absence, not a version range.

### 2.4 MCP Registry (`server.json`) — required, immutable, and resolved

From the [registry's server.schema.json](https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/server-json/draft/server.schema.json),
`ServerDetail` has `"required": ["name", "description", "version"]`. The field description:

> Version string for this server. SHOULD follow semantic versioning (e.g., '1.0.2', '2.1.0-alpha').
> Equivalent of Implementation.version in MCP specification. Non-semantic versions are allowed but may not
> sort predictably. Version ranges are rejected (e.g., '^1.2.3', '~1.2.3', '>=1.2.3', '1.x', '1.*').

So: **required, but semver is only SHOULD.** Ranges are rejected as an error-prevention measure.

**Immutability.** The registry's
[versioning docs](https://github.com/modelcontextprotocol/registry/blob/main/docs/modelcontextprotocol-io/versioning.mdx)
state that the version "**MUST** be unique for each publication" and that "Once published, the version
string (and other metadata) cannot be changed." The
[OpenAPI spec](https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/api/openapi.yaml)
backs this: `PUT` and `DELETE` on `/v0.1/servers/{serverName}/versions/{version}` are both marked
"Optional… **not implemented by the official MCP registry**."

**Lifecycle, not deletion.** `PATCH …/versions/{version}/status` sets `active | deprecated | deleted` with
an optional `statusMessage` — a soft-delete, the closest thing to a yank. Registry-managed `_meta` carries
`isLatest`, `publishedAt`, `updatedAt`, `statusChangedAt`.

**`isLatest` is registry-computed, not publisher-set**, and the ordering rules have documented traps: a
non-semver version published after semver ones is still marked latest, and a prerelease published after
its regular release will *not* be.

**Package versions are separate and verified.** `Package.version` must be exact; the schema hard-bans one
literal via `"not": {"const": "latest"}`. The registry validates the package version exists upstream at
publish time against an allowlist of trusted registries (npmjs, PyPI, crates.io, Docker Hub, ghcr, …).

The registry is still labelled preview: "Breaking changes or data resets may occur before general availability."

---
