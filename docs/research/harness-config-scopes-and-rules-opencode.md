## 6. opencode

opencode has **two config systems in the tree simultaneously** — a v1 loader still wired to the
shipping CLI, and a v2 Effect-based service — and they take opposite approaches.

### 6.1 v1: deep merge with exactly one union special case

`packages/opencode/src/config/config.ts` folds sources into a single `Info` object with
`remeda.mergeDeep` (objects merge by key, arrays replace), and defines exactly one exception:

```ts
function mergeConfigConcatArrays(target: Info, source: Info): Info {
  // :45
  const merged = mergeConfig(target, source);
  if (target.instructions && source.instructions) {
    merged.instructions = Array.from(new Set([...target.instructions, ...source.instructions]));
  }
  return merged;
}
```

`instructions` — the list of extra instruction files/globs — is **the only array in the whole config
that unions across levels**. This is the hypothesis in its purest form, hard-coded as a five-line
special case.

The load order (`config.ts:371-533`) matches the published precedence list
(<https://opencode.ai/docs/config/>, `packages/web/src/content/docs/config.mdx:44-55`):

> 1. Remote config (from `.well-known/opencode`) … 2. Global config (`~/.config/opencode/opencode.json`)
>    … 3. Custom config (`OPENCODE_CONFIG` env var) … 4. Project config … 5. `.opencode` directories …
> 2. Inline config (`OPENCODE_CONFIG_CONTENT`) … 7. Managed config files … 8. macOS managed
>    preferences — highest priority, not user-overridable

Directory-sourced capabilities (`commands/`, `agents/`, `modes/`, `plugins/`) are merged in
per-directory with `mergeDeep` keyed by name (`config.ts:459-465`), i.e. named things override by
id — same as Codex, arrived at independently.

MCP servers are `Record<string, Server>` (`packages/core/src/config/mcp.ts:45-48`), so they merge by
name and by field, same as Codex.

### 6.2 v2: no merge at all — an ordered list, plus a deliberate precedence inversion

The v2 service does not produce a merged object. It produces an **ordered array of entries, lowest
priority first**, and lets each consumer decide (`packages/core/src/config.ts:128-131`). The generic
accessor is last-writer-wins for the whole key:

```ts
export function latest<K extends keyof Info>(entries, key) {
  // packages/core/src/config.ts:122
  return entries.filter(isDocument).findLast((e) => e.info[key] !== undefined)?.info[key];
}
```

And then the striking part — `experimental.policies` are loaded in **reversed** order, with the
reason in a comment (`packages/core/src/config.ts:203-211`):

> Apply general settings first and more specific settings last: global config, project files, then
> `.opencode` files.
> Rules use the opposite order so a user-global rule can override a repository rule. Statement order
> inside each file stays unchanged.

Combined with the documented "last matching statement wins" evaluation rule
(`packages/web/src/content/docs/policies.mdx:76`), a user-global deny beats a repo allow. **This is
a direct counterexample to any model where one precedence ladder serves all capability types** — the
same tool ships two ladders pointing in opposite directions, on purpose.

### 6.3 opencode instructions: first _filename_ wins, then all ancestors stack

`packages/opencode/src/session/instruction.ts:110-153`:

- **Global**: iterate `[~/.config/opencode/AGENTS.md, ~/.claude/CLAUDE.md]` and `break` on the first
  that exists — exactly one global file (`:115-120`).
- **Project**: iterate `["AGENTS.md", "CLAUDE.md", "CONTEXT.md"]`; for the first name that matches
  anything, take **all** its matches walking up to the worktree root, then `break` (`:123-133`).
  `findUp` returns every ancestor hit (`packages/core/src/fs-util.ts:154-165`).
- **Config-declared**: every `instructions` glob, resolved with `globUp` (walks up from cwd),
  supporting `~/`, absolute paths, and `http(s)://` URLs fetched with a 5 s timeout (`:135-168`).

The comment on the project branch says "The first project-level match wins so we don't stack
AGENTS.md/CLAUDE.md from every ancestor" (`:122`), which is about filenames, not ancestors. The
published docs are less precise still: "The first matching file wins in each category"
(`packages/web/src/content/docs/rules.mdx`, _Precedence_). **The code stacks every ancestor's
AGENTS.md; only the CLAUDE.md/CONTEXT.md fallbacks are suppressed once AGENTS.md is found.** Flagging
this as a docs/code divergence.

### 6.4 Where opencode diverges from Codex

|                       | Codex                                               | opencode                                                                                        |
| --------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Merge engine          | one recursive TOML merge over a layer stack         | v1 `mergeDeep` fold; v2 no merge, ordered entry list                                            |
| Array union cases     | none                                                | exactly one (`instructions`)                                                                    |
| Instruction discovery | concatenate every ancestor `AGENTS.md` + one global | all ancestors of the _first matching filename_ + one global                                     |
| Claude Code compat    | none                                                | `CLAUDE.md`, `~/.claude/CLAUDE.md`, `.claude/skills/` read as fallbacks, disableable by env var |
| Admin tier            | separate `requirements.toml` constraint stack       | topmost merge layers (managed dir, then MDM `.mobileconfig`)                                    |
| Policy/rule direction | admin-highest                                       | **user-global highest, repo lowest** for `experimental.policies`                                |
| Project trust gate    | yes — untrusted project layers loaded but disabled  | not found in the config loader                                                                  |
