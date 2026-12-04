## What the papers establish

**Critique loops help when feedback adds information.**
[Self-Refine (arXiv:2303.17651)](https://arxiv.org/abs/2303.17651) — same model generates,
critiques, refines — improves outputs "~20% absolute on average" across 7 tasks (GPT-3.5/GPT-4),
and "up to absolute 13%" on code tasks. Note the tasks where it shines are "tasks with
multifaceted objectives" or "hard-to-define goals, such as enhancing program readability" — the
complexity/style axis, not correctness.

**But intrinsic self-correction degrades reasoning.**
[Huang et al. (arXiv:2310.01798)](https://arxiv.org/abs/2310.01798): without external feedback,
"LLMs struggle to self-correct their responses … at times, their performance even degrades after
self-correction"; prior claimed gains "result from using oracle labels to guide the
self-correction process, and the improvements vanish" without them. The model "is more likely to
modify a correct answer to an incorrect one than to revise an incorrect answer to a correct one."
CriticGPT's related-work section agrees: self-correction succeeds "more clearly when they make
use of additional side-channel information during the correction phase."

**Upfront instruction beats post-hoc critique when the critique carries no new signal.** Huang et
al. directly: where self-correction gains came from a more informative feedback prompt, "simply
integrating the feedback into the initial instruction can yield better results, and
self-correction again decreases performance." Ponytail's benchmark is the coding-agent version of
the same result — the knowledge moved upfront (a detailed ruleset) outperformed both no
instruction and post-hoc anything, at *negative* marginal cost (Question 1).

**External trained critics genuinely find bugs.**
[CriticGPT](https://arxiv.org/abs/2407.00215): critics trained with RLHF "catch more bugs than
human contractors paid for code review"; critiques preferred over human critiques in 63% of
naturally-occurring-bug cases; Human+CriticGPT teams "write more comprehensive critiques …
while simultaneously better avoiding nitpicks and hallucinations" than the model alone.
