## 0. Synthesis: the umbrella nouns (answer first)

**TanStack AI has no single umbrella noun for "the things you give an agent."** It keeps the
concepts flat and separately named — `tools`, `skills`, `plugins`, `scripts`, `instructions`,
`secrets` are six sibling keys on two config objects, never rolled up into one collective type or
one collective name. The closest thing to a collective is the _verb_, **provisioning**, and one
internal type name, **`WorkspaceSkill`**.

Four findings, in order of how load-bearing they are:

**1. "Skill" is the umbrella for provisioned agent environment, and it is deliberately broad.**
`defineWorkspace({ skills: [...] })` takes an array whose members include an MCP server and an
arbitrary file. The docs name this explicitly:

> "`skills` is an array of skill values that provision capabilities into the agent's environment.
> There are four builders, each describing a different kind of capability"
> — [sandbox/provisioning](https://tanstack.com/ai/latest/docs/sandbox/provisioning)

The four builders are `agentSkill`, `gitSkill`, `mcpSkill`, `fileSkill`. The union type is
`WorkspaceSkill`, documented in-source as "A unit of agent guidance/config projected into the
harness's native format" (`@tanstack/ai-sandbox@0.3.4` `dist/esm/workspace.d.ts`). So an MCP
server _is a kind of skill_ in TanStack AI's model. That is the single most important naming
decision here.

**2. "Provisioning" is the collective _activity_, not a collective _noun for a thing_.**

> "Provisioning is how you hand the in-sandbox agent everything beyond the working tree: typed
> secrets, skill repos, MCP servers, plugins, and a universal instruction file."
> — [sandbox/provisioning](https://tanstack.com/ai/latest/docs/sandbox/provisioning)

Note the sentence enumerates five kinds rather than naming one category. There is no
`Provisioning` type, no `provisioning: {...}` key, and no `provision()` function. The page title is
`Provisioning (Advanced)`; the API is still `defineWorkspace`. The operative verb inside it is
**projection** (`projectWorkspace()`, `WorkspaceProjection`, `ProjectionCapability`). Full
treatment, including how it compares to cogwork's own "skill-provision", is §5.

**3. "Capability" is used, but for three narrow, unrelated, technical things — never as the
umbrella.** Using it as a general collective would collide:

- `createCapability<T>()('name')` — a typed middleware dependency-injection slot with
  `requires` / `provides` / `optionalRequires` and compile-time coverage checking
  ([advanced/middleware#capabilities](https://tanstack.com/ai/latest/docs/advanced/middleware)).
  Concrete instances: `SandboxCapability`, `SandboxPolicyCapability`, `LocksCapability`.
- `defineSandboxPolicy({ capabilities: { fileWrite, network } })` — "coarse, non-command
  capability gates" ([sandbox/policy](https://tanstack.com/ai/latest/docs/sandbox/policy)).
- Prose only, in one place: "Provider Skills are hosted, provider-managed **capability bundles**"
  ([tools/provider-skills](https://tanstack.com/ai/latest/docs/tools/provider-skills)) — and the
  provisioning quote above, "provision capabilities into the agent's environment."

**4. "Extension" is essentially absent.** Across the whole docs tree it appears only as
"[OTel] Extension points", "MCP Apps is a ratified MCP **extension**", "the persistence
**extension point**", and Grok's "Video Editing and Extension". It is never a noun for a
user-supplied unit of agent capability.

**Where TanStack AI deliberately avoids an umbrella.** The sandbox docs repeatedly split rather
than merge, and say so:

- The [Sandboxes Overview](https://tanstack.com/ai/latest/docs/sandbox/overview) frames a run as
  "**The three moving parts**" — Provider (_where_), Workspace (_what the agent sees_), Harness
  adapter (_which agent runs_) — three names, no fourth collective one.
- [sandbox/workspace](https://tanstack.com/ai/latest/docs/sandbox/workspace) splits itself from
  provisioning by hand: "This page covers the working tree itself: `source`, `packageManager`,
  `setup`, and `scripts`. Secrets, skills, and MCP servers live on Provisioning." Same object,
  two pages, two vocabularies, no merged term.
- [sandbox/tools](https://tanstack.com/ai/latest/docs/sandbox/tools) refuses to merge host tools
  with MCP skills: "This page is about your own host tools, bridged back to the orchestrator. If
  instead you want to give the agent third-party MCP servers … Those are declared on the
  workspace, see Provisioning."
- [tools/tools](https://tanstack.com/ai/latest/docs/tools/tools) refuses to merge app tools with
  provider-native ones: "Looking for provider-native tools like Anthropic web search … See
  Provider Tools."

**Practical guidance for aligning cogwork.** Use `skill` as the umbrella for anything provisioned
into an agent's environment (including MCP servers). Use `provisioning` for the act. Do **not**
coin "capability" as a collective — it is already spoken for three times over. Do **not** coin
"extension." Keep `tool`, `script`, `plugin`, `instructions`, `secret` as distinct sibling nouns
rather than rolling them up; TanStack AI's own docs treat every attempt to merge them as a thing
to explicitly disambiguate. One caveat on borrowing the word "provision": TanStack AI provisions
_into the checkout_, cogwork's ADR 0007 deliberately provisions _outside_ it — same verb, opposite
destination (§5.5).

---
