## (a) Cheap model for mechanical checks, strong model for judgment

- **Claude Code [subagents docs](https://code.claude.com/docs/en/sub-agents):** an explicit
  purpose of subagents is to "control costs by routing tasks to faster, cheaper models like
  Haiku."
- **Anthropic's routing workflow** ([Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)):
  "Routing easy/common questions to smaller, cost-efficient models like Claude Haiku 4.5 and
  hard/unusual questions to more capable models."
- **OpenAI [practical guide](https://cdn.openai.com/business-guides-and-resources/a-practical-guide-to-building-agents.pdf):**
  "Not every task requires the smartest model — a simple retrieval or intent classification task
  may be handled by a smaller, faster model, while harder tasks like deciding whether to approve
  a refund may benefit from a more capable model." Recommended procedure: baseline everything on
  the most capable model, then "try swapping in smaller models to see if they still achieve
  acceptable results … you can diagnose where smaller models succeed or fail."
- **Specialization beats scale for critics.** [CriticGPT](https://arxiv.org/abs/2407.00215):
  CriticGPT "was fine-tuned with less compute than ChatGPT," yet matching its bug-catch rate by
  scale alone "would require around a 30x increase in pre-training compute." The relevant limit:
  in a math setting where finding solutions took far more compute than critiquing them, "critics
  couldn't spot the resulting bugs" — a much weaker critic than the generator does hit a floor on
  hard content.

Mechanical rule-checking (does the diff violate a written, named rule?) is closer to the
classification end of that spectrum, so the vendor cascade guidance applies to it; judgment
review (spec fit, security reasoning) is the "harder tasks" end **(inference — no source
benchmarks rule-checking specifically)**.
