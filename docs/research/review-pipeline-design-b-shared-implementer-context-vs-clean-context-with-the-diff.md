## (b) Shared implementer context vs clean context with the diff

Every relevant primary source lands on clean context; none recommends sharing:

- [Claude Code best practices](https://www.anthropic.com/engineering/claude-code-best-practices):
  the adversarial review step exists so that "the agent doing the work isn't the one grading it";
  the reviewer "sees only the diff and the criteria you give it, not the reasoning that produced
  the change, so it evaluates the result on its own terms"; and across sessions, "a fresh context
  improves code review since Claude won't be biased toward code it just wrote."
- [Claude Code subagents docs](https://code.claude.com/docs/en/sub-agents): subagents run "in its
  own context window," used when side work "would flood your main conversation" — context
  isolation is the feature's stated purpose, for "improved context management."
- [Anthropic multi-agent post](https://www.anthropic.com/engineering/multi-agent-research-system):
  "Each subagent also provides separation of concerns — distinct tools, prompts, and exploration
  trajectories — which reduces path dependency."
- The bias literature gives the mechanism: self-preference correlates with self-recognition
  ([Panickssery et al.](https://arxiv.org/abs/2404.13076)); handing the reviewer the implementer's
  reasoning maximizes recognition **(inference)**.

One caveat the clean-context camp doesn't address: a diff-only reviewer lacks the brief. Claude
Code's own recommended prompt shape compensates by passing the plan explicitly ("review the rate
limiter diff against PLAN.md") — clean context does not mean context-free; it means *curated*
inputs (diff + brief + criteria) rather than inherited history.

---

# Question 6 — Risk-based review selection

The precedent from production static-analysis platforms is **always-run but diff-scoped and
noise-budgeted**, with *which analyzers* selected by what the change touches — not skipping
review categories on a risk heuristic:

- **Google Tricorder** ([ICSE 2015](https://research.google/pubs/tricorder-building-a-program-analysis-ecosystem/),
  [PDF](https://static.googleusercontent.com/media/research.google.com/en//pubs/archive/43322.pdf)):
  results surface "at code review time" with a hard noise budget — "We still enforce a very low
  effective false positive rate here (< 10%). Additionally, we only display results for most
  analyses on changed lines by default; this keeps analysis results relevant." An "effective
  false positive" is defined from the developer's side: "any report that they did not want to
  see," even if technically correct. Analyzer *dispatch* is driven by the change: FILES analyzers
  fire on the snapshot's file list, DEPS analyzers on the computed set of affected build targets,
  COMPILATION analyzers per compiled unit — selection by change content is built into the
  architecture. The platform has a "contract with analyzer writers about when we may remove"
  analyzers, developers click NOT USEFUL / PLEASE FIX on every finding, and "we were able to
  remove or improve low-priority checks" from that feedback loop. Pre-submit blocking checks are
  held to a stricter bar: "the effective false positive rate must be essentially zero."
- **Semgrep CI docs** ([Customize your CI job](https://semgrep.dev/docs/deployment/customize-ci-jobs)):
  the standard deployment splits by trigger, not risk: "diff-aware scans, which scan pull
  requests or merge requests in feature branches" against a `SEMGREP_BASELINE_REF`, plus
  scheduled full scans on trunk "at the least intrusive time."
- **Anthropic's [claude-code-security-review action](https://github.com/anthropics/claude-code-security-review)**:
  runs on every PR, but is "Diff-Aware … only analyzes changed files," and ships a dedicated
  false-positive filtering stage that categorically drops FP-prone finding classes (DoS, rate
  limiting, resource exhaustion, "generic input validation without proven impact") — noise
  management by *finding-class exclusion*, tunable per project.
- **Effort scaling by task complexity is vendor-documented for agents generally.**
  [Anthropic's multi-agent post](https://www.anthropic.com/engineering/multi-agent-research-system):
  "Agents struggle to judge appropriate effort for different tasks, so we embedded scaling rules
  in the prompts. Simple fact-finding requires just 1 agent with 3-10 tool calls … complex
  research might use more than 10 subagents" — explicit rules "prevent overinvestment in simple
  queries, which was a common failure mode." The
  [routing workflow](https://www.anthropic.com/engineering/building-effective-agents) (classify,
  then send to specialized handling, including cheaper paths for easy inputs) is the same
  pattern as a pre-review risk classifier.
- **Ponytail's review skill** is itself concern-routed: complexity findings here, "route
  [correctness bugs, security holes] to a normal review pass, not this one"
  ([`skills/ponytail-review/SKILL.md`](https://github.com/DietrichGebert/ponytail/blob/main/skills/ponytail-review/SKILL.md)).

**Where the evidence is thin:** I found no vendor agent guide, Google/Meta publication, or SAST
doc that recommends *skipping* the security pass when a diff doesn't touch trust boundaries. The
documented practice everywhere is: run on every change, but scope the work to the diff, dispatch
analyzers by what the change contains (language/targets), and spend the real engineering effort
on false-positive budgets. A risk classifier that selects reviewers would be a composition of
documented patterns (routing + effort-scaling rules + Tricorder-style dispatch) rather than a
documented pattern itself **(inference)**.

---

# Implications for the option space

The current pipeline (five-plus reviewer passes, edit-making simplifier, unbounded "implement any
findings" rounds) sits at the expensive corner of every tradeoff above: maximal fan-out (~15×
token pattern, low marginal precision per added critic), post-hoc simplification (against
ponytail's own design), and an uncapped loop (against both vendors' explicit guidance). Mapping
the evidence onto the four options:

**(a) Keep all focused reviewers, one bounded fix round.** The bounded round is the
best-supported single change in this list — every documented evaluator loop has a cap and/or a
"do not go for perfection" bar (Question 4), and the deterministic gate is the only re-check the
evidence requires after fixes. But keeping *all* reviewers keeps the duplication (simplifier and
complexity-skeptic share a charter; rule-reviewer overlaps the two-axis standards review) and
keeps paying ~N× tokens for findings whose precision falls as their count rises (CriticGPT's
comprehensiveness/nitpick curve). Capping rounds fixes the wall-time multiplier, not the fan-out
multiplier.

**(b) Consolidate to two reviewers.** Directly supported by Anthropic's production judge result
(one call, five rubric criteria, "most consistent and aligned with human judgements") and OpenAI's
"maximize a single agent's capabilities first," while still honoring the one decomposition the
literature insists on: criteria must be *named and distinct* in the prompt (G-Eval, BSM), and if
multiple agents run, their personas must differ (ChatEval). A natural two-way split the sources
suggest: one mechanical/rules reviewer (classification-shaped, cheap-model eligible per the
cascade guidance) and one judgment reviewer (spec fit + security + design, strong model, clean
context with diff + brief). Risk: BSM's +26% agreement came from *more* decomposition, not less —
consolidation trades some per-criterion focus for consistency and cost; no source measures the
exact midpoint.

**(c) Risk-based selection of reviewers.** Half-supported. Diff-scoping every reviewer and
dispatching by change content (Tricorder's FILES/DEPS/COMPILATION model; cogwork's existing
"composition review only when the diff touches `.tsx`" rule is already this) is solidly
precedented. Skipping the security pass entirely on low-risk diffs is not: the SAST precedent
runs security on every change and manages cost by scoping and FP budgets instead. A cheap
classifier that *scales* review effort (Anthropic's embedded scaling rules) is the defensible
version; a classifier that *zeroes* a concern is the undocumented one — and the classifier itself
becomes a new failure surface **(inference)**.

**(d) Merge simplifier + complexity-skeptic into one report-only minimalist reviewer.** The
option with the cleanest primary-source pedigree, because it is literally ponytail's design:
`/ponytail-review` is one diff-scoped complexity hunter, single-concern, report-only ("does not
apply the fixes"), with an early exit ("Lean already. Ship.") and a single net-lines metric. It
also honors the counter-evidence: report-only avoids an editing pass whose upstream (generation
under a minimalist ruleset) is where ponytail's measured wins actually come from, and merging
kills the one clear charter overlap. The evidence adds two riders: move the minimalist ruleset
*into the implementer's upfront instructions* (ponytail's benchmark, Huang et al.'s
fold-feedback-upfront result) so the reviewer catches residue rather than doing the work, and
keep the trust-boundary/minimum-test exemptions in both places, since judgment-free minimization
measurably cuts guards.

These are compatible: (d) plus the bounded round from (a), with (b)'s consolidation applied to
the remaining correctness/spec/security reviews and (c) limited to diff-scoped dispatch, uses
each pattern only where a primary source actually supports it.

---
