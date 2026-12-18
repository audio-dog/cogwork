# Cogwork Skills to Claude Code: probe result

Date: 2026-12-17. Ticket:
[Research: how a Skill that Cogwork ships reaches each Harness](https://github.com/audio-dog/cogwork/issues/1750).
This note is the Claude Code part. Other notes have the Codex part and the Cursor part.

Words. A **Harness** is a coding-agent CLI that Cogwork drives. Here it is Claude Code, through the
Claude Agent SDK (`@anthropic-ai/claude-agent-sdk`). A **Skill** is a folder with a `SKILL.md` file
that tells an agent how to do one procedure. A **Plugin** of Cogwork is a bundle of MCP servers and
skills. **The person** is the human who uses Cogwork. A **thread** is one conversation. A **Cogwork
Tool** is a tool that Cogwork gives the agent on an MCP endpoint.

**Question.** How does the adapter give the agent a Skill whose files are in the Cogwork package,
with no file in the working folder of the thread and no change to the configuration of the person?

**Answer.** The `plugins` option of the SDK does it. The adapter gives one absolute folder path. The
Skill shows in the lists of the Harness as `cogwork:<skill name>`. The skills of the person stay.
The agent loads the Skill when it needs it. No file goes in the working folder.

One limit: the Harness records the use in `~/.claude.json`, a file of the Harness in the home folder
(SK-C-06). No native option avoids this record. The Cogwork Tool path and the system prompt path add
no record, but they show nothing in the lists.

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

## Parts

- [Findings](./cogwork-skill-to-each-harness-claude-findings.md): `SK-C-01` to `SK-C-21`. `SK-C-19`
  to `SK-C-21` are the turns of 2026-12-18 with the one folder of SK-02.
- [Disk, t3code and how to run](./cogwork-skill-to-each-harness-claude-disk-and-t3code.md): what
  each option writes, what t3code does, what is not proven, and the commands.

## Versions

- SDK `@anthropic-ai/claude-agent-sdk` 0.3.352 (the latest on 2026-12-17), Node.js 22.23.1, macOS.
- Claude Code 2.1.351 at `~/.local/bin/claude` ran each probe (`pathToClaudeCodeExecutable`). The
  SDK also carries a CLI, 2.1.352. That CLI ran no probe.
- Each run had its own new working folder below `/tmp`. The environment of the CLI had only `HOME`,
  `PATH`, `USER`, `LOGNAME`, `LANG`, `TMPDIR`, `SHELL` and `TERM`.
- Listing runs made no model call. Twelve runs made model calls, with the model alias `haiku`
  (`claude-haiku-5-5`). Two more runs failed before a model call.
- The test Skill is `cogwork-probe-stack`. The question was "What is the Cogwork stack code word?".
  A reply with the code word of the Skill file proves a load.

## The options

The columns: (a) the Skill shows in a list that a client can read for the `/` menu and the `$` menu;
(b) the skills of the person and of the Project stay; (c) what the option adds on disk to what each
run writes; (d) the agent loads the Skill when it needs it, with no line in the instructions.

| Option                                       | (a) In the lists           | (b) Skills of the person | (c) Added writes                   | (d) Agent loads it    | Finding     |
| -------------------------------------------- | -------------------------- | ------------------------ | ---------------------------------- | --------------------- | ----------- |
| 1. `plugins` option (`--plugin-dir`)         | Yes, with a prefix [R]     | Stay [R]                 | 2 keys in `~/.claude.json` [R]     | Yes [R]               | SK-C-01..06 |
| 1. `pluginDelivery: "initialize"`            | Same as `plugins` [R]      | Stay [R]                 | Not measured apart                 | Not run               | SK-C-03     |
| 1. `CLAUDE_CODE_PLUGIN_DIRS` variable        | Same as `plugins` [R]      | Stay [R]                 | Not measured apart                 | Not run               | SK-C-03     |
| 1. `additionalDirectories` (`--add-dir`)     | Yes, no prefix [R]         | Stay [R]                 | 1 key in `~/.claude.json` [R]      | Yes [R]               | SK-C-07     |
| 1. `skills` option                           | Not a source [S][D]        | Lists do not change [R]  | None [R]                           | It is a filter        | SK-C-08     |
| 1. `settingSources`                          | Not a source [S][D]        | It decides (b) [R]       | None                               | Not applicable        | SK-C-04     |
| 1. `CLAUDE_CONFIG_DIR` variable              | Yes, no prefix [R]         | All go, login also [R]   | State goes in that folder [R]      | No: not signed in [R] | SK-C-09     |
| 1. `settings`, `projectConfigRoot`           | No key for a folder [S]    | Not run                  | Not run                            | Not run               | SK-C-10     |
| 2. Cogwork Tool (`skill-list`, `skill-load`) | No [R]                     | Stay [R]                 | None [R]                           | Yes [R]               | SK-C-11     |
| 3. Line in the system prompt                 | No [R]                     | Stay [R]                 | None [R]                           | Yes [R]               | SK-C-12     |
| 4. MCP prompt                                | `/` list only, 2 names [R] | Stay [R]                 | 1 key, when the person uses it [R] | No [R]                | SK-C-13     |
| 4. MCP resource                              | No [R]                     | Stay [R]                 | None [R]                           | No, in 2 runs [R]     | SK-C-14     |
| 4. MCP `instructions` field                  | No [R]                     | Stay [R]                 | None [R]                           | Yes, with a path [R]  | SK-C-15     |

## The lists that a client reads

- `initializationResult().commands` and `supportedCommands()`: each command and each skill, with
  `name`, `description`, `argumentHint`, `aliases` and `builtin`. This call answers before the first
  turn and makes no model call [R]. It fits the `/` menu.
- `reloadSkills().skills`: the skills only, in the same shape. It also answers before the first turn
  [R]. It fits the `$` menu. It has no MCP prompt [R].
- The `system/init` message: `skills` and `slash_commands` (names only) and `plugins` (`name`,
  `path`). It comes only when a turn starts [R].

## The path I recommend

Use the `plugins` option: `plugins: [{ type: "local", path: <folder> }]`.

Reasons:

- Two options passed (a), (b) and (d) with no file in the working folder: `plugins` and
  `additionalDirectories` [R]. The other candidates failed (a) or (d).
- The Skill gets the name `cogwork:<skill name>`. A skill of the person with the same name does not
  hide it [R].
- It does not depend on `settingSources` [R]. The added-folder path stops when the `project` source
  is off, loses its name to a skill of the Project with the same name, and gives the file tools of
  the agent access to the folder (SK-C-07).
- The agent gets the folder of the Skill ("Base directory for this skill: ...") with the text [R].
  So a Skill can point at files beside its `SKILL.md`.
- One path serves the Skills of Cogwork and the skills of a Plugin (SK-C-05).

What the adapter needs from Cogwork:

- For the Skills that Cogwork ships: one absolute folder in the engine package. The folder holds
  `.claude-plugin/plugin.json` with `"name": "cogwork"`, and `skills/<skill name>/SKILL.md` for each
  Skill. The probe copy is in `cogwork-skill-to-each-harness-probes/claude/plugin/cogwork/`. The
  one folder of SK-02 has `"skills": "./.agents/skills"` in the manifest and the Skills below
  `.agents/skills/`. A real turn loaded a Skill from it (SK-C-19).
- For a Skill that has more files than `SKILL.md`: the rule `Read(/<folder>/**)` in `allowedTools`,
  for each folder. With no rule, the read of such a file asks the person (SK-C-21).
- For each Plugin with skills: the absolute folder that holds its `skills/` folder, and the name to
  use as the prefix. The adapter sets `skipMcpDiscovery: true`, because Cogwork owns the MCP
  connections of the Plugin.
- The CLI process must be able to read these folders from inside the sandbox [I].
- The adapter keeps `settingSources` at the default. It fills the menus from
  `initializationResult().commands` and `reloadSkills().skills`.

Do not use an MCP prompt or an MCP resource for this (SK-C-13, SK-C-14). Keep the Cogwork Tool path
as the fallback for a Harness with no native option: it works here also (SK-C-11).

The maintainer decided one thing on 2026-12-17: the usage record in `~/.claude.json` is acceptable.
Each run of the Harness writes that file already, for the plugins of the person [R]. The `plugins`
option adds entries with the names of Cogwork.
