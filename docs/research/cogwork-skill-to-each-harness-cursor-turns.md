# A Skill of Cogwork on Cursor: the turns of 2026-12-18

Part of [a Skill of Cogwork on Cursor](./cogwork-skill-to-each-harness-cursor.md). SK-U-01 to SK-U-18
are in [the findings](./cogwork-skill-to-each-harness-cursor-findings.md). Nothing here is a decision.

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. "The bundle" is
`node_modules/@cursor/sdk/dist/esm/187.js` of 1.6.0.

These runs are for
[Run the turns of the Skill research that the Cursor usage limit stopped](https://github.com/audio-dog/cogwork/issues/1761).
The account had usage again. 33 runs sent 34 turn requests, and 33 of them got a reply of the model
`composer-2.5`. `@cursor/sdk` 1.6.0, with the same instrumented copy. Three files have one line
for each run, with the reply, each tool call, each approval request, and the writes:
`turn-results-native-option.jsonl`, `turn-results-second-paths.jsonl` and
`turn-results-permission-modes.jsonl`.

Two Skills are new in the probe. `cogwork-probe-relations` has a second file, `reference.md`, and
only that file holds its code word. `cogwork-probe-hidden` has `disable-model-invocation: true`. "The
one folder" is the folder of SK-02 in [the findings for the three together](./cogwork-skill-to-each-harness-findings.md): the root holds
`.claude-plugin/plugin.json` and `.agents/skills/<name>/SKILL.md`.

**SK-U-19. The agent loads a Skill of a `dirs` root with no line in the instructions [R].** The
options are `dirs: [<root>]` and `settingSources: ["project"]`. The message is only the question. The
reply had the code word in 8 of 8 turns: `dirs-agents` (3 turns), `dirs-cursor`, `dirs-two-roots`,
`dirs-sandbox`, `one-folder` and `one-folder-second-file`. **The tool call that loads the Skill is
`read`, with the absolute path of the `SKILL.md`** (`Read` in the transcript). Cursor has no skill
tool: the model gets the list of skills and reads the file. The read made no approval request, with
the sandbox off and on. In a second turn of one agent, "List the name of each skill" gave
`cwd-probe, cogwork-probe-stack` with no tool call, so the model has the names [R].

**SK-U-20. `/<name>` at the start of a message is text for the model [R, S].** The message was
`/cogwork-probe-stack` and no more. The agent read the `SKILL.md` with `read`, and the reply had the
code word [R, 1 of 1]. The transcript has the text unchanged, in `<user_query>`. The bundle has no
code that reads a `/` at the start of a message [S: the string `slashCommand` is absent]. For
`/cogwork-probe-absent`, a name that no Skill has, the agent made 12 `glob`, `grep` and `read` calls
in the two workspace folders, and then said that no Skill has the name. So what t3code sends works,
because the model knows the name. It is not a call that the SDK or the service makes sure of.

**SK-U-21. `disable-model-invocation` takes a Skill out of the list of the model, and `/<name>` does
not put it back [R, S].** The SDK sends such a Skill to the service with `disableModelInvocation`
[S, the bundle], and it is in `agentSkills` of the request context [R]. For `/cogwork-probe-hidden`
the agent did not read the file directly. It made `glob` and `grep` calls in the workspace folders,
found the file, and read it. A question with no `/` gave the same search. The reply had the code word
in the two turns, but only because the root is a workspace folder that the agent can search. For such
a Skill, the sure path is the one of t3code: the text of the `SKILL.md` in the message [S].

**SK-U-22. A custom tool loads the Skill with no setting source [R].** With `settingSources: []` and
`local.customTools`, the agent called `skill-list` and then `skill-load` on the server
`custom-user-tools`, and the reply had the code word. 1 of 1 turn with the sandbox off, and 1 of 1
with the sandbox on. `onToolApproval` got no request: a custom tool never asks [S, R].

**SK-U-23. An inline MCP server loads the Skill, and each call asks [R].** The agent called
`skill-list` and `skill-load` on the server `cogwork`, and the reply had the code word: 1 of 1 turn
with the sandbox off, and 1 of 1 with the sandbox on. Each call made one request of the kind `mcp` to
`onToolApproval`, and the probe approved it. So on 1.6.0 the handler approves an MCP call that the
sandbox refused on 1.5.5. With the name of the Skill in the `instructions` of the server, the agent
called `skill-load` directly, with no `skill-list` call [R, 1 of 1].

**SK-U-24. A line with the path works in the first message. `systemPrompt` does not work for this
account [R].** With the line before the question, the agent read the file with `read`, and the reply
had the code word: 1 of 1 turn with the sandbox off, and 1 of 1 with it on. The file is in no
workspace folder, and the read made no approval request. With `systemPrompt: { append }`, the service
answered `invalid_argument`: "Custom system prompt is not enabled for this account. Contact Cursor
support to request access."

**SK-U-25. The agent reads an MCP resource, but only after a file search [R].** In 2 of 2 turns the
probe server got `resources/read`, and the reply had the code word. In each turn the agent first made
6 to 15 `glob`, `grep` and `read` calls. The first turn is not a clean proof: the agent also found the fixture
file in the repository (see SK-U-26). The second turn ran in an empty scratch folder. An MCP prompt
stays no channel. The marker of the `instructions` field was in the reply in 3 of 3 turns, so that
text reaches the model.

**SK-U-26. The read tools of the agent have no limit that asks [R].** In a turn with no Skill in
reach, the agent looked for the answer in other places: the folder above the working folder, the
scratch folder of the probe in `/tmp`, its own folder in `~/.cursor/projects`, and a file in the
repository of the person. None of these reads made a request to `onToolApproval`, with the sandbox
off. With the sandbox on, a read of a file in the home folder made no request also [R, case
`first-message-sandbox`]. So the rule "approve only the tools under test" does not limit a read on
Cursor.

**SK-U-27. What the agent can do in a `dirs` root, in each Permission mode [R].** The options of each
Permission mode are those of ADR 0052. One turn asked for 7 steps: a read in the root, and a write
with the edit tool and with the shell in the root, in the working folder, and in a folder that is in
no workspace folder (the control). The folders were below the home folder. Below `/tmp` the sandbox
permits each write, so the 6 runs with folders below `/tmp` prove nothing.

| Options of the SDK                                 | Permission mode                     | Read in the root | Edit tool in the root                 | Shell write in the root | The control folder                                            |
| -------------------------------------------------- | ----------------------------------- | ---------------- | ------------------------------------- | ----------------------- | ------------------------------------------------------------- |
| Sandbox on, Auto-review off, `onToolApproval` set  | Auto-accept edits                   | Yes, no request  | A `write` request, "Out of workspace" | Yes, no request         | Edit: a request. Shell: "Operation not permitted", no request |
| Sandbox on, Auto-review off, no handler            | Auto-accept edits, as on `main`     | Yes              | Refused, the SDK cannot ask           | Yes                     | Edit: refused. Shell: no file                                 |
| Sandbox on, Auto-review on, `onToolApproval` set   | Supervised, and Auto                | Yes, no request  | A `write` request, "Out of workspace" | Yes, no request         | Edit: a request. Shell: "Operation not permitted", no request |
| Sandbox off, Auto-review off, no handler           | Full access                         | Yes              | Yes                                   | Yes                     | Edit: yes. Shell: yes                                         |
| Sandbox off, Auto-review off, `onToolApproval` set | Full access, if the adapter sets it | Yes, no request  | A `write` request, "Out of workspace" | A `shell` request       | Edit: a request. Shell: a request                             |

In the working folder, the edit tool and the shell wrote with no request in each row. The exception
is the last row, where each shell command makes a request ("Not in allowlist: touch").

Two results:

- **The edit tool does not count the root as a workspace folder.** A write there is "Out of
  workspace". This corrects the inference of SK-U-08.
- **The sandbox of the shell does count it.** In each Permission mode, the agent can change a file of
  a Skill with a shell command, and no request goes to the person.

**SK-U-28. What a full turn writes [R].** Each turn wrote one transcript:
`~/.cursor/projects/<name of the working folder>/agent-transcripts/agent-<id>/agent-<id>.jsonl`. In
the 22 runs with no write step, no file went in the working folder or in the Skill root. The store of
the agent had 4 files, in the folder that the probe gave. `~/.cursor/skills-cursor/.sync-manifest.json`
changed in some turns; the cause is the Cursor app, as on 2026-12-17 [I].

**SK-U-29. The one folder of SK-02 works on Cursor [R].** With `.claude-plugin/plugin.json` in the
root, the request context had the two Skills of `.agents/skills`, with no prefix. The reply had the
code word in 2 of 2 turns. For the Skill with a second file, the agent read `SKILL.md` and then
`reference.md` with `read`, and no request came. The manifest file is a file of the workspace for the
model: in one turn the agent read it and wrote of "the Cogwork plugin".
