# Findings

Part of [Cogwork Skills to Claude Code](./cogwork-skill-to-each-harness-claude.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. "Listing run"
means a run with no model call. "Turn" means a run with model calls. Each claim with [R] has one
run, unless the text gives a different number.

Docs: [plugins in the SDK](https://code.claude.com/docs/en/agent-sdk/plugins),
[skills in the SDK](https://code.claude.com/docs/en/agent-sdk/skills),
[skills](https://code.claude.com/docs/en/skills).

## Candidate 1: native options

**SK-C-01. The `plugins` option gives the Skill to the agent.** The turn `plugin` had only
`plugins: [{ type: "local", path }]`. The agent called `Skill {"skill":"cogwork:cogwork-probe-stack"}`
and the reply had the code word [R]. The Harness asked no permission for the call [R]. The loaded
text starts with "Base directory for this skill: <the absolute folder>" [R, transcript].

**SK-C-02. The names of a plugin Skill.** With the manifest name `cogwork` [R]:

- `system/init.skills` and `system/init.slash_commands`: `cogwork:cogwork-probe-stack`.
- `system/init.plugins`: `cogwork`, beside the plugin of the person and the built-in plugins.
- `initializationResult().commands` and `reloadSkills().skills`: the name
  `cogwork:cogwork-probe-stack`, the alias `cogwork-probe-stack`, and a description that starts with
  `(cogwork) `.
- The person can send `/cogwork:cogwork-probe-stack <text>` or `/cogwork-probe-stack <text>`. Each
  form gave the code word in one model call, with no `Skill` call [R].
- A Project skill with the same name takes the short name. The plugin Skill keeps its full name and
  loses the alias [R, listing run].

**SK-C-03. Three forms carry the plugin folder.** The SDK writes one `--plugin-dir <path>` flag for
each entry, or `--plugin-dir-no-mcp` with `skipMcpDiscovery` [S, `sdk.mjs`]. With
`pluginDelivery: "initialize"` the list goes on stdin, and `plugins_applied` was `true` [R, listing
run]. The variable `CLAUDE_CODE_PLUGIN_DIRS` gave the same listing [R, listing run]. That variable is
not in `sdk.d.ts`. It is in the text of the CLI binary and in t3code [S]. `reloadPlugins({ addPlugins })`
adds a folder to a session that runs [S][D]. It was not run.

**SK-C-04. `settingSources` decides which skills of the person stay. The plugin does not depend on
it.** Listing runs, each with the plugin, one skill of the person and one Project skill [R]:

| `settingSources`               | Plugin Skill | Skill of the person | Project skill | Commands |
| ------------------------------ | ------------ | ------------------- | ------------- | -------- |
| omitted                        | Yes          | Yes                 | Yes           | 87       |
| `["user", "project", "local"]` | Yes          | Yes                 | Yes           | 87       |
| `["user"]`                     | Yes          | Yes                 | No            | 86       |
| `["project"]`                  | Yes          | No                  | Yes           | 57       |
| `[]`                           | Yes          | No                  | No            | 56       |

Without `user`, the plugin of the person and the MCP servers of the person also go [R]. On this
computer the settings file of the person has an `env` block. Without `user` the CLI used a different
account route, and the turn ended with "You've hit your individual spend limit" before a model call
[R]. So the adapter must not remove `user` to make a list shorter.

**SK-C-05. The shape of a plugin folder.** Listing runs [R]:

- A manifest (`.claude-plugin/plugin.json`) and `skills/<name>/SKILL.md`: prefix = the manifest name.
- No manifest: the prefix is the folder name (`cogwork-bare:cogwork-probe-stack`).
- A folder of plugin folders: each child loads.
- A Skill folder itself (`SKILL.md` at the top): it loads as `cogwork-probe-stack:cogwork-probe-stack`.
- A folder that holds Skill folders, with no `skills/` level: nothing loads.
- A plugin with `.mcp.json`: the server starts as `plugin:cogwork-bundle:bundle-probe`. Its tools
  load. Its MCP prompt is in the commands list. The Harness makes the empty folder
  `~/.claude/plugins/data/cogwork-bundle-inline/`.
- The same plugin shape with `skipMcpDiscovery: true`: the Skill loads, no server starts, and the
  Harness makes no data folder.
- Two plugins with the same Skill name: the two show, each with its prefix and the same alias. The
  probe did not test which one the short name runs.

So a Plugin with a `skills/` folder and the Skills of Cogwork can use the same path: one entry in
`plugins` for each folder, with `skipMcpDiscovery: true` when Cogwork owns the MCP connections.

**SK-C-06. The Harness records plugin and Skill use in `~/.claude.json`.** [R]

- `pluginUsage["cogwork@inline"]` gets `usageCount`, `lastUsedAt` and `lastUsedNumStartups`. A listing
  run with a new plugin name wrote the entry (`cogwork-skip@inline`, count 0). Each Skill use adds 1.
- `skillUsage["cogwork:cogwork-probe-stack"]` gets `usageCount` and `lastUsedAt`, at each use by the
  agent or by the person.
- Two times the Harness also wrote `~/.claude/backups/.claude.json.backup.<time>`. The time of the
  first one is 3 ms after `lastUsedAt`.
- Runs with no `user` source did not change `~/.claude.json`. Those runs had no Skill use.
- The probe found no setting that stops the record. The search was not complete.
- The file had entries of an earlier probe session, about 2 hours older (`cogwork:cogwork-probe-word`,
  `cogwork-adddir-word`, `mcp__cogwork__cogwork-probe-word`). This research did not write them.

**SK-C-07. A `.claude/skills` folder in an added directory loads, with limits.** With
`additionalDirectories: [<folder>]` and the file `<folder>/.claude/skills/cogwork-probe-stack/SKILL.md`:

- The name is `cogwork-probe-stack`, with no prefix. The description ends with ` (project)` [R].
- The turn passed: `Skill {"skill":"cogwork-probe-stack"}`, the code word, no permission request [R].
- It needs the `project` source. With `[]` or `["user"]` the Skill is absent [R]. The docs agree [D].
- A Project skill with the same name wins. The added Skill then gets the name
  `added-folder:cogwork-probe-stack`: the prefix is the name of the added folder [R]. A skill of the
  person wins in the same way [D].
- The option also lets the file tools of the agent use the folder: its text is "Additional
  directories Claude can access" [S, `sdk.d.ts`].
- The Harness writes `skillUsage["cogwork-probe-stack"]` [R].

**SK-C-08. The `skills` option is a filter, not a source.** It takes names or `"all"` [S,
`Options.skills`]. Docs: "The SDK doesn't provide a programmatic API for registering them" [D]. With
`skills: ["cogwork:cogwork-probe-stack"]` the lists did not change and the turn passed [R]. The docs
say that the model then does not see the other skills [D]. That removes the skills of the person
from the agent, so it does not fit.

**SK-C-09. `CLAUDE_CONFIG_DIR` removes the person from the session.** A `skills/` folder in that
folder loads as `cogwork-probe-stack`, with ` (user)` in the description [R]. The skills, the plugin
and the MCP servers of the person go. The Project skill stays [R]. The turn ended with "Not logged
in · Please run /login" [R]. The Harness wrote `.claude.json`, `backups/`, `plugins/` and `sessions/`
into that folder [R].

**SK-C-10. No other native option was found.** The text of the CLI binary has no setting name for a
skill folder (`skillDirectories`, `skillsDirectories`, `additionalSkill`, `extraSkill`, `skillPaths`:
0 results) [S]. This is a negative result from a
text search, not a proof. `projectConfigRoot` moves the full Project configuration to a different
folder [S]. `--plugin-url` gets a `.zip` from a URL [S, `claude --help`]. These were not run.
`claude plugin install` and `claude plugin init` write below `~/.claude` [S, `claude plugin --help`].
They were not run.

## Candidate 2: a Cogwork Tool

**SK-C-11. The agent used `skill-list` and `skill-load` with no line in the instructions.** The MCP
server had only tools. The agent called `ToolSearch` for the two tools, then
`mcp__cogwork-probe__skill-list`, then `mcp__cogwork-probe__skill-load`. The server log has the two
`tools/call` requests. The reply had the code word [R]. The Harness asked permission for each of the
two calls, so the adapter must allow them [R]. The Skill is in no list: only the tool names are in
`system/init.tools` [R]. No write was added [R].

## Candidate 3: a line in the instructions

**SK-C-12. The agent read the file from a path in the system prompt.** The option was
`systemPrompt: { type: "preset", preset: "claude_code", append: <line> }`. The line had the Skill
name, its description and the absolute path. The agent called `Read` on the path and the reply had
the code word [R]. The Harness asked permission for the `Read`, because the file is outside the
working folder [R]. The Skill is in no list [R]. No write was added [R]. Each Skill adds a line to
each request [I].

## Candidate 4: MCP prompt, MCP resource, `instructions`

**SK-C-13. An MCP prompt is a command for the person. The agent cannot get it.**

- The same prompt has two names [R]: `mcp__cogwork-probe__cogwork-probe-stack` in
  `system/init.slash_commands`, and `cogwork-probe:cogwork-probe-stack (MCP)` in
  `initializationResult().commands`. It is not in `system/init.skills` or in `reloadSkills().skills`.
- A turn with only the question: no `prompts/get` request, no code word [R].
- The person sends `/cogwork-probe:cogwork-probe-stack (MCP) <text>`: the server got `prompts/get`
  and the reply had the code word, in one model call [R].
- That use wrote `skillUsage["mcp__cogwork-probe__cogwork-probe-stack"]` [R].

**SK-C-14. The agent did not use an MCP resource.** The Harness called `resources/list` at the
connection [R]. In 2 turns the agent called no resource tool, the server got no `resources/read`,
and the reply had no code word [R]. The Skill is in no list [R].

**SK-C-15. The `instructions` field of `initialize` gets to the model.** The server had only a
prompt, and `instructions` had the line of SK-C-12. The agent called `Read` on the path and the
reply had the code word [R]. So the field is one more channel for candidate 3, with the same limits.

## Other facts

**SK-C-16. `system/init` comes only with a turn.** A session with no user message gave no
`system/init` message. `initializationResult()` and `reloadSkills()` answered [R].

**SK-C-17. An agent that does not find the Skill looks in other places.** In the first resource run
the probe allowed each tool. The agent made 10 read calls on the MCP connectors of the person
(searches in Notion, Slack, Granola, Linear and GitHub) [R]. The probe now denies each tool that is
not of the probe. A Skill that the agent cannot find is thus not a quiet failure [I].

**SK-C-18. The Harness sends `server/discover` before `initialize`** to an MCP endpoint [R, server
log]. The probe server has no handler for it, so it answers "Method not found" [S]. The connection
continued [R].
