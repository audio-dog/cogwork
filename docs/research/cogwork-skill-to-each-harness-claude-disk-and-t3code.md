# Disk, t3code, limits, and how to run

Part of [Cogwork Skills to Claude Code](./cogwork-skill-to-each-harness-claude.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

## What each option writes

The measure: the probe makes a marker file, runs the session, then runs
`find <working folder> ~/.claude ~/.claude.json -newer <marker>`. It also compares the keys of
`~/.claude.json` before and after. Other sessions of Claude Code ran on this computer at the same
time. So the probe ties a file to a run by the session id, by the working folder name, or by a
Cogwork name in a key.

**The working folder.** No run wrote a file in the working folder [R, each turn and each listing run].

**What each run writes, with any option** [R]:

- `~/.claude/projects/<working folder, with dashes>/<session id>.jsonl`: the transcript. Only a turn
  writes it. One run also made a `memory/` folder there. One run made `<session id>/tool-results/`.
- `~/.claude/session-env/<session id>/`: an empty folder, in each turn that had the `user` source.
- `~/.claude.json`, key `pluginUsage`, the entry of the plugin of the person. It changed in each run
  that had the `user` source, and in no run without it.

**What an option adds** [R]:

| Option                                                        | Added write                                                                                                    |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `plugins`                                                     | `~/.claude.json`: `pluginUsage["cogwork@inline"]`, and at each use `skillUsage["cogwork:cogwork-probe-stack"]` |
| `plugins`, the plugin has an MCP server                       | Also the empty folder `~/.claude/plugins/data/cogwork-bundle-inline/`                                          |
| `plugins` with `skipMcpDiscovery: true`                       | `pluginUsage["cogwork-skip@inline"]` only. No data folder.                                                     |
| `additionalDirectories`                                       | `~/.claude.json`: `skillUsage["cogwork-probe-stack"]` at each use                                              |
| MCP prompt, when the person uses it                           | `~/.claude.json`: `skillUsage["mcp__cogwork-probe__cogwork-probe-stack"]`                                      |
| Cogwork Tool, system prompt, MCP resource, MCP `instructions` | Nothing                                                                                                        |
| `CLAUDE_CONFIG_DIR`                                           | Nothing in `~/.claude`. In the given folder: `.claude.json`, `backups/`, `plugins/store/`, `sessions/`         |

When the Harness writes `skillUsage`, it can also write
`~/.claude/backups/.claude.json.backup.<time>`. That occurred in 2 of 6 runs with a Skill use.

**Not tied to a run.** These files changed during the runs. The probe cannot tell which session
wrote them: `~/.claude/sessions/<pid>.json` and `.key`,
`~/.claude/plugins/store/cc-plugin-agents-md_builtin-*.json`, `~/.claude/policy-limits.json.*`,
`~/.claude/remote-settings.json.signature.json`, `~/.claude/cache/gateway-models.json`,
`~/.claude/shell-snapshots/`, and `~/.claude/rm-guard/` (a hook of the person).

**What this research left on the computer.** The research deleted nothing below `~/.claude`.

- `~/.claude.json`: the `pluginUsage` keys `cogwork@inline`, `cogwork-bundle@inline`,
  `cogwork-bare@inline`, `cogwork-probe-stack@inline` and `cogwork-skip@inline`; the `skillUsage`
  keys `cogwork:cogwork-probe-stack` (4 uses), `cogwork-probe-stack` (1 use) and
  `mcp__cogwork-probe__cogwork-probe-stack` (1 use).
- `~/.claude/backups/.claude.json.backup.1797541261446` and `.claude.json.backup.1797541451194`.
- `~/.claude/plugins/data/cogwork-bundle-inline/` (empty).
- 13 transcript folders `~/.claude/projects/-private-tmp-cw-skill-claude-5DmG3Z-runs-turn-*`.
- One empty folder in `~/.claude/session-env/` for each session that had the `user` source.

## What t3code does for Claude

t3code is the reference app, at `.repos/t3code` (commit `61ee644f`). All claims here are [S].

- **It gives Claude no Skill of its own.** `makeClaudeQueryOptions`
  (`apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts:2713`) sets `plugins` only from the
  `--plugin-dir` flags that the person wrote in the launch arguments of the provider (lines 2777 and
  2935). It sets no `skills` option and no `settingSources`, so the SDK default applies: all sources.
  `additionalDirectories` holds the working folder, more roots of the workspace, the attachments
  folder, and the `--add-dir` flags of the person (line 2940).
- **Slash commands come from the Harness.** A probe session with no turn
  (`buildClaudeCapabilitiesProbeQueryOptions`, `apps/server/src/provider/ClaudeProvider.ts:259`)
  uses `settingSources: ["user", "project", "local"]`, `settings: { disableAllHooks: true }`,
  `mcpServers: {}`, `strictMcpConfig` and `persistSession: false`. It reads
  `initializationResult().commands` (line 531) and maps `name`, `description` and `argumentHint`
  (`parseClaudeInitializationCommands`, line 386). So an MCP prompt is not in its list.
- **Skills come from its own scan of the disk.** `discoverClaudeSkills`
  (`apps/server/src/provider/Drivers/ClaudeSkills.ts:893`) reads the folders that Claude Code reads:
  the managed folder, `<config folder>/skills`, `<working folder>/.claude/skills`, the `--add-dir`
  folders, the synced skills, the `--plugin-dir` and `CLAUDE_CODE_PLUGIN_DIRS` plugins, and the
  installed plugins. Each `ServerProviderSkill` (`packages/contracts/src/server.ts:134`) has a
  `name`, a `path` to the `SKILL.md`, a `scope` and `enabled`. A plugin skill gets the name
  `<plugin>:<skill>`. It does not use `reloadSkills()` or `system/init.skills`.
- **A `$name` mention goes to Claude as `/name`.** `planClaudeSkillDispatch`
  (`apps/server/src/provider/Drivers/ClaudeSkillDispatch.ts`) puts `/name` at the start of the last
  text block, because Claude expands one skill for each message, and only there.

## What is not proven

- Each [R] for (d) is one run with one small model (`claude-haiku-5-5`), in a session that also had
  the skills and the MCP servers of the person. A different model can choose differently. The MCP
  resource result has 2 runs.
- A turn with the plugin and `settingSources: []` did not get to the model (the spend limit of the
  account). Only the listing is proven for that mix.
- No turn ran for `pluginDelivery: "initialize"`, for `CLAUDE_CODE_PLUGIN_DIRS`, or for a plugin with
  no manifest. Only the listing is proven.
- `CLAUDE_CONFIG_DIR` with a sign-in in that folder was not run.
- The effect of the `skills` option on what the model sees was not measured.
- The probe did not find a setting that stops the `pluginUsage` and `skillUsage` records. It did not
  prove that there is none.
- A Skill that reads a file beside its `SKILL.md` ran on 2026-12-18: the agent reads the file, and
  the read makes a permission request (SK-C-20, SK-C-21).
- The CLI inside the sandbox of Cogwork was not run. The earlier adapter research starts one CLI
  process for each model call, so the adapter gives the plugin folder at each start [I].
- The `commands_changed` message, a `.zip` plugin, `--plugin-url`, `reloadPlugins`, Windows, and the
  CLI 2.1.352 that the SDK carries were not run.
- The commands list came with the MCP prompt in each run. The probe did not test a slow MCP server.

## How to run the probes again

The scripts are in `docs/research/cogwork-skill-to-each-harness-probes/claude/`. They read the Skill
and the MCP server of the folder above. They write only below the scratch folder.

```sh
S=$(mktemp -d /tmp/cw-skill-claude.XXXXXX)
(cd "$S" && npm init -y && npm install @anthropic-ai/claude-agent-sdk@0.3.352)
cd docs/research/cogwork-skill-to-each-harness-probes/claude
PROBE_SCRATCH=$S node list.mjs                  # each listing variant, no model call
PROBE_SCRATCH=$S node list.mjs plugin added-folder
PROBE_SCRATCH=$S node turn.mjs plugin mcp-tools # one real turn for each name
```

- `probe-lib.mjs`: the clean environment, the fixtures, the MCP server start, and the disk measure.
- `list.mjs`: 28 variants. Each prints one JSON line: the probe entries of
  `initializationResult().commands` and `reloadSkills().skills`, and the writes.
- `turn.mjs`: 13 variants. Each prints the reply, the `system/init` fields, the tool calls, the
  permission requests, the requests that the MCP server got, and the writes. It allows only `Skill`,
  `Read`, `ToolSearch`, the two MCP resource tools and the tools of the probe server.
- `plugin/cogwork/`: the plugin shape, a manifest and `skills/cogwork-probe-stack/SKILL.md`.
- `one-folder-turn.mjs`: 5 variants, with the folder of SK-02 and two Skills. It allows only `Skill`,
  and `Read` of a file in that folder. `PROBE_SCRATCH=$S node one-folder-turn.mjs stack relations`.
- `PROBE_CLAUDE` sets the CLI path. `PROBE_PERSON_SKILL` names one skill in `~/.claude/skills`
  (default `grilling`). `PROBE_DEBUG=1` prints the stderr of the CLI.
