## Recommendation

For a **skill that interviews a human and relays each round to a persistent subagent**:

- Keep the skill in the **main conversation** (no `context: fork`). `AskUserQuestion` is stripped from every
  subagent, so only the main thread can ask the human.
- Spawn **one custom or `general-purpose` subagent**, let Claude name it, and keep resuming it with
  `SendMessage`. Do not use `Explore` or `Plan`: they are one-shot and return no agent ID.
- Have the subagent end each report with the questions it needs answered. It cannot block on the human; the
  main-thread skill asks, then sends the answers back with `SendMessage`.
- Write the loop as **standing instructions**, because rendered SKILL.md content enters the conversation once
  and is never re-read.
- Expect `allowed-tools` pre-approval to **clear at every human answer** — a multi-round interview is by
  definition many user messages, so put durable grants in permission settings instead.
