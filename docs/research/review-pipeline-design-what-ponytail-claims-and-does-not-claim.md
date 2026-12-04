## What ponytail claims — and does not claim

Ponytail **does not claim that a separate simplification pass beats upfront instruction**. Its
central benchmark tests the opposite axis: the always-on ruleset versus (a) no skill, (b) a
terse-prose control skill ("caveman"), and (c) a bare seven-word upfront prompt ("Follow YAGNI
principles, and prefer one-liner solutions"). The
[2026-06-18 agentic writeup](https://github.com/DietrichGebert/ponytail/blob/main/benchmarks/results/2026-06-18-agentic.md)
— rebuilt after a critique of the earlier single-shot benchmark, with headless Claude Code
sessions (Haiku 4.5, n=4) on a real FastAPI+React repo, scored on `git diff` added lines — found:

| arm                    | LOC (12 feature tasks) |     cost |     time | safe rate (20 adversarial runs) |
| ---------------------- | ---------------------: | -------: | -------: | ------------------------------: |
| baseline (no skill)    |                      — |        — |        — |                            100% |
| caveman (terse prose)  |                   −20% |      +3% |      +2% |                            100% |
| **ponytail (ruleset)** |               **−54%** | **−20%** | **−27%** |                        **100%** |
| yagni one-liner prompt |                   −33% |     −21% |     −30% |                         **95%** |

The two claims that matter for pipeline design:

1. **A rich ruleset is consistent where a short prompt is erratic.** The one-liner prompt won on
   one task and landed _above_ baseline on three others; "the plugin is consistent; the
   seven-word prompt is not." The −54% is the honest mean; per task it runs from ~0% (irreducible
   backend CRUD — "it does not invent savings where there are none") to −94% (date picker, where
   a native input replaces a custom build).
2. **Judgment-free minimization cuts guards.** The only arm that dropped a safety check (a path
   traversal guard, 1 run in 20) was the bare one-liner prompt; ponytail's trust-boundary
   exemption kept the ~3 guard lines. The writeup itself calls the safety result "a floor, not a
   dramatic result."

Honest caveats from the repo's own materials: the benchmark is one model (Haiku 4.5) and n=4;
an independent Cursor-SDK benchmark linked from the
[benchmarks README](https://github.com/DietrichGebert/ponytail/blob/main/benchmarks/README.md)
found ponytail "can also raise tool calls and cost on completion-forced tasks" (the ladder
deliberates every turn); and an independent 480-build benchmark found it "trims everyday
bad-input handling on 5/24 tasks" — the guard-preservation rule is not airtight at the margins.

**Relevance to cogwork (inference):** cogwork's code-simplifier — a separate post-gate subagent
that _edits_ code — differs from its inspiration in both placement (post-hoc vs during
generation) and authority (edits vs delete-list). Ponytail's design puts minimalism upstream
where it also saves generation cost and time, and keeps the review artifact cheap, single-shot,
and non-mutating.

---

# Question 2 — Focused single-concern reviewers vs one consolidated reviewer
