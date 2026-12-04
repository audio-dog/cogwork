## Verdict

No primary source runs the exact head-to-head cogwork needs (N single-concern reviewer *agents*
vs one consolidated reviewer over the same code diffs). The decomposition literature supports
separating *criteria*; Anthropic's production experience says the separation can live inside one
judge call; ChatEval says if you do run multiple agents, distinct personas are what pay. The cost
side is unambiguous: every additional reviewer multiplies tokens and adds findings whose marginal
precision is lower.

---

# Question 3 — Generate-then-critique vs upfront instruction
