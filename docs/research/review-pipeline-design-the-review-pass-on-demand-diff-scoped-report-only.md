## The review pass: on-demand, diff-scoped, report-only

`/ponytail-review`
([`skills/ponytail-review/SKILL.md`](https://github.com/DietrichGebert/ponytail/blob/main/skills/ponytail-review/SKILL.md))
is a _complement_ to the always-on ruleset, invoked on demand, and its design is tightly bounded:

- **Scope:** the current diff, "over-engineering and complexity only. Correctness bugs, security
  holes, and performance are explicitly out of scope. Route them to a normal review pass."
- **Output:** one line per finding in a fixed format (`L<line>: <tag> <what>. <replacement>.`)
  with five tags (`delete:`, `stdlib:`, `native:`, `yagni:`, `shrink:`), ending with a single
  metric: `net: -<N> lines possible.`
- **Report-only:** "Does not apply the fixes, only lists them."
- **Early exit:** "If there is nothing to cut, say `Lean already. Ship.` and stop." There is no
  loop — one pass, one delete-list.

`/ponytail-audit` is the same design repo-wide, "one-shot report, does not apply fixes"
([`skills/ponytail-audit/SKILL.md`](https://github.com/DietrichGebert/ponytail/blob/main/skills/ponytail-audit/SKILL.md)).
