# A Skill of Cogwork on Codex: the turns with the one folder (2026-12-18)

Part of [a Skill of Cogwork on Codex](./cogwork-skill-to-each-harness-codex.md). Nothing here is a
decision.

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

These runs are for
[Run the turns of the Skill research that the Cursor usage limit stopped](https://github.com/audio-dog/cogwork/issues/1761).
The folder is the one of SK-02 in [the findings for the three together](./cogwork-skill-to-each-harness-findings.md). It holds two
Skills: `cogwork-probe-stack` is one file, and `cogwork-probe-relations` has a second file,
`reference.md`, which holds its code word. The extra root is `<folder>/.agents/skills`. The script is
`codex/one-folder-turn.mjs`, and the rows are in `codex/one-folder-turn-results.jsonl`. Each run:
`codex-cli 0.179.0`, `gpt-6-luna`, effort `low`, `ephemeral`, `read-only`, `approvalPolicy: "never"`,
with the MCP servers of the person off. 4 model turns.

- **SK-CX-22 [R]** A real turn loads a Skill from the one folder. `skills/list` gave
  `cogwork:cogwork-probe-stack` and `cogwork:cogwork-probe-relations`, with scope `user`. With only
  the question, the reply had the code word in 2 of 2 turns. In the turn for `cogwork-probe-stack`
  the first command read a wrong path, `~/.agents/skills/cogwork-probe-stack/SKILL.md`, and the third
  command read the correct path. This is the wrong path of SK-CX-06 again, and here the agent
  recovered.
- **SK-CX-23 [R]** An input item `{ "type": "skill", "name": "cogwork:cogwork-probe-stack", "path" }`
  works with the name that has the prefix. The path is the one that `skills/list` gave. The reply had
  the code word, with no command. 1 of 1 turn.
- **SK-CX-24 [R]** The agent reads a second file of a Skill with the shell. The text of the Skill
  names `reference.md`. The agent ran `cat <folder>/.agents/skills/cogwork-probe-relations/reference.md`
  (exit code 0), and the reply had the code word of that file. 2 of 2 turns: with only the question,
  and with the `skill` item. Codex sent no approval request.
- **SK-CX-25 [R]** The writes did not change. No file in the working folder or in `~/.agents`. In
  `~/.codex`: the logs and the state files of "What Codex writes". No turn called a tool of the
  person.
