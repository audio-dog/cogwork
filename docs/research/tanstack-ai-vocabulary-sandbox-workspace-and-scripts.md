## 4. Sandbox, workspace, and Scripts

**Three moving parts** ([sandbox/overview](https://tanstack.com/ai/latest/docs/sandbox/overview)):
**provider** (`localProcessSandbox`, `dockerSandbox`, `sbxSandbox`, `daytonaSandbox`,
`vercelSandbox`, Sprites — "A provider owns the isolation primitive: where the harness actually
runs"), **workspace** (`defineWorkspace`), **harness adapter** (which agent runs).
`defineSandbox({ id, provider, workspace, policy, lifecycle, hooks, fileEvents })` binds them;
`withSandbox(definition)` is "the `chat()` middleware that turns it on for a run."

`defineWorkspace` keys: `source` (`githubRepo` / `gitSource` / `localSource` / `{type:'local'}` /
`{type:'none'}`), `packageManager`, `setup`, `scripts`, `skills`, `plugins`, `instructions`,
`secrets`. `setup` accepts a string array or a builder callback with `serial` / `parallel` over "a
**persistent shell**". `instructions` is written to `AGENTS.md`, with `CLAUDE.md` / `GEMINI.md` as
symlinks. One more key exists in the type but appears in no docs page: `root?: string`, "Workspace
root inside the sandbox. Defaults to `/workspace`" (`dist/esm/workspace.d.ts` L125–126) — the
portable root every provisioned path is built from (§5).

### Scripts — what a Script actually is

**Documented** ([sandbox/workspace#scripts](https://tanstack.com/ai/latest/docs/sandbox/workspace#scripts)):

> "`scripts` is a map of named commands the agent and user can invoke by name, without restating
> the full command line each time"

```ts
defineWorkspace({
  source: githubRepo({ repo: "owner/app" }),
  scripts: { test: "pnpm test", build: "pnpm build", typecheck: "pnpm test:types" },
});
```

and, closing the page:

> "These are surfaced as named commands rather than freeform shell, which also gives
> [Policy](https://tanstack.com/ai/latest/docs/sandbox/policy) a stable name to allow, ask about,
> or deny."

Policy reinforces it from the other side: "Prefer the named workspace scripts (`pnpm test`,
`pnpm build`) in your `allow` list. They give the policy stable names to match rather than
freeform shell."

**Undocumented mechanics** (read from `@tanstack/ai-sandbox@0.3.4`, because the docs never say
_how_ a script is "surfaced"):

- The type is bare: `scripts?: Record<string, string>` — "Named commands the agent/user can
  invoke (e.g. `{ test: 'pnpm test' }`)" (`dist/esm/workspace.d.ts`).
- **A Script is not a tool.** There is no `run_script` tool, no script executor, and nothing in
  the package's public exports that runs one. Scripts have no runtime of their own.
- **How the agent learns about them: prose in `AGENTS.md`.** `formatWorkspaceScriptsSection`
  (exported from the package root) renders a `## Workspace scripts` markdown section as a sorted
  list of `- name → command`, and `mergeAgentsContent` appends it to the `instructions` body
  before `bootstrapWorkspace` writes the file (`dist/esm/agents-file.js`, `dist/esm/bootstrap.js`).
- **How policy consumes them: alias expansion.** `commandAliases(command, scripts)` returns "All
  equivalent forms of a command line when workspace scripts are defined: the literal command, its
  expanded script value, and any script name that expands to the same value."
  `evaluateCommand(command, policy, scripts)` matches patterns against every alias form: "policy
  patterns may match either a script name or its expanded command value (and vice versa for the
  command under test)" (`dist/esm/policy.d.ts`). Both are public exports of `@tanstack/ai-sandbox`.
- **The exact rendered form.** `formatWorkspaceScriptsSection` produces literally:

  ```text
  ## Workspace scripts

  - build → pnpm build
  - test → pnpm test
  ```

  Sorted by name; empty map renders `''`. `mergeAgentsContent(base, scripts)` joins it to the
  `instructions` body with a blank line, and returns `undefined` when there is nothing to write —
  so a workspace with `scripts` but no `instructions` still gets an `AGENTS.md` containing only
  the scripts section (`dist/esm/agents-file.js`).

- **Scripts also ride along to harness projectors.** `WorkspaceProjection` carries an optional
  `scripts?: Record<string, string>` alongside `skills`, `plugins`, `resolveSecret`, `markerPath`,
  and `root`, so a per-harness projector can render them into a native format too
  (`dist/esm/projection.d.ts`, `dist/esm/middleware.js` L237–248). No shipped projector read here
  uses that field.
- **`withSandbox` threads `workspace.scripts` into the approval path** so an `ask` decision on a
  script name resolves the same as one on the expanded command
  (`dist/esm/middleware.js`, `dist/esm/approvals.js` L29).

**Inference — what a Script _is_.** A Script in TanStack AI is a **named alias for a command
line**. It has no executor and no wire representation. It exists for exactly two purposes:

1. **Advertisement.** The names and their expansions are written into `AGENTS.md` as prose, which
   the agent CLI reads natively. That is the entire "the agent can invoke it by name" mechanism —
   the agent runs `pnpm test` (or `test`, if its shell resolves it) through its own Bash tool, the
   way it would any other command.
2. **A stable identity for policy.** `allow: ['test']` and `allow: ['pnpm test']` mean the same
   thing because `commandAliases` expands both directions.

A Script is deliberately _not_ a tool, _not_ a skill, and _not_ a capability: it adds no execution
path the agent did not already have. It narrows the _description_ of an existing path and gives
the guardrail layer a name to bind to.

**Inference — keep or drop a "Script" concept.** Worth keeping only if it earns both of those two
jobs. If a project has a policy/permission layer that would otherwise match on raw command
strings, Scripts pay for themselves as the stable name that layer binds to, and TanStack AI's
naming (`scripts: Record<string, string>` on the workspace, a `## Workspace scripts` section in
`AGENTS.md`) is a ready-made convention to copy. If there is no such matcher — or if the agent is
told about commands some other way — a Script is a `Record<string,string>` that only ever gets
rendered into a markdown list, and dropping it costs nothing that a paragraph of `instructions`
would not also buy.
