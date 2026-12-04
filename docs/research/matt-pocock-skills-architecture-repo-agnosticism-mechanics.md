## 3. Repo-agnosticism mechanics

### 3.1 The indirection, in full

The mechanism is a fixed **three-hop** chain, and every hop is quotable.

**Hop 1: the always-loaded pointer.** `setup-matt-pocock-skills` writes into whichever of
`CLAUDE.md` / `AGENTS.md` already exists:

```markdown
## Agent skills

### Issue tracker

[one-line summary of where issues are tracked]. See `docs/agents/issue-tracker.md`.

### Triage labels

[one-line summary of the label vocabulary]. See `docs/agents/triage-labels.md`.

### Domain docs

[one-line summary of layout: "single-context" or "multi-context"]. See `docs/agents/domain.md`.
```

The file-selection rule is stated as a hard invariant:

> - If `CLAUDE.md` exists, edit it.
> - Else if `AGENTS.md` exists, edit it.
> - If neither exists, ask the user which one to create; don't pick for them.
>
> Never create `AGENTS.md` when `CLAUDE.md` already exists (or vice versa); always edit the one
> that's already there.

**Hop 2: the config doc at a fixed path**, `docs/agents/<name>.md`, written from a seed template that
ships inside the setup skill folder (`issue-tracker-github.md`, `issue-tracker-gitlab.md`,
`issue-tracker-local.md`, `triage-labels.md`, `domain.md`).

**Hop 3: skills refer to the _role_, never the value.** Skills speak canonical vocabulary and let the
config doc resolve it. `triage`:

> These are canonical role names. The actual label strings used in the issue tracker may differ. The
> mapping should have been provided to you. If not, tell the user to run
> `/setup-matt-pocock-skills`.

And `triage-labels.md` is a two-column mapping table whose right-hand column the user owns: "Edit the
right-hand column to match whatever vocabulary you actually use."

The same trick handles operations, not just names. `wayfinder` never says `gh`:

> **Where the map, its child tickets, blocking, and frontier queries physically live is
> tracker-specific.** The issue tracker should have been provided to you. If not, tell the user to
> run `/setup-matt-pocock-skills`. Consult the tracker doc's "Wayfinding operations" section for how
> _this_ repo expresses them. If no tracker has been provided, default to the local-markdown tracker.

`issue-tracker-github.md` then carries the concrete `gh api` incantations under headings that are
_named after the abstract phrase the skill uses_:

> ## When a skill says "publish to the issue tracker"
>
> Create a GitHub issue.
>
> ## When a skill says "fetch the relevant ticket"
>
> Run `gh issue view <number> --comments`.

**Copy this.** Naming the config-doc section after the sentence the caller says is a very cheap,
very reliable dispatch mechanism. It survives rewording better than a path reference does.

### 3.2 Hard versus soft dependency

The most transferable rule in the whole repo, from
[`.agents/adr/0001`](https://github.com/mattpocock/skills/blob/6654f6b/.agents/adr/0001-explicit-setup-pointer-only-for-hard-dependencies.md):

> - **Hard dependency** (`to-tickets`, `to-spec`, `triage`): include an explicit one-liner: _"…
>   should have been provided to you; run `/setup-matt-pocock-skills` if not."_ Without the mapping,
>   output is wrong, not just fuzzy.
> - **Soft dependency** (`diagnose`, `tdd`, `improve-codebase-architecture`): reference "the
>   project's domain glossary" and "ADRs in the area you're touching" in vague prose only. If the
>   docs aren't there, the skill still works; output is just less sharp.
>
> The split keeps soft-dependency skills token-light and avoids cargo-culting the setup pointer into
> places where it isn't load-bearing.

Soft dependencies are also required to be **silent** when the doc is missing, which is what stops
every session opening with a nag:

> If any of these files don't exist, **proceed silently**. Don't flag their absence; don't suggest
> creating them upfront. (`domain.md`)

### 3.3 Setup as a prompt-driven interview, not a script

> This is a prompt-driven skill, not a deterministic script. Explore, present what you found, confirm
> with the user, then write.

Its exploration list is the discovery contract, and it is worth reading as a template for any
setup skill we write:

> - `git remote -v` and `.git/config`: is this a GitHub repo? Which one?
> - `AGENTS.md` and `CLAUDE.md` at the repo root: does either exist? Is there already an
>   `## Agent skills` section in either?
> - `CONTEXT.md` and `CONTEXT-MAP.md` at the repo root
> - `docs/adr/` and any `src/*/docs/adr/` directories
> - `docs/agents/`: does this skill's prior output already exist?
> - `.scratch/`: a sign that a local-markdown issue tracker convention is already in use
> - Is the `triage` skill installed? … This decides whether Section B runs at all.
> - Monorepo signals: a `pnpm-workspace.yaml`, a `workspaces` field in `package.json`…

Two design moves inside it are worth stealing:

- **Skip a section outright when exploration already settled it.** "skip the section entirely when
  exploration already settled it (Section B when `triage` isn't installed, Section C when there's no
  monorepo)". A config question for a skill you have not installed is pure friction.
- **Lead with the recommended answer.** "Lead each section with the recommended answer so the user
  can accept it in a word."

The collection also declined to build a verify mode for it, and recorded why
([`.out-of-scope/setup-skill-verify-mode.md`](https://github.com/mattpocock/skills/blob/6654f6b/.out-of-scope/setup-skill-verify-mode.md)):

> The intended workflow is: **run `/setup-matt-pocock-skills` and tell it to verify your current
> setup.** The skill is prompt-driven, so the maintainer can scope it to a verification pass … without
> needing a separate code path.

### 3.4 The local fork proves the indirection is a real seam

`~/.claude/skills/setup-repo-config/` is a local-only variant of the setup skill that writes the
same four config files **outside the target repo**:

> The slug is derived from `git remote get-url origin`: `<owner>--<repo>` … The engineering skill
> forks resolve each config file as `~/.agents/repo-config/<slug>/<file>` first, then the repo's
> committed `docs/agents/<file>`. This skill only ever writes to the external home, never to the
> repo, and never to the repo's `AGENTS.md`/`CLAUDE.md`.

That is a two-tier resolution order layered on the upstream convention without touching any consumer
skill, which is only possible because consumers reference the doc by _role_. Note the cost it pays:
with no in-repo `AGENTS.md` pointer, discovery depends entirely on the skill knowing the resolution
order. It also adds a write-location decision to its Section C, recommending the external home "when
exploration found conflicting committed doc conventions, or when the user can't commit
skill-generated files to this repo."

### 3.5 What the collection is silent on

- **No schema, no validation, no version field** on `docs/agents/*.md`. Drift between a seed template
  and a written file is handled by re-running the setup skill conversationally, and by nothing else.
- **No mechanism for a skill to _discover_ an unknown config doc.** The set of four filenames is
  hard-coded in both the setup skill and each consumer. Adding a fifth doc type means editing both
  sides. There is no "read everything under `docs/agents/`" instruction anywhere.
- **No product/roadmap document type at all.** The closest artifacts are the wayfinder map's
  `## Destination` and `## Notes` blocks, which are per-effort and live on the tracker, not in the
  repo. Our `docs/agents/technical-disposition.md` is a genuine extension of the idiom, not a copy of
  something upstream.

---
