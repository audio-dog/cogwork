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
