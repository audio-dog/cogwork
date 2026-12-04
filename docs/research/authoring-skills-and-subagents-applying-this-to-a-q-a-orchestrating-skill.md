## Applying this to a Q&A-orchestrating skill

Documented pieces, assembled:

1. Skill lives at `.claude/skills/<name>/SKILL.md`, no `context: fork`, so it runs on the main thread and keeps
   `AskUserQuestion`. Set `disable-model-invocation: true` if it should only start when the human types `/<name>`.
2. Body written as standing instructions describing the whole loop, under 500 lines, with the long persona or
   principles corpus in sibling files referenced one level deep (progressive disclosure level 3).
3. Round 1: spawn a custom subagent (or `general-purpose`) with everything it needs in the Agent prompt —
   nothing else crosses the boundary. Let Claude name it so later sends can address it by name; keep the agent
   ID as the collision-proof address.
4. The subagent returns a report ending with its questions. It cannot ask the human itself.
5. The skill asks the human with `AskUserQuestion` (1–4 questions, 2–4 options each).
6. Round N: `SendMessage` to the agent's name/ID. It auto-resumes with full prior context; as of v2.1.198 it
   reads the message as ordinary task direction.
7. Repeat. No documented round cap. Watch subagent auto-compaction on long interviews and the fresh
   concurrency slot each resume consumes.

Two inferences, flagged as such:

- **Inferred:** because `allowed-tools` clears at every user message and an interview is many user messages,
  durable pre-approval belongs in permission settings rather than skill frontmatter. The two facts are
  documented; the conclusion is mine.
- **Inferred:** because the parent needs each round's answer before asking the human, the Agent tool's
  `run_in_background: false` is the right call for the initial spawn where fork mode permits it — but under
  interactive fork mode "Claude can't ask for the foreground," so the loop must tolerate background completion
  notifications. The constraint is documented; the design consequence is mine.
