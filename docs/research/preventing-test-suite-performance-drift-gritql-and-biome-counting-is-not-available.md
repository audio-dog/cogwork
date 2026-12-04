## 1. GritQL and Biome: counting is not available

### The measured answer: no

Every claim here comes from running the Biome binary in this worktree (`biome --version` →
`2.5.11`) against a fixture with a `describe` containing exactly three `it()` calls, with a config
loading one plugin and no built-in rules.

**Accumulation does not aggregate across matches.** The canonical counting idiom compiles and runs,
but produces the wrong number:

```grit
`describe($name, $body)` where {
  $count = 0,
  $body <: contains `it($t, $f)` where { $count += 1 },
  $count <: 3,                     // never matches
  register_diagnostic(span = $name, message = "…")
}
```

With three `it()` calls, `$count <: 3` does not fire and `$count <: 1` **does**. The list form
behaves identically: `$calls = []` then `$calls += $t` then `length(target = $calls) <: 1` fires,
`<: 3` does not, `<: 0` does not. `contains` binds its metavariables once, so the accumulator is
written once. This is the failure mode that matters most, because it is **silent** — the pattern
compiles, runs, and reports a plausible-looking wrong count.

**`bubble` cannot rescue it.** `bubble($calls)` (piercing) and bare `bubble` both abort at runtime
with `count errored: Variable $calls is not bound`, surfaced as an `info` diagnostic, not an error.
Upstream GritQL documents `bubble` precisely as the way to stop a metavariable locking to its first
binding ([Grit: bubble](https://docs.grit.io/language/bubble)), and documents piercing with
`bubble($name)` — but Biome's engine does not bind the outer accumulator inside the bubble.

**Numeric ordering predicates do not compile.** `$n > 2`, `$n >= 2` — even on a plain `$n = 5` with
no accumulation — fail with `Error(s) during loading of plugins: Failed to compile the Grit plugin`.
These are real grammar productions (`GritPredicateGreater`, `GritPredicateGreaterEqual`,
`GritPredicateLess`, `GritPredicateLessEqual` in the Biome GritQL grammar vendored at
`.repos/biome-effect-linting-rules/rules/gritql.ungram:399-402,470-488`), so this is an
unimplemented compiler path, not a syntax error on my part. Only `<:` match-style comparison works:
`length(target = [1, 2, 3]) <: 3` fires and `<: 9` correctly does not — so `length()` itself is
implemented, and equality against a fixed number works.

**Diagnostic messages do not interpolate.** `register_diagnostic(span = $name, message = "name is
$name")` prints the literal text `name is $name`. Even a plain snippet metavariable is not
substituted. A counting rule could therefore not report the count it found.

Net: the three ingredients of an aggregate assertion — accumulate, count, compare — are
individually present and jointly unusable. **Counting or aggregate assertions over a file are not
expressible in Biome 2.5.11's GritQL.** Do not attempt a "max N tests per file" or "max N lines per
file" Grit plugin.

### What the docs say, and why they were not enough

Biome's plugin docs carry no limitations section and state only that "GritQL support in Biome is
actively being worked on… some features are still outright missing"
([Biome: GritQL reference](https://biomejs.dev/reference/gritql/),
[Biome: linter plugins](https://biomejs.dev/linter/plugins/)), deferring to the tracking issue.
That issue lists **multifile patterns** and **sequential patterns** as not implemented, marks
built-in Grit functions as partially supported with "exact coverage is unclear", and states plainly
that "Biome doesn't support JS functions inside GritQL"
([biomejs/biome#2582](https://github.com/biomejs/biome/issues/2582)) — which closes off the escape
hatch Grit itself offers, where "JavaScript functions can implement custom math logic"
([Grit: functions](https://docs.grit.io/language/functions)). Upstream Grit documents `length` and
list accumulation with `+=` ([Grit: patterns](https://docs.grit.io/language/patterns)) but its
`where`-clause reference documents only `<:`, `!`, `and`, `or`, `if` and `=`
([Grit: conditions](https://docs.grit.io/language/conditions)) — no arithmetic. The maintainer's own
vendored rule guidance already reached the same conclusion by a different route: "Avoid unsupported
features such as rewrites, suppressions, and multi-file matches. Prefer simple captures plus
`contains` checks when variadic or nested bindings fail"
(`.repos/biome-effect-linting-rules/docs/rule-guidance.md:22`).

### What Biome _can_ enforce natively, and does not today

All verified with `biome explain <rule>` against the local 2.5.11 binary. None of these appear in
`biome.json`, whose linter block sets only `preset: "recommended"`, one `style` rule and one
`nursery` rule (`biome.json:14-30`).

Bounding size and complexity:

| Rule                             | Group        | Default severity | Note                                                                                                            |
| -------------------------------- | ------------ | ---------------- | --------------------------------------------------------------------------------------------------------------- |
| `noExcessiveLinesPerFunction`    | `complexity` | `info`           | "Restrict the number of lines of code in a function." `maxLines` default 50. Counts the function **body** only. |
| `noExcessiveCognitiveComplexity` | `complexity` | `info`           | Cognitive-complexity score per function, threshold default 15.                                                  |

There is **no built-in rule bounding whole-file line count**, and no `nursery` rule specific to test
files.

Test hygiene — Biome ships a whole `test` **domain**, and each of these rules "is enabled when one
of these dependencies are detected: … `vitest@>=1.0.0`", which this repo satisfies in every package:

| Rule                          | Group        | Default severity    | Recommended for the domain |
| ----------------------------- | ------------ | ------------------- | -------------------------- |
| `noExcessiveNestedTestSuites` | `complexity` | `info`              | no                         |
| `noFocusedTests`              | `suspicious` | `warn` (unsafe fix) | yes                        |
| `noSkippedTests`              | `suspicious` | `warn` (unsafe fix) | no                         |
| `noDuplicateTestHooks`        | `suspicious` | `error`             | yes                        |
| `noExportsInTest`             | `suspicious` | `error`             | yes                        |
| `noMisplacedAssertion`        | `suspicious` | `warn`              | no                         |
| `noDoneCallback`              | `style`      | `info`              | no                         |

None of these bound _speed_. `noExcessiveNestedTestSuites` is the closest structural proxy, and
`noFocusedTests` is the one that protects correctness rather than time. The relevant conclusion for
the drift question: the 27 committed Grit plugins and their fixture tests
(`biome.json:32-60`, `configs/lint/tests/rules.test.mjs`) prove custom static rules are cheap
_here_ — but static analysis cannot express the property in question, and Biome's own size rules
bound functions, not test files or suite duration.
