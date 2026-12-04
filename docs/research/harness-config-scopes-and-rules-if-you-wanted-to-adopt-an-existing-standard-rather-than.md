## 13. If you wanted to adopt an existing standard rather than invent one

**What you would adopt:** `AGENTS.md`, plus the *de facto* convention that a repo-root file is
combined with nested files closer to the work, plus — for the lazily-loaded half — `SKILL.md` with
`name` and `description` frontmatter, which Claude Code, Codex, opencode, and Cursor all read from
some `skills/<name>/SKILL.md` path. Those two files are the only genuinely portable artefacts.

**What that fails to express** — every item below has to be invented or borrowed from one vendor:

1. **Path scoping.** "Apply this only to `src/api/**/*.ts`." Claude Code's `paths:` and Cursor's
   `globs:` are two different field names, in two different files, with two different trigger
   semantics (file-read vs in-context). Codex and opencode have neither.
2. **Conditional / agent-requested activation.** Cursor's `description`-driven relevance evaluation
   has no counterpart in any other rules format; the nearest portable analogue is a Skill, which is a
   different lifecycle (model-invoked tool call, not context injection).
3. **Precedence between user-global, project, and organization tiers.** AGENTS.md says nothing about
   a `~/` file. Every tool invented one, and they disagree on whether the global file *merges* with
   the project file (Codex: yes, separated by a literal `--- project-doc ---`) or is a *fallback*
   (opencode global: first hit wins, only one file).
4. **Concatenate vs nearest-wins.** The convention says nearest-wins; Codex and Claude Code both
   concatenate everything. A repo author cannot know which they will get.
5. **Exclusion.** Only Claude Code has `claudeMdExcludes`. In a monorepo where an ancestor
   `AGENTS.md` belongs to another team, the convention offers no escape hatch.
6. **Size and truncation behaviour.** Codex silently truncates mid-file at 32 KB; Claude Code skips a
   file over 4 MiB entirely. A rule that is present under one harness is absent under another.
7. **Imports / composition.** `@path` imports with a 4-hop limit are Claude Code-only. opencode's
   `instructions[]` globs are opencode-only and live in JSON config, not in the markdown.
8. **Trust and provenance.** Codex refuses all project instructions in an untrusted project
   (`core/src/agents_md.rs:64`); Claude Code shows an approval dialog for project-file imports that
   resolve outside the working directory. The convention has no notion of instruction files as
   untrusted repository content.
9. **Any enforcement semantics at all.** Claude Code states the boundary plainly: memory files are
   "context, not enforced configuration … To block an action regardless of what Claude decides, use a
   PreToolUse hook instead." Nothing in the rules-file world is a policy language; Codex's
   `requirements.toml` and `.rules` exec policy are the only *enforced* layer in any of these
   systems, and they are TOML, not Markdown.

**(inference)** The honest summary for a build-vs-adopt decision: adopt `AGENTS.md` as the plain-prose
entry point — it costs nothing, it is what 60 k repos already ship, and every harness either reads it
or can be made to with a symlink. Then accept that **applicability metadata is not standardized and
will not be soon**, and pick *one* vendor's shape to imitate rather than inventing a third. Claude
Code's `paths:` frontmatter on `.claude/rules/*.md` is the better model to imitate if the priority is
enforced-ish scoping with an exclusion mechanism; Cursor's `.mdc` is the better model if the priority
is description-driven activation. They are not reconcilable in one file, because Cursor's own docs say
`alwaysApply: true` *ignores* `globs` and `description`.

---
