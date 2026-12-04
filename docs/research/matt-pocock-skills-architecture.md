# How mattpocock/skills is architected

Date: 2026-08-24. Primary source: [mattpocock/skills](https://github.com/mattpocock/skills) at
commit [`6654f6b`](https://github.com/mattpocock/skills/commit/6654f6b60cd9d5be8b54c6fafe44346dabeb3b76)
(cloned and read on disk), plus the older copies installed at `~/.claude/skills/`.

**Question:** We are designing a durable _product context_ document for this repo, consumed by the
AFK grilling workflow (a `griller` subagent interviews an `understudy` subagent that answers in the
maintainer's place from the repo's written record). How is Matt Pocock's collection architected, so
we can wire the new doc in the same idiom and keep the workflow repo-agnostic?

**TL;DR:** The collection is a two-layer system. A **vocabulary layer** of small model-invoked
primitives (`grilling`, `domain-modeling`, `codebase-design`, `research`, `prototype`) that other
skills call by name, and an **orchestration layer** of user-invoked skills that compose them. Every
repo-specific fact is reached through one indirection: `AGENTS.md` / `CLAUDE.md` carries an
`## Agent skills` section of one-line pointers to `docs/agents/*.md`, which a run-once user-invoked
setup skill writes from seed templates. Documents are created **lazily**, kept alive by being read
on every run of the skills that consume them and updated **inline** at the moment a decision lands,
and each document type carries an explicit bar for when it earns the right to exist. Subagents are
never defined as files: there is no `.claude/agents/` in the repo at all; a parent skill constructs
each subagent's prompt and either pastes material in or names what to go read, deliberately.

For our case the copyable idiom is exact: **product context is a soft-dependency doc, pointed at
from `AGENTS.md`, resolved by name rather than by path, written lazily, and updated inline by the
skill that resolves the decision.** This repo already does most of it: `AGENTS.md` carries the
`## Agent skills` block and `docs/agents/technical-disposition.md` is already a fourth pointer in
that block.

---

- [1. Composition topology](./matt-pocock-skills-architecture-composition-topology.md)
- [2. The doc-writing convention](./matt-pocock-skills-architecture-the-doc-writing-convention.md)
- [3. Repo-agnosticism mechanics](./matt-pocock-skills-architecture-repo-agnosticism-mechanics.md)
- [4. Subagent conventions](./matt-pocock-skills-architecture-subagent-conventions.md)
- [5. Frontmatter and description conventions](./matt-pocock-skills-architecture-frontmatter-and-description-conventions.md)
- [6. How a document earns the right to exist](./matt-pocock-skills-architecture-how-a-document-earns-the-right-to-exist.md)
- [7. Drift between upstream and ~/.claude/skills/](./matt-pocock-skills-architecture-drift-between-upstream-and-claude-skills.md)
- [8. What this means for the product-context doc](./matt-pocock-skills-architecture-what-this-means-for-the-product-context-doc.md)
- [Sources](./matt-pocock-skills-architecture-sources.md)
