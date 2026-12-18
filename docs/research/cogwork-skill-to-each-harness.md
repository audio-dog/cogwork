# How a Skill that Cogwork ships reaches each Harness

Date: 2026-12-17. Research for
[Research: how a Skill that Cogwork ships reaches each Harness](https://github.com/audio-dog/cogwork/issues/1750).
This note is the index and the answer. It is on the branch `research/cogwork-skill-to-each-harness`,
which is not for merge. Nothing here is a decision.

Updated 2026-12-18 for
[Run the turns of the Skill research that the Cursor usage limit stopped](https://github.com/audio-dog/cogwork/issues/1761).
The Cursor account had usage again, so the model turns of Cursor ran. A real turn ran on each Harness
with the one folder of SK-02, and with a Skill that has a second file. SK-16 to SK-18 are new.

## Terms

- A **Harness** is an external coding-agent CLI that Cogwork drives: Claude Code (through the Claude
  Agent SDK), Codex (through `codex app-server`), and Cursor (through `@cursor/sdk`).
- A **Skill** is a folder with a `SKILL.md` file that tells an agent how to do one procedure. An
  agent loads it only when it needs it.
- A **Plugin** is a bundle of Cogwork that holds MCP servers, the Connection that each one needs,
  and skills.
- A **Cogwork Tool** is a function in the daemon that an agent calls through the MCP endpoint of
  ADR 0058.
- **The person** is the human who uses Cogwork. A **thread** is one conversation.
- A **native option** is an option of the Harness itself for one more skill folder.

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

## The question

For each Harness, how does its adapter give the agent a Skill whose files are in the Cogwork
package? Which path needs no file in the working folder of the thread and no change to the
configuration files of the person?

## The answer

Each Harness has a native option that does it. No candidate needs a file in the working folder. No
candidate changes a file that the person wrote.

| Harness     | The native option                                                 | Name in the lists          | Proof                               |
| ----------- | ----------------------------------------------------------------- | -------------------------- | ----------------------------------- |
| Claude Code | `plugins: [{ type: "local", path }]` of the SDK                   | `cogwork:<name>`           | Real turns: 4 of 4 with no help [R] |
| Codex       | The request `skills/extraRoots/set`, in each app-server process   | `<name>`, or with a prefix | Real turns: 5 of 7 with no help [R] |
| Cursor      | `local.dirs: [folder]`, and `"project"` in `local.settingSources` | `<name>`                   | Real turns: 8 of 8 with no help [R] |

Four limits:

1. **On Cursor the folder of Skills is a second workspace folder.** The agent searches it, and it can
   change a file of it with a shell command, with no request to the person, in each Permission mode
   (SK-17). The proof with a model is from 2026-12-18. On 2026-12-17 the account was at the monthly
   usage limit of its organization, and the service refused each of 43 turn requests.
2. **Claude Code records the use in `~/.claude.json`.** This is a state file of the Harness in the
   home folder. The record has the names of Cogwork (SK-09). The maintainer accepted this on
   2026-12-17, in a dated comment on the ticket.
3. **On Codex the agent does not always load the Skill by itself.** The model gets only the name and
   the path of a Skill. One line of text made it 1 of 1 (SK-06).
4. **On Claude Code a second file of a Skill asks the person**, unless the adapter gives a read rule
   for the folder (SK-16).

**System.** Each finding is **shared**: the chat and the AFK system use the same Harness adapters.
The `/` menu and the `$` menu (SK-04) are chat only.

## Parts

- Claude Code: [the result](./cogwork-skill-to-each-harness-claude.md),
  [the findings](./cogwork-skill-to-each-harness-claude-findings.md) (`SK-C-01` to `SK-C-21`), and
  [disk, t3code and how to run](./cogwork-skill-to-each-harness-claude-disk-and-t3code.md).
- Codex: [the result and the findings](./cogwork-skill-to-each-harness-codex.md) (`SK-CX-01` to
  `SK-CX-21`), and
  [the turns with the one folder](./cogwork-skill-to-each-harness-codex-one-folder-turns.md)
  (`SK-CX-22` to `SK-CX-25`).
- Cursor: [the result](./cogwork-skill-to-each-harness-cursor.md),
  [the findings](./cogwork-skill-to-each-harness-cursor-findings.md) (`SK-U-01` to `SK-U-18`), and
  [the turns of 2026-12-18](./cogwork-skill-to-each-harness-cursor-turns.md) (`SK-U-19` to `SK-U-29`).
- [The probes](./cogwork-skill-to-each-harness-probes/): the test Skill, a small MCP server with no
  dependency, and the scripts of each Harness. The test Skill holds a code word that is in no
  prompt. A reply with the code word proves a load. `one-folder.mjs` makes the one folder of SK-02,
  with a second Skill whose code word is in a second file.

## The four candidates on each Harness

The columns: (a) the Skill shows in a list that a client can read for the menus; (b) the skills of
the person stay; (c) what it writes outside the logs of the Harness; (d) the agent loads the Skill
when it needs it, with no line in the instructions.

| Candidate             | Claude Code                                      | Codex                                            | Cursor                                                     |
| --------------------- | ------------------------------------------------ | ------------------------------------------------ | ---------------------------------------------------------- |
| 1. Native option      | (a) yes (b) yes (c) usage record (d) yes [R]     | (a) yes (b) yes (c) nothing (d) 5 of 7 [R]       | (a) no list call (b) yes (c) nothing (d) 8 of 8 [R]        |
| 2. Cogwork Tool       | (a) no (b) yes (c) nothing (d) yes [R]           | (a) no (c) nothing (d) 1 of 2 [R]                | (a) no (c) nothing (d) 4 of 4 [R]                          |
| 3. Line with the path | (a) no (c) nothing; the agent reads the file [R] | (a) no (c) nothing; the agent reads the file [R] | (a) no; in the first message, the agent reads the file [R] |
| 4. MCP prompt         | `/` list only; the agent never gets it [R]       | Codex never asks a server for its prompts [R]    | The SDK lists them and drops them [R, S]                   |
| 4. MCP resource       | The agent did not read it, in 2 turns [R]        | The agent did not read it, in 1 turn [R]         | The agent read it in 2 of 2 turns, after a file search [R] |
| 4. MCP `instructions` | The text reaches the model [R]                   | The text reaches the model [R]                   | The text reaches the model [R]                             |

## The findings for the three together

[The findings SK-01 to SK-18](./cogwork-skill-to-each-harness-findings.md) are in their own file. Each
"SK-" reference of this note with a two-digit number is a row of that file.

## The adapter contract

The field that carries the Skills to an adapter is a list of folders [I]. Each entry has:

- one absolute path of a folder with the layout of SK-02, as real files; and
- a name, which is the prefix: `cogwork` for the Skills that Cogwork ships, and the name of the
  Plugin for the skills of a Plugin.

Each adapter turns an entry into the option of its Harness. No adapter copies a file. The name of a
Skill must say its task, and no skill of the person must have it, because Cursor adds no prefix and
Codex gives the model only the name [I].

Two conditions come from the turns of 2026-12-18 [I]:

- The Claude Code adapter gives the rule `Read(/<folder>/**)` for each entry. With no rule, a Skill
  that has a second file asks the person (SK-16).
- On Cursor the agent can change the files of an entry (SK-17). So the folder must be one that
  Cogwork can make again, and it must hold the Skills and nothing else.

The check of the lists of SK-02 is `cogwork-skill-to-each-harness-probes/one-folder-list.mjs`. It
makes no model call. The turns with the folder are `claude/one-folder-turn.mjs`,
`codex/one-folder-turn.mjs`, and the cases `one-folder` and `one-folder-second-file` of
`cursor/skill-turn.mjs`. `one-folder.mjs` makes the folder for the three.

## What is not proven

The turns of 2026-12-18 proved three lines of this list: column (d) on Cursor, a turn with the
folder of SK-02 on each Harness, and a Skill that has more files than `SKILL.md`. These stay:

- **Each load rate.** Each one is from 1 to 8 turns of one cheap model for each Harness.
- **A model that is not the cheap one**, on each Harness.
- **A permission profile of Codex that limits reads.** The Cursor part of this line ran (SK-17).
- **Cursor:** a folder of Skills that the agent cannot write, and the classifier of Auto-review.
- **Codex:** extra roots for a thread that started before the call, and for `thread/resume`.
- **Claude Code:** if a setting stops the usage records.

Each part has its full list.

## What the probes did on the machine of the person

- One Claude Code turn approved each tool call. The agent did not find the Skill, and it made 10
  read calls on the MCP connectors of the person (Notion, Slack, Granola, Linear, GitHub). It wrote
  nothing. The probe then approved only the tools under test.
- One Codex turn called the `github` tool of an MCP connector of the person. The call failed.
- Claude Code wrote the usage records of SK-09, with the names of the probe, in `~/.claude.json`.
- No probe wrote in `~/.codex/config.toml`, `~/.cursor/mcp.json` or a working folder.

The turns of 2026-12-18:

- Cursor: 33 new folders in `~/.cursor/projects/`, each with one transcript. Their names start with
  `tmp-cursor-skill-`, `tmp-cursor-clean-` or `Users-<name>-cogwork-probe-`. The maintainer asked for
  their removal on 2026-12-18, and the probe session removed them.
- One Cursor turn (the case `mcp-prompt-resource`) read files that are not in its folders: the scratch
  folder of the probe in `/tmp`, the log of a different run, and the fixture `SKILL.md` in the
  repository. No request came to the probe (SK-18). The tool calls show no read of a different file of
  the person.
- The Permission mode cases of Cursor wrote 3 to 6 probe files in each run, in a new folder
  `~/.cogwork-probe/cursor-sdk/scratch-1761/`. The probe session removed that folder.
- One Codex turn ran `ls` on `~/.agents/skills` and `~/.cache/cogwork`, after it made a wrong path
  for the Skill (SK-CX-22). The sandbox was `read-only`.
- Claude Code wrote the usage records of SK-09 again, with the names `cogwork@inline`,
  `cogwork:cogwork-probe-stack` and `cogwork:cogwork-probe-relations`.
- No turn called an MCP connector of the person.
