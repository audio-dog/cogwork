# Structuring the in-run code-review stage: what the primary sources actually support

Date: 2026-09-23.

**Scope and method.** Six questions about the review stage that runs inside an autonomous
implementation run (after code is written, before the PR opens), answered against primary sources
only: the [ponytail repository](https://github.com/DietrichGebert/ponytail) itself (README, skill
files, and benchmark writeups, `main` as of this date), Anthropic's engineering blog and Claude
Code docs (`anthropic.com/engineering/*`, `code.claude.com/docs/en/*`), OpenAI's
[A Practical Guide to Building Agents](https://cdn.openai.com/business-guides-and-resources/a-practical-guide-to-building-agents.pdf)
and Agents SDK docs (`openai.github.io/openai-agents-python/*`), peer-reviewed or arXiv-published
papers cited by arXiv ID, Google's Tricorder paper (ICSE 2015), and first-party tool docs
(Anthropic's `claude-code-security-review` action, Semgrep CI docs). Claims I could not ground in
a primary source are marked **(inference)** or flagged as thin. The current cogwork pipeline this
research is for: `packages/engine/operating-instructions/implement-agent/INSTRUCTIONS.md` runs
code-simplifier after the gate, then rule-reviewer, /adversarial-review (security-auditor +
complexity-skeptic), /review-bugbot, and /code-review, then "implement any findings" with no
round cap.

---

- [TL;DR](./review-pipeline-design-tl-dr.md)
- [What ponytail actually is](./review-pipeline-design-what-ponytail-actually-is.md)
- [The review pass: on-demand, diff-scoped, report-only](./review-pipeline-design-the-review-pass-on-demand-diff-scoped-report-only.md)
- [What ponytail claims — and does not claim](./review-pipeline-design-what-ponytail-claims-and-does-not-claim.md)
- [Evidence for decomposition](./review-pipeline-design-evidence-for-decomposition.md)
- [Evidence against, and the costs](./review-pipeline-design-evidence-against-and-the-costs.md)
- [Verdict](./review-pipeline-design-verdict.md)
- [What the papers establish](./review-pipeline-design-what-the-papers-establish.md)
- [The three reviewer placements](./review-pipeline-design-the-three-reviewer-placements.md)
- [(a) Cheap model for mechanical checks, strong model for judgment](./review-pipeline-design-a-cheap-model-for-mechanical-checks-strong-model-for.md)
- [(b) Shared implementer context vs clean context with the diff](./review-pipeline-design-b-shared-implementer-context-vs-clean-context-with-the-diff.md)
- [Source list](./review-pipeline-design-source-list.md)
