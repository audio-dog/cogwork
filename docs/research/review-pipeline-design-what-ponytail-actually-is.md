## What ponytail actually is

Ponytail is an **instruction ruleset, not a pipeline stage**. The core skill
([`skills/ponytail/SKILL.md`](https://github.com/DietrichGebert/ponytail/blob/main/skills/ponytail/SKILL.md))
is a persona ("a lazy senior developer… The best code is the code never written") plus a
seven-rung "ladder" the agent climbs *while generating*: does this need to exist at all (YAGNI) →
reuse what the codebase has → stdlib → native platform feature → already-installed dependency →
one line → "only then: the minimum code that works." Its persistence header reads "ACTIVE EVERY
RESPONSE. No drift back to over-building." It is delivered as always-on rule files, plugins, and
session-start hooks for ~20 harnesses ([README](https://github.com/DietrichGebert/ponytail));
in Cursor it injects via `sessionStart` hooks or an always-on `.cursor/rules/ponytail.mdc`.

The constraints are part of the ruleset:

- **Trust boundaries are exempt.** "Never simplify away: input validation at trust boundaries,
  error handling that prevents data loss, security measures, accessibility basics, anything
  explicitly requested" ([`skills/ponytail/SKILL.md`](https://github.com/DietrichGebert/ponytail/blob/main/skills/ponytail/SKILL.md)).
- **Comprehension before laziness.** The ladder "runs *after* you understand the problem, not
  instead of it"; a bug fix must be the root-cause fix.
- **A minimum check survives.** Non-trivial logic "leaves ONE runnable check behind"; the review
  skill repeats that a single smoke test "is the ponytail minimum, not bloat, never flag it for
  deletion."
