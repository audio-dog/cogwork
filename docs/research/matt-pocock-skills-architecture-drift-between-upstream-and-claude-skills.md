## 7. Drift between upstream and `~/.claude/skills/`

Every one of the 25 installed Pocock skills differs from upstream. The local copies are dated
2026-08-05 and predate two repo-wide changes.

**(a) The em-dash purge.** Upstream removed em-dashes repo-wide
(`.changeset/remove-em-dashes-repo-wide.md`; `CLAUDE.md` now bans them). Most local/upstream diff
lines are only this. Cosmetic.

**(b) The Skill tool invocation convention. This one is behavioural.** The local copies still use
bare slash prose, which upstream explicitly identifies as unreliable:

| Local (`~/.claude/skills/`)                                                         | Upstream                                                                      |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `grill-with-docs`: "Run a `/grilling` session, using the `/domain-modeling` skill." | "Call the Skill tool twice, for \"grilling\" and \"domain-modeling\"."        |
| `grill-me`: "Run a `/grilling` session."                                            | "Call the Skill tool with \"grilling\"."                                      |
| `wayfinder`: "Always invoke the /grilling and /domain-modeling skills."             | "Always call the Skill tool twice, for \"grilling\" and \"domain-modeling\"." |
| `triage`: "run the `/grilling` and `/domain-modeling` skills together"              | "call the Skill tool twice, for \"grilling\" and \"domain-modeling\""         |
| `improve-codebase-architecture`: "run the `/grilling` skill"                        | "call the Skill tool with \"grilling\""                                       |

Upstream's own changeset says why this matters:

> A skill that names another skill in prose ("run the `/grilling` skill") does not reliably cause it
> to load. **This is the documented rough edge behind `grill-with-docs`'s most-reported problem.**

`grep -rn "Skill tool" ~/.claude/skills` returns nothing. Every installed cross-skill edge is on the
unreliable mechanism.

**(c) Substantive per-skill drift** (normalised diff lines, em-dashes ignored): `wayfinder` 74,
`diagnosing-bugs` 64, `setup-matt-pocock-skills` 60, `triage` 58, `ask-matt` 46, `prototype/UI.md` 46,
`writing-for-agents` 40. Two examples with direct bearing on this work:

- **`grilling`** upstream now shows a **two-question** round template with a `---` separator between
  questions (`.changeset/grilling-add-hr-between-questions.md`). The local copy shows one question
  and says "Each question should be formatted like so". If our griller's output format was calibrated
  against the local copy, it is calibrated against a superseded template.
- **`domain-modeling`**'s description was rewritten (§5.2). Local still carries the pre-rewrite text,
  including the "when another skill needs to maintain the domain model" caveat upstream deliberately
  dropped.

**(d) Local-only skills.** `setup-repo-config` (§3.4), `grill-afk`, and a set unrelated to this
collection (`adversarial-review`, `git-master`, `improve`, `prefactor`, `react-*`, and the
`*-agent` orchestration-daemon skills).

**Upstream's own answer to drift** is `scripts/link-skills.sh`, which symlinks each skill into
`~/.claude/skills` and `~/.agents/skills` so "a `git pull` keeps installed skills current". The local
install is a copy, not a symlink, which is why it froze.

---
