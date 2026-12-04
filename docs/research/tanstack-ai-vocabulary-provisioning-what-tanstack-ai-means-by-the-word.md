## 5. Provisioning — what TanStack AI means by the word

Page: [sandbox/provisioning](https://tanstack.com/ai/latest/docs/sandbox/provisioning), titled
`Provisioning (Advanced)`, `id: provisioning`.

### 5.1 The definition, verbatim

> "Provisioning is how you hand the in-sandbox agent everything beyond the working tree: typed
> secrets, skill repos, MCP servers, plugins, and a universal instruction file. You declare it all
> on `defineWorkspace()`, and each harness adapter projects it into its own native format at
> bootstrap, so the same definition works whether the agent is Grok Build, Claude Code, Codex, or
> OpenCode."

The page's `description` frontmatter says the same thing in one line: "Give the in-sandbox agent
secrets, skill repos, MCP servers, plugins, and instructions with one portable definition that
each harness projects into its own native format."

Three things follow directly from that sentence:

- **The subject is always the in-sandbox agent.** Provisioning is scoped to a sandbox. There is no
  provisioning concept on a bare `chat()` call.
- **"Everything beyond the working tree" is the boundary.** The working tree itself (`source`,
  `packageManager`, `setup`, `scripts`) is [Workspace](https://tanstack.com/ai/latest/docs/sandbox/workspace);
  everything else you hand the agent is Provisioning. Both are keys on the same
  `defineWorkspace()` object — the split is editorial, not structural.
- **The mechanism is *projection*.** "each harness adapter **projects** it into its own native
  format at bootstrap." Projection is the operative verb; provisioning is the umbrella activity.

### 5.2 Exact identifiers

All from `@tanstack/ai-sandbox`.

| Identifier | Kind | Role |
| --- | --- | --- |
| `defineWorkspace({ skills, plugins, instructions, secrets, ... })` | function | the one declaration site |
| `skills?: Array<WorkspaceSkill>` | option key | "Guidance/config projected into the harness" (`workspace.d.ts`) |
| `plugins?: Array<string>` | option key | "Harness plugin identifiers installed idempotently by each harness projector (e.g. `['@anthropic/plugin-foo']` for Claude Code)" |
| `instructions?: string` | option key | "Natural-language instructions written to AGENTS.md (and symlinked as CLAUDE.md, GEMINI.md, etc.) inside the sandbox during bootstrap" |
| `secrets?: Secrets` | option key | typed `SecretRef` registry |
| `agentSkill(name)` | builder | `{ kind: 'agent-skill', name }` |
| `gitSkill({ repo, secret?, into? })` | builder | `{ kind: 'git', ... }` |
| `mcpSkill(name, config)` | builder | `{ kind: 'mcp', name, config }` |
| `fileSkill({ path, content })` | builder | `{ kind: 'file', path, content }` |
| `WorkspaceSkill` | union type | "A unit of agent guidance/config projected into the harness's native format" |
| `McpConfig` | type | `{ headers?: Record<string, string \| SecretRef \| BearerRef>, [key: string]: unknown }` |
| `createSecrets(record)` / `bearer(ref)` | functions | secret refs and `Bearer <value>` header wrapping |
| `SecretRef`, `Secrets`, `BearerRef` | types | |
| `resolveSecret`, `resolveAllSecrets`, `resolveBearer`, `isSecretRef` | functions | resolution helpers |
| `bootstrapWorkspace(handle, workspace, opts?)` | function | the provider-agnostic half (see 5.3) |
| `WorkspaceProjection` | interface | `{ skills, plugins, resolveSecret, markerPath, root, scripts? }` |
| `ProjectionCapability` / `getWorkspaceProjection` / `provideWorkspaceProjection` | capability | how a harness adapter receives the projection |
| `resolveGitSkillDir(root, skill)` | function | `<root>/.tanstack-skills/<basename>` |
| `discoverSkillDirs(handle, cloneDir)` | function | "Find every skill folder under a cloned `gitSkill` repo. A skill folder is a directory that contains `SKILL.md`." |
| `DiscoveredSkillDir` | type | `{ name: string; dir: string }` |
| `writeAgentsFile(handle, root, content)` | function | writes `AGENTS.md` + per-CLI symlinks |
| `formatWorkspaceScriptsSection` / `mergeAgentsContent` | functions | the scripts section of `AGENTS.md` |
| `DEFAULT_WORKSPACE_ROOT = '/workspace'` | constant | the portable root |
| `computeWorkspaceHash(workspace)` | function | feeds the projection marker filename |

Also present but *not* part of provisioning: `defineSandboxPolicy` (guardrails, §6),
`defineSandbox` (binding), `withSandbox` (the middleware that runs all of it).

### 5.3 The lifecycle: what happens, in what order, where

Provisioning is split across **two phases with two different owners**, and the split is stated in
the source (`dist/esm/bootstrap.js` header comment):

> "Workspace bootstrap engine — provider-agnostic because it only uses the `SandboxHandle`
> contract. Runs once when a sandbox is freshly created (or restored without its working tree):
> land the source, inject secrets, detect the package manager, and run setup commands.
> **Harness-specific projection (CLAUDE.md, agent skills, MCP config) is NOT done here** — that's
> each adapter's `projectWorkspace()` hook, since the format differs per harness."

**Phase A — `bootstrapWorkspace()`, once per fresh/restored sandbox, harness-agnostic**
(`dist/esm/bootstrap.js`, exact order):

1. `resolveAllSecrets(workspace.secrets)` → `handle.env.set(resolved)`. Secrets become
   **environment variables on the live sandbox handle**.
2. Clone `source` into `root` (default `/workspace`) — skipped if `<root>/.git` already exists.
3. For every `gitSkill`: `handle.git.clone({ url, dir, auth, depth: 1 })` into
   `skill.into ?? resolveGitSkillDir(root, skill)` — i.e. **`<root>/.tanstack-skills/<basename>`**.
   Auth token resolved from the secrets registry at clone time.
4. Compute `AGENTS.md` content: `instructions` if set, else a `fileSkill` whose `path` is
   `AGENTS.md`; then `mergeAgentsContent(content, workspace.scripts)` appends the
   `## Workspace scripts` section. `writeAgentsFile(handle, root, content)` writes
   `<root>/AGENTS.md` plus per-CLI symlinks (copies as fallback).
5. Every other `fileSkill`: `handle.fs.write(`${root}/${skill.path}`, skill.content)`.
6. `detectPackageManager` from the lockfile.
7. Run the `setup` plan on a persistent bootstrap shell, `cwd = root`.

Note what phase A does **not** touch: `mcpSkill`, `agentSkill`, `plugins`. Those are pure
projection inputs.

**Phase B — `projectWorkspace()`, per harness adapter, inside `chatStream` setup.** `withSandbox`
publishes a `WorkspaceProjection` through `ProjectionCapability`
(`dist/esm/middleware.js` L232–248), and the adapter reads it. The interface's own doc comment:
"Harness adapters read this in their `chatStream` setup to project workspace inputs into their
native format (MCP config, skills dirs, plugin installs)."

Idempotency is a **marker file on disk inside the sandbox**: `markerPath` is
`` `${root}/.tanstack-projected-${workspaceHash}` ``. "Harness adapters write this file after a
successful projection so subsequent runs skip re-projection. The file is NOT included in
snapshots — absent on restore, triggering re-projection (which re-writes any secret-bearing
config files)" (`projection.d.ts`). Confirmed in
[sandbox/portable-snapshots-safety](https://tanstack.com/ai/latest/docs/sandbox/portable-snapshots-safety),
whose default snapshot exclusions list "The projection marker, `.tanstack-projected-<workspaceHash>`,
at the workspace root only", plus "`CLAUDE.md` and `GEMINI.md` at the workspace root" and "Direct
`.claude/skills/<name>`, `.codex/skills/<name>`, and `.grok/skills/<name>` paths."

A worked projector, read from `@tanstack/ai-acp@0.3.1` `dist/esm/adapters/projection.js`
(`projectAcpWorkspace`), because it is the one installed here:

```
if (fs.exists(markerPath)) return                    // idempotency gate
for each gitSkill:
  discoverSkillDirs(handle, into ?? .tanstack-skills/<basename>)   // folders containing SKILL.md
  for each { name, dir }:
    exec `cp -r <dir> <skillsDir>/<name>`  with cwd = root
for each agentSkill: console.warn(... "Skipping.")
for each plugin:     console.warn(... "Skipping.")
fs.write(markerPath, '')
```

`mcpSkill` is handled separately by `workspaceMcpServers(projection)`, which resolves every header
value (plain / `SecretRef` / `bearer`) and hands the list to ACP's `newSession({ mcpServers })` —
no file at all. The doc comment states the contrast: "no config file is written, because an ACP
agent receives MCP servers over the protocol. This is the key difference from file-based harnesses
(Claude Code, Codex) that read MCP from disk."

The docs' per-harness table for the file-based ones
([sandbox/provisioning](https://tanstack.com/ai/latest/docs/sandbox/provisioning)): Claude Code →
`.mcp.json`, Codex → `.codex/config.toml`, OpenCode → `opencode.json`. And on `gitSkill`: "Each
projector walks the cloned repo for folders that contain `SKILL.md`. A nested pack
(`skills/foo/SKILL.md`) is linked under the skill name `foo`. A flat clone with `SKILL.md` at the
root uses the clone name. You do not write `ln -s` by hand."

### 5.4 Is "provision" about files on disk, resources attached to a run, or environment setup?

**All three, split by input kind. There is no single answer, and the docs never claim one.** The
verb "provision" in TanStack AI is *environment setup for one sandbox*, realised through whichever
mechanism the input kind and the target harness require:

| Input | Realised as | Where it lands |
| --- | --- | --- |
| `instructions` | **a file on disk** | `<root>/AGENTS.md` + `CLAUDE.md` / `GEMINI.md` symlinks |
| `fileSkill` | **a file on disk** | `<root>/<path>` |
| `gitSkill` | **a directory on disk**, cloned then copied | `<root>/.tanstack-skills/<basename>`, then `cp -r` into the harness's skills dir (e.g. `<root>/.claude/skills/<name>`, `<root>/.pi/skills/<name>`) |
| `scripts` | **prose inside a file on disk** | the `## Workspace scripts` section of `<root>/AGENTS.md` |
| `mcpSkill` | **a config file on disk** (Claude Code / Codex / OpenCode) **or a protocol message** (ACP `newSession.mcpServers`) | `<root>/.mcp.json`, `<root>/.codex/config.toml`, `<root>/opencode.json`, or nothing on disk |
| `plugins` | **an install action** the harness performs | harness-internal; "installed idempotently by each harness projector" |
| `secrets` | **environment variables on the live handle** | `handle.env.set(...)`; explicitly never on disk — "never written to snapshots, the sandbox store, or the event log" |

The docs' own framing is the environment one — "hand the in-sandbox agent everything beyond the
working tree" — and the type-level framing is the projection one — `WorkspaceSkill` is "A unit of
agent guidance/config projected into the harness's native format." *Files on disk* is the dominant
implementation but is never the definition; secrets are provisioned and never touch disk, and MCP
on ACP is provisioned and never touches disk either.

**One sharp fact.** Every on-disk destination above is **under the workspace root, which is the
same directory as the cloned source repo's working tree.** `root = workspace.root ?? '/workspace'`,
the source is cloned into `root`, and every skill path is built from `root`. TanStack AI writes
provisioned files *into the checkout*. It never writes outside it. The docs never discuss the git
consequence; the mitigations are downstream and indirect:
- Portable snapshots exclude the projection marker, `CLAUDE.md` / `GEMINI.md`, and
  `.{claude,codex,grok}/skills/<name>`
  ([portable-snapshots-safety](https://tanstack.com/ai/latest/docs/sandbox/portable-snapshots-safety)).
- The `file.changed` event carries "the whole working-tree `git diff`", and
  [sandbox/observability](https://tanstack.com/ai/latest/docs/sandbox/observability) notes that
  "`git diff` ignores untracked files" — so freshly written, untracked provisioned files do not
  appear in the streamed diff.

Neither is a `.gitignore`, and neither prevents `git status` in the sandbox from showing the
provisioned paths as untracked.

### 5.5 Compared with cogwork engine ADR 0007's "skill-provision"

ADR 0007 (`packages/engine/docs/adr/0007-context-assembler-layers-and-playbook-skill-provision.md`)
defines skill-provision as: copy the whole skill directory from `packages/engine/skills/` "onto a
host path under `~/.cogwork/` (not into the driven worktree) so sibling files stay readable
without dirtying git", and says this "mirrors TanStack sandbox's 'skills are files on disk' idea
without using `defineWorkspace` projection on the first-party `chat()` path."

**Verdict: overlapping in intent, materially different in three respects — and directly opposed on
the one that ADR 0007 treats as its rationale.**

*Where they agree.* Both take "a skill is a directory containing `SKILL.md` plus sibling files,"
both make it reachable to the agent by putting it on a filesystem the agent can read, and both
accept that the `SKILL.md` body may separately be injected into the prompt. ADR 0007's citation of
"skills are files on disk" is a fair reading of `gitSkill` + `fileSkill` + `discoverSkillDirs`.

*Where they differ.*

1. **Destination — this is the real conflict.** ADR 0007's defining constraint is "**not** into the
   driven worktree… without dirtying git," and its rejected option list contains "**Copy skills
   into the worktree** — rejected: dirties the driven checkout and risks landing in a PR."
   TanStack AI does exactly the rejected thing: every provisioned artifact lands under
   `root` = the checkout (§5.4). TanStack has no host-side location at all — no `~/.tanstack/`, no
   out-of-tree skills dir. So ADR 0007 does not "mirror" TanStack's placement; it deliberately
   **inverts** it. Note the inversion is well-motivated by a difference in situation, not a
   misreading: TanStack's checkout is a throwaway clone inside a disposable sandbox, so untracked
   files in it cost nothing; cogwork drives a real worktree whose diff becomes a PR.

2. **Scope — provisioning-the-noun.** TanStack's `skills` array is broader than a skill directory:
   it also carries MCP servers (`mcpSkill`) and arbitrary files (`fileSkill`), and provisioning as
   a whole also covers `plugins`, `instructions`, and `secrets`. ADR 0007's "skill-provision" names
   only the directory copy, and explicitly routes MCP elsewhere: "MCP skills stay on the capability
   channel (ADR 0005), not as a fourth instruction layer." That is a narrower, more specific use of
   the word than TanStack's.

3. **Mechanism and timing.** TanStack provisioning is two-phase (harness-agnostic
   `bootstrapWorkspace`, then per-harness `projectWorkspace` gated by an on-disk marker), keyed to
   a sandbox's creation, and *portable* — the same `defineWorkspace` is re-rendered per harness.
   ADR 0007's skill-provision is a single host-side copy on the first-party `chat()` path, with no
   sandbox, no projection step, and no marker; the ADR says so directly ("without using
   `defineWorkspace` projection on the first-party `chat()` path"). The ADR 0010 amendment then
   extends the provisioned path to every harness runner, which is a projection-shaped move made
   without projection machinery.

*Naming implication.* Using "provision" for both is defensible — TanStack's own use is loose enough
to cover "put the agent's environment in place" — but the sentence in ADR 0007 claiming to mirror
TanStack should not be read as claiming placement parity. If cogwork wants to keep the word
"provision" *and* be precise, the honest framing is: same verb, same noun (`skill`), **opposite
destination**, and a narrower scope. If a distinguishing term is wanted, "host-side skill
provision" states the difference in two extra words and needs no new vocabulary.
