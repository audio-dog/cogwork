# A Skill of Cogwork on Codex

Research for [issue 1750](https://github.com/audio-dog/cogwork/issues/1750), Codex part. The Harness
is Codex, which the adapter drives through `codex app-server`. Nothing here is a decision.

**The question.** Cogwork ships a Skill as files in its own package. How does the adapter give that
Skill to the agent with no file in the working folder and no change to the configuration of the
person?

**The short answer.** Codex has a stable request for this: `skills/extraRoots/set`. The adapter gives
it the absolute path of a folder of Skills. The Skill is then in `skills/list`, the skills of the
person stay, and Codex writes no file. The agent loads the Skill by itself in 3 of 5 turns: the result
depends on the model and on the name of the Skill.

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

## Versions

- Installed CLI: `codex-cli 0.178.0`, macOS 26.5.2 arm64, Node 22.23.1 [R]. Schema: `codex
  app-server generate-ts --experimental --out <dir>` and the same with no `--experimental` [R].
- Source: `.repos/codex` commit `30c23de` (2026-12-01). The CLI is newer. One difference seen: the
  feature `omit_skill_descriptions` is off in the source [S] and on in the CLI [R].
- t3code: `.repos/t3code` commit `61ee644f`.
- Docs, read 2026-12-17: `developers.openai.com/codex/app-server` and `/codex/skills`. The two
  redirect to `learn.chatgpt.com/docs/app-server` and `/docs/build-skills`.
- Model: `gpt-6-luna`, effort `low`, through the model provider `ramp-router` of the person. One turn
  used the default model of the person, `gpt-6.3-astra`. 16 model turns in total.
- Each thread: `ephemeral: true`, `sandbox: "read-only"`, `approvalPolicy: "never"`.

## Result for each candidate

The test Skill is `skill/cogwork-probe-stack`. A turn asks "What is the Cogwork stack code word?". A
reply with the code word proves a load. A control turn with no Skill gave no code word [R].

- (a) The Skill is in `skills/list`, the call that fills the `/` and `$` menus.
- (b) The skills of the person continue to load.
- (c) Files that Codex writes, apart from its logs and caches (see "What Codex writes"). "Config" is
  the `config.toml` of the person.
- (d) The agent loads the Skill with no line in the instructions.

| Candidate                                | (a)                 | (b)          | (c)               | (d)                       |
| ---------------------------------------- | ------------------- | ------------ | ----------------- | ------------------------- |
| 1a. `skills/extraRoots/set`              | Yes [R]             | Yes [R]      | None [R]          | 3 of 5 turns [R]          |
| 1b. `skill` item, Skill in an extra root | Yes, by 1a [R]      | Yes [R]      | None [R]          | Explicit: 1 of 1 [R]      |
| 1c. `skill` item, path outside each root | No [R]              | Yes [R]      | None [R]          | No [R]                    |
| 1d. `perCwdExtraUserRoots`               | No [R]              | Yes [R]      | None [R]          |                           |
| 1e. Config override for a root           | No such key [S]     |              |                   |                           |
| 1f. `skills/config/write`                | No [S]              |              | Config [S]        | Not run                   |
| 1g. `plugin/install`                     | Yes [R, other home] | Yes [R]      | Config, cache [R] | Not run                   |
| 1h. `selectedCapabilityRoots`            | No [R]              | Not measured | None [R]          | 1 of 1 [R]                |
| 1i. Another `CODEX_HOME`                 | Yes [R]             | In part [R]  | A new home [R]    | Not run                   |
| 2. MCP tools                             | No [R]              | Yes [I]      | None [R]          | 1 of 2 [R]                |
| 2 + 4c. MCP tools and `instructions`     | No [R]              | Yes [I]      | None [R]          | 1 of 1 [R]                |
| 3. Path in `developerInstructions`       | No [R]              | Yes [I]      | None [R]          | With the line: 1 of 1 [R] |
| 4a. MCP prompt                           | No [R]              |              | None [R]          | No [R]                    |
| 4b. MCP resource                         | No [R]              | Yes [I]      | None [R]          | 0 of 1 [R]                |

An empty cell is "not applicable". A Skill from MCP is in `mcpServerStatus/list`, not in
`skills/list`. (b) is [I] where the run did not list the skills: the option does not touch them.

## Findings

### The native option

- **SK-CX-01 [R]** `skills/extraRoots/set` with `{ "extraRoots": ["<absolute folder>"] }` adds a
  folder of Skills. It is in the schema with no `--experimental`. The response is `{}`, then the
  notification `skills/changed` comes. `skills/list` with `{ "cwds": ["<cwd>"] }` then has the Skill:
  name `cogwork-probe-stack` (the `name` of the front matter), scope `user`, path
  `<folder>/cogwork-probe-stack/SKILL.md`, `enabled: true`, `pluginId: null`.
- **SK-CX-02 [R][S][D]** The roots are in the memory of one app-server process. Each call replaces
  the full list, and `[]` removes all. A new process has none. They apply to each working folder and
  each thread of the process (`ext/skills/src/host_service.rs:178`). The docs: "replace the
  process-level extra roots used to discover standalone skills without persisting them".
- **SK-CX-03 [R]** The skills of the person stay. Before: 47 `user`, 6 `system`. After: 48 `user`, 6
  `system`. A skill in `<cwd>/.agents/skills` shows with scope `repo` in the same list. The skills of
  the Codex plugins of the person stay (names such as `pdf:pdf`).
- **SK-CX-04 [R]** Codex does not merge two skills with one name. An extra root with a skill `tdd`
  gave two `tdd` entries, the two with scope `user`. Only the path tells them apart. A `$name` with
  no path works only when one skill has the name [S, `skills/src/selection.rs:35`].
- **SK-CX-05 [R][D]** The model gets a list with the name and the path of each skill, and no
  description: `- cogwork-probe-stack: (file: r5/cogwork-probe-stack/SKILL.md)`, with a table
  `r5 = <folder>`. The docs: from 0.176.0 "the default list includes only names and locations". The
  thread config `features.omit_skill_descriptions: false` puts the descriptions back for the thread
  [R]. A skill with `allow_implicit_invocation: false` is not in the list of the model: 36 of the 54
  skills were in it [R].
- **SK-CX-06 [R]** Five turns had only the extra root and the question. In 5 of 5 the agent chose the
  Skill and tried to open its file. In 3 of 5 the reply had the code word. `gpt-6-luna`: 2 of 4. In
  the 2 failed turns it made a wrong path from the alias (`<folder>/SKILL.md`) and did not find the
  file. `gpt-6.3-astra`: 1 of 1, with one `cat` of the correct path. The cases: `extra-roots` (the
  two models), `extra-roots-copied-root`, `extra-roots-workspace-write` and
  `extra-roots-with-descriptions`.
- **SK-CX-07 [R]** An input item `{ "type": "skill", "name", "path" }` in `turn/start` makes Codex
  put the text of the `SKILL.md` in the turn. The reply had the code word, with no command. This
  works only when the path is the path of a skill that Codex found. For a path outside each root,
  Codex ignores the item and gives no error [R], [S, `skills/src/selection.rs:63`].
- **SK-CX-08 [R]** The sandbox lets the agent read the file. With `read-only` and with
  `workspace-write`, `cat` of a `SKILL.md` outside the working folder ended with exit code 0.
- **SK-CX-09 [R][D]** The docs give `perCwdExtraUserRoots` for `skills/list`. The schema of 0.178.0
  and the source do not have it. The CLI accepts the field and ignores it.
- **SK-CX-10 [S]** No config key adds a skill root. `[skills]` has `bundled`,
  `include_instructions`, `max_context_tokens` and `config` (`config/src/skills_config.rs:41`). So
  `-c` and the `config` of `thread/start` cannot add a root. They can disable a skill for a thread.
- **SK-CX-11 [S]** `skills/config/write` enables or disables one skill. It writes `config.toml` in
  `CODEX_HOME` (`app-server/src/request_processors/catalog_processor.rs:754`). Not run.
- **SK-CX-12 [R, other home]** `plugin/install` from a local marketplace copies the plugin to
  `plugins/cache/<marketplace>/<plugin>/<version>/` and writes `[plugins."<plugin>@<marketplace>"]`
  in `config.toml`. The Skill gets the name `cogwork-probe:cogwork-probe-stack`, scope `user`, and a
  `pluginId`. The docs mark the method: "Don't call this method from production clients yet".
- **SK-CX-13 [R]** `selectedCapabilityRoots` of `thread/start` gives one thread a plugin folder
  (`.codex-plugin/plugin.json` and `skills/`). It needs `experimentalApi`, the field `environments`,
  and the feature `executor_capability_discovery`, which is under development. The agent loaded the
  Skill in 1 of 1 turn, with no command. The Skill is not in `skills/list` or `plugin/installed`.
  Codex sends a warning about the feature in each thread.
- **SK-CX-14 [R]** With another `CODEX_HOME`, `skills/list` works with no sign-in, and a skill in
  `$CODEX_HOME/skills` shows. But the config, the sign-in and the plugins of the person are gone: 40
  `user` skills, not 47. `~/.agents/skills` stays.

### MCP

- **SK-CX-15 [R]** The adapter gives an MCP server to one thread with the `config` of
  `thread/start`: `"mcp_servers.cogwork": { "url", "default_tools_approval_mode": "approve" }`. For
  one process, `-c mcp_servers.cogwork.url="<url>"` works. The help text marks `-c` as deprecated.
- **SK-CX-16 [R]** With the tools and no instruction, the agent loaded the Skill in 1 of 2 turns. In
  the other turn it made no call to the server. The model gets MCP servers as "Deferred tool
  namespaces": a name such as `mcp__cogwork` with a description, and it must search for the tools.
- **SK-CX-17 [R][S]** The `instructions` field of the MCP `initialize` result becomes the
  description of that namespace (`codex-mcp/src/rmcp_client.rs:1174`). The model quoted the text.
  With the name of the Skill in `instructions`, the agent called `skill-list` and `skill-load` and
  gave the code word: 1 of 1, no command.
- **SK-CX-18 [R]** Codex does not read MCP prompts. The server offered prompts and got only
  `initialize`, `tools/list`, `resources/templates/list` and `resources/list`. `mcpServerStatus/list`
  has no field for prompts.
- **SK-CX-19 [R]** A client can list MCP resources (`mcpServerStatus/list`) and read one
  (`mcpServer/resource/read`). The agent did not: in one turn the server got no `resources/read`.
- **SK-CX-20 [R]** A Skill from MCP is not in `skills/list`. A composer must fill its menus from a
  second source.

### The instructions

- **SK-CX-21 [R]** A line in `developerInstructions` with the name of the Skill, its task and the
  absolute path of its file: 1 of 1 turn, with one `cat`. The Skill is not in `skills/list`.

### The one folder of SK-02, in a turn (2026-12-18)

SK-CX-22 to SK-CX-25 are in
[the turns with the one folder](./cogwork-skill-to-each-harness-codex-one-folder-turns.md): a real
turn loads a Skill from the folder, the `skill` item takes the name with the prefix, and the agent
reads a second file of a Skill.

## What t3code does

- It fills its `skills` list from `skills/list` with `{ cwds: [cwd] }`, and with `forceReload: true`
  on a second app-server process that it keeps for 30 seconds
  (`apps/server/src/provider/CodexProvider.ts:779`, `:968`) [S]. So the process that lists is not
  the process that runs the thread.
- `ServerProviderSkill` takes `name`, `description`, `path`, `scope`, `enabled`, and `displayName`
  and `shortDescription` from `interface` (`CodexProvider.ts:483`) [S].
- Its composer puts `$name` in the text. Its adapter sends no `skill` item [S].
- It gives its own MCP server in the `config` of the thread, as `mcp_servers.t3-code`, with a second
  entry that has `omit_tools_from: ["code_mode", "deferred"]`. It disables skills for a thread with
  `skills.config` in the same `config` (`CodexAdapterV2.ts:1797`) [S].
- It does not call `skills/extraRoots/set`, `skills/config/write` or a `plugin/*` method [S].

## What Codex writes

Measured with a marker file and `find <cwd> ~/.codex ~/.agents -newer <marker>` [R].

- The working folder and `~/.agents`: no file, in each run.
- `~/.codex/config.toml`: no change (the same modification time before and after all runs).
- `~/.codex`, in a turn with or with no Skill: `logs_2.sqlite`, `state_5.sqlite` and their `-wal`
  and `-shm` files, `cache/codex_apps_tools/<hash>.json`, `cache/codex_apps_server_info/<hash>.json`,
  `node_repl/events.jsonl` and `tmp/arg0-macos/codex-arg0*/`. In some turns also
  `thread_history_1.sqlite`, `turn_metadata_1.sqlite` and `shell_snapshots/<id>.sh`.
- `skills/extraRoots/set` and `skills/list` only: at most `logs_2.sqlite` and `state_5.sqlite-shm`.
- Session files in `~/.codex/sessions` came from other Codex processes of this machine at that time
  (their working folder is `cogwork-endpoint-codex-*`). The threads here were `ephemeral`.
- A new `CODEX_HOME`: Codex makes its databases, `installation_id`, `skills/.system/` and lock files.

## Not proven

- The numbers for (d) are small, and from one low-cost model through a router. They show that the
  path works. They do not give a rate.
- Extra roots for a thread that started before the call, and for `thread/resume`. Not run. In each
  run the call came before `thread/start`.
- `$name` in the text with no `skill` item (case `dollar-name-inside-extra-root`). Not run. The
  docs: the model then finds the skill itself.
- The list of the model has a limit: 2% of the context window [D]. Above it, Codex leaves skills out
  and gives a warning [D]. Not run with a list that large.
- A permission profile of the person that limits read access. Not run.
- A Skill with more files than `SKILL.md` ran on 2026-12-18, in the `read-only` sandbox (SK-CX-24).
- The oldest CLI that has `skills/extraRoots/set`. Not found: the vendored source has one commit.
- `skills/config/write` and `plugin/install` on the real home. Not run, because they write the
  configuration of the person.
- `dynamicTools` of `thread/start` (experimental): a tool that the adapter answers itself, with no
  MCP server. In the schema [R]. Not run.
- `thread/start` writes a `[projects]` trust entry in `config.toml` for a new working folder when
  the sandbox lets the agent write [S, `thread_processor.rs:1555`]. A test in another home wrote no
  entry [R]. The turns here gave the trust in the `config` of the thread.
- The turns ran with the MCP servers of the person. One turn called a tool of the person
  (`ramp-connectors`, tool `github`, status `failed`). `turn.mjs` now disables those servers for the
  thread. The 4 turns of 2026-12-18 ran after that change, and no turn called a tool of the person
  (SK-CX-25).

## The path this research recommends

**`skills/extraRoots/set`, plus a `skill` item when the person selects the Skill.** It is the only
option that passes (a), (b) and (c) on the stable API. The MCP path and the instructions path keep
the Skill out of `skills/list`. The plugin path writes the configuration of the person. The
capability root is experimental and is not in `skills/list`.

What the adapter does:

1. After `initialize`, and before `thread/start`, it calls `skills/extraRoots/set` with the full
   list of folders. It does this in each app-server process, also in a process that only lists.
2. It calls the request again, with the full list, when the set of folders changes.
3. For a Skill that the person selects in a menu, it adds the `skill` item with the `name` and
   `path` from `skills/list`. The load then does not depend on the model.

What the adapter needs from Cogwork:

- The absolute path of each folder of Skills. Each child folder holds one `SKILL.md`.
- The folder must be real files on disk that the shell of the agent can read. Codex and the agent
  read the files directly [R]. A folder inside an archive of the app does not work [I].
- A name for each Skill that no skill of the person has, and that says the task. The model gets
  only the name and the path (SK-CX-04, SK-CX-05).
- The folder paths, to tell the Skills of Cogwork from the skills of the person in a menu. The scope
  is `user` for the two, and `pluginId` is `null`.

A possible addition for (d): the name of each Skill in the `instructions` of the Cogwork MCP server,
or a line in `developerInstructions`. The two worked in 1 of 1 turn.

**A Plugin and the Skills of Cogwork can use one path.** The `skills` folder of a Plugin is one more
entry in `extraRoots` [R, two folders in one call]. Its MCP servers go in the `config` of the thread
(SK-CX-15). The names get no Plugin prefix, so Cogwork must make them unique.

**A later check changes the last sentence.** When a folder above the extra root holds a Plugin
manifest, Codex gives each Skill of the root the name `<plugin name>:<skill name>` [R, listing].
`.claude-plugin/plugin.json` counts as such a manifest [S, `utils/plugins/src/plugin_namespace.rs`].
See SK-02 in [the findings for the three together](./cogwork-skill-to-each-harness-findings.md). A real turn with such a folder loaded
the Skill, and the `skill` item takes the name with the prefix (SK-CX-22, SK-CX-23).

## How to run the probes

The scripts are in `cogwork-skill-to-each-harness-probes/codex/`. They need `codex` on the `PATH`
and a sign-in. Each makes its own folders in the temp folder.

```sh
cd docs/research/cogwork-skill-to-each-harness-probes/codex
./measure.sh list.mjs                  # SK-CX-01 to 03, 09. No model call.
./measure.sh list-repo-and-collision.mjs   # SK-CX-03, 04. No model call.
./measure.sh mcp-status.mjs            # SK-CX-15, 18, 19. No model call.
node temp-home.mjs                     # SK-CX-12, 14. Another CODEX_HOME, no sign-in.
node capability-root-list.mjs          # SK-CX-13. No model call.
./measure.sh turn.mjs <case>           # One model turn. No argument gives the list of cases.
PROBE_MODEL=default ./measure.sh turn.mjs extra-roots
```

`measure.sh` runs one script in a new working folder and then prints each file that changed in that
folder, in `~/.codex` and in `~/.agents`. `PROBE_DRY_RUN=1` starts the thread and sends no turn.
`PROBE_KEEP_PERSON_MCP=1` keeps the MCP servers of the person, as in the turns of this note.
