# How a Skill that Cogwork ships reaches each Harness

Date: 2026-12-17. Research for
[Research: how a Skill that Cogwork ships reaches each Harness](https://github.com/audio-dog/cogwork/issues/1750).
This note is the index and the answer. It is on the branch `research/cogwork-skill-to-each-harness`,
which is not for merge. Nothing here is a decision.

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

| Harness     | The native option                                                 | Name in the lists          | Proof                                     |
| ----------- | ----------------------------------------------------------------- | -------------------------- | ----------------------------------------- |
| Claude Code | `plugins: [{ type: "local", path }]` of the SDK                   | `cogwork:<name>`           | A real turn loaded the Skill [R]          |
| Codex       | The request `skills/extraRoots/set`, in each app-server process   | `<name>`, or with a prefix | Real turns: 3 of 5 with no help [R]       |
| Cursor      | `local.dirs: [folder]`, and `"project"` in `local.settingSources` | `<name>`                   | The SDK sent the Skill. No model turn ran |

Three limits:

1. **Cursor has no proof with a model.** The Cursor account was at the monthly usage limit of its
   organization. The service refused each of 43 turn requests. The proof stops at the data that the
   SDK sends to the Cursor service.
2. **Claude Code records the use in `~/.claude.json`.** This is a state file of the Harness in the
   home folder. The record has the names of Cogwork (SK-09). The maintainer decides if that is a
   change to the configuration of the person.
3. **On Codex the agent does not always load the Skill by itself.** The model gets only the name and
   the path of a Skill. One line of text made it 1 of 1 (SK-06).

**System.** Each finding is **shared**: the chat and the AFK system use the same Harness adapters.
The `/` menu and the `$` menu (SK-04) are chat only.

## Parts

- Claude Code: [the result](./cogwork-skill-to-each-harness-claude.md),
  [the findings](./cogwork-skill-to-each-harness-claude-findings.md) (`SK-C-01` to `SK-C-18`), and
  [disk, t3code and how to run](./cogwork-skill-to-each-harness-claude-disk-and-t3code.md).
- Codex: [the result and the findings](./cogwork-skill-to-each-harness-codex.md) (`SK-CX-01` to
  `SK-CX-21`).
- Cursor: [the result](./cogwork-skill-to-each-harness-cursor.md) and
  [the findings](./cogwork-skill-to-each-harness-cursor-findings.md) (`SK-U-01` to `SK-U-18`).
- [The probes](./cogwork-skill-to-each-harness-probes/): the test Skill, a small MCP server with no
  dependency, and the scripts of each Harness. The test Skill holds a code word that is in no
  prompt. A reply with the code word proves a load.

## The four candidates on each Harness

The columns: (a) the Skill shows in a list that a client can read for the menus; (b) the skills of
the person stay; (c) what it writes outside the logs of the Harness; (d) the agent loads the Skill
when it needs it, with no line in the instructions.

| Candidate             | Claude Code                                      | Codex                                            | Cursor                                         |
| --------------------- | ------------------------------------------------ | ------------------------------------------------ | ---------------------------------------------- |
| 1. Native option      | (a) yes (b) yes (c) usage record (d) yes [R]     | (a) yes (b) yes (c) nothing (d) 3 of 5 [R]       | (a) no list call (b) yes (c) nothing [R] (d) ? |
| 2. Cogwork Tool       | (a) no (b) yes (c) nothing (d) yes [R]           | (a) no (c) nothing (d) 1 of 2 [R]                | (a) no (c) nothing [R] (d) ?                   |
| 3. Line with the path | (a) no (c) nothing; the agent reads the file [R] | (a) no (c) nothing; the agent reads the file [R] | (a) no; the text is in the request [R] (d) ?   |
| 4. MCP prompt         | `/` list only; the agent never gets it [R]       | Codex never asks a server for its prompts [R]    | The SDK lists them and drops them [R, S]       |
| 4. MCP resource       | The agent did not read it, in 2 turns [R]        | The agent did not read it, in 1 turn [R]         | Nothing in the request [R]                     |
| 4. MCP `instructions` | The text reaches the model [R]                   | The text reaches the model [R]                   | The text is in the request [R]                 |

## The findings for the three together

| ID    | Finding                                                                                                                                                                                                                                                                                                                                                                                         | Evidence                                             |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| SK-01 | **Each Harness has a native option.** See the table of the answer. Each one leaves the skills of the person in place, and each one takes an absolute folder path.                                                                                                                                                                                                                               | [R]; Cursor to the request only                      |
| SK-02 | **One folder can serve the three adapters.** The folder holds `.claude-plugin/plugin.json` with `{ "name": "cogwork", "skills": "./.agents/skills" }`, and `.agents/skills/<name>/SKILL.md`. Claude Code gets the folder as a plugin. Codex gets `<folder>/.agents/skills` as an extra root. Cursor gets the folder in `dirs`. Claude Code and Codex then list the same name, `cogwork:<name>`. | [R] listing, Claude Code and Codex; Cursor [R] + [I] |
| SK-03 | **Codex reads the Plugin manifest of a folder above the extra root** and gives the Skill the prefix. With no manifest, the name has no prefix, and a skill of the person with the same name gives two entries that differ only in the path.                                                                                                                                                     | [R] listing; [S]                                     |
| SK-04 | **The menus have a different source on each Harness.** Claude Code: `initializationResult().commands` and `reloadSkills().skills`, before the first turn, with no model call. Codex: `skills/list`. Cursor: the SDK has no call that lists skills or commands, so a client must read the skill folders itself. t3code reads the folders itself on Cursor and on Claude Code.                    | [R] Claude Code, Codex; [S, D] Cursor                |
| SK-05 | **The scope of the option differs.** Claude Code: one `query` call. Codex: one app-server process, for each thread and each working folder of it; each call replaces the full list; a process that only lists needs the call too. Cursor: one agent, and the folder becomes a second workspace folder that the model sees.                                                                      | [R]                                                  |
| SK-06 | **A load with no help is sure only on Claude Code.** Claude Code: 1 of 1. Codex: 3 of 5. From version 0.176.0 the model gets the name and a path alias of each skill, not the description, and a cheap model made a wrong path 2 times. The name of the Skill in the MCP `instructions`, or one line in the developer instructions, made it 1 of 1. Cursor: not proven.                         | [R], small numbers                                   |
| SK-07 | **A person who selects the Skill does not depend on the model.** Claude Code: the message `/cogwork:<name>` loads it. Codex: an input item `{ type: "skill", name, path }` puts the text in the turn; the path must be one that `skills/list` gave, or Codex drops the item with no error.                                                                                                      | [R]                                                  |
| SK-08 | **A Cogwork Tool and a line with the path are the second path.** The two load the Skill on Claude Code and Codex, and they write nothing. The Skill is in no list, so Cogwork must fill the menus itself. A read of a file outside the working folder made a permission request on Claude Code.                                                                                                 | [R]                                                  |
| SK-09 | **What a Harness writes.** Claude Code: `pluginUsage["cogwork@inline"]` and `skillUsage["cogwork:<name>"]` in `~/.claude.json`, and sometimes a backup copy of that file. The added-folder option writes a record too. Codex: only its logs and state. Cursor: nothing with the sources `[]`, `"project"` and `"user"`; the sources `"team"` and `"plugins"` make the SDK write in `~/.cursor`. | [R]                                                  |
| SK-10 | **Cursor ties its native option to `"project"`.** No source loads skills only. `"project"` also loads the rules, the hooks and the MCP servers of the Project. Where a thread has no `"project"` source, a custom tool of the SDK is the path.                                                                                                                                                  | [R], [S]                                             |
| SK-11 | **An MCP prompt and an MCP resource do not do the job** on any Harness.                                                                                                                                                                                                                                                                                                                         | [R]                                                  |
| SK-12 | **The `instructions` field of the MCP `initialize` result is a text channel on each Harness.** On Codex it is the description of the tool group that the model must search.                                                                                                                                                                                                                     | [R]; Cursor to the request only                      |
| SK-13 | **The files must be real files.** Cursor drops a Skill folder that is a link to a place outside the root. Codex and the agent read the files directly. A folder inside an archive of the app does not work.                                                                                                                                                                                     | [R] the link; [I] the archive                        |
| SK-14 | **The skills of a Plugin and the Skills of Cogwork can use one path** on each Harness: one more plugin entry, one more extra root, one more `dirs` folder. On Claude Code the adapter sets `skipMcpDiscovery: true`, because Cogwork owns the MCP servers of a Plugin.                                                                                                                          | [R] listing                                          |
| SK-15 | **t3code gives no skill of its own to a Harness.** Its one skill, `skills/t3-workflows/SKILL.md`, reaches an agent only when the person copies it (`docs/user/workflows.md:15`). Its own text, `orchestrationInstructions.ts`, names no skill. That text goes in the system prompt of Claude Code, in the developer instructions of Codex, and before the message on Cursor.                    | [S]                                                  |

## The adapter contract

The field that carries the Skills to an adapter is a list of folders [I]. Each entry has:

- one absolute path of a folder with the layout of SK-02, as real files; and
- a name, which is the prefix: `cogwork` for the Skills that Cogwork ships, and the name of the
  Plugin for the skills of a Plugin.

Each adapter turns an entry into the option of its Harness. No adapter copies a file. The name of a
Skill must say its task, and no skill of the person must have it, because Cursor adds no prefix and
Codex gives the model only the name [I].

The check of SK-02 is `cogwork-skill-to-each-harness-probes/one-folder-list.mjs`. It makes no model
call. It did not run a turn, and it did not run on Cursor with the manifest file in the folder.

## What is not proven

- **Cursor, column (d), for each candidate.** One real turn must pass before a design depends on the
  Cursor path: `node skill-turn.mjs dirs-agents` in `cogwork-skill-to-each-harness-probes/cursor/`.
- **A turn with the folder of SK-02** on each Harness. Only the lists ran.
- **Each load rate.** Each one is from 1 to 5 turns of a cheap model, in a session that also had the
  skills and the MCP servers of the person.
- **A Skill that has more files than `SKILL.md`**, on each Harness.
- **The Harness inside the Permission mode of a thread:** a read of the folder in a sandbox of
  Cursor, and a permission profile of Codex that limits reads.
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
