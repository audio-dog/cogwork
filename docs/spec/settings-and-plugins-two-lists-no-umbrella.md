### Two lists, no umbrella (ADR [0011](../adr/0011-contribution-kinds-are-flat-and-have-no-umbrella-noun.md), [#132](https://github.com/taylorfsteele/cogwork/issues/132))

**Contribution kinds** — what a person authors as a file and Customize shows as a row: **MCP
server, Skill, Subagent, Rules, Hook.** **Run Plan members** — what the Engine resolves
and hands a Harness: Harness Adapter, Instructions, Tools, Skills, MCP, Subagents, Hooks,
Middleware, Sandbox (Workspace, Policy), Structured Output, Persistence, Connections, Messages,
Provenance. The lists differ deliberately: Rules is a kind that resolves into Instructions; Tools,
Connections, and Middleware are members never contributed. **"Capability" is retired**; name the
kind. No inter-Plugin dependencies exist. The manifest points at files; nothing is inlined.
`version` is optional on a Plugin; a provenance stamp is mandatory; no contribution carries its own
version. Schemas are layered: the Engine owns a per-kind envelope it always validates; the
Plugin-supplied settings-blob schema currently **governs an empty set** — if a first parameter ever
arrives, validation belongs at install and update, not at Run Plan resolution, and setup gains its
first step. The manifest's auth-recipe field stays **present and unused** — the rule (require,
never define) is what is decided, and it holds whether or not the field ever fills.

**Identity** is `<authority>/<kind>/<localName>`. Authority is where the bytes came from —
`plugin:<pluginId>`, `engine`, or `local:<tree>` — immutable, part of the identity, carried into
the Run Plan as provenance. The `local` qualifier names the Authoring tree: `local:user`,
`local:repo`, `local:private` ([#204](https://github.com/taylorfsteele/cogwork/issues/204), ADR 0011
amendment). Authority and Scope stay orthogonal: Authority is where the bytes came from, Scope is
where the setting lives, and an id never changes when a setting moves.
