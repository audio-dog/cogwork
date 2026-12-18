# A Skill of Cogwork on Cursor: the findings

Part of [a Skill of Cogwork on Cursor](./cogwork-skill-to-each-harness-cursor.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. "The bundle" is
`node_modules/@cursor/sdk/dist/esm/187.js` of 1.6.0, which is minified: a source reference gives a
string to search for. `bundle-grep.mjs` prints the text around a string. A "refused turn" is a turn
that the service answered with `RATE_LIMITED`.

## The findings

**SK-U-01. No model turn ran on 2026-12-17 [R].** The turns ran on 2026-12-18: see
[the turns of 2026-12-18](./cogwork-skill-to-each-harness-cursor-turns.md), SK-U-19 to SK-U-29. Each of 43 turn requests ended with `RATE_LIMITED`: "You've
reached your monthly usage limit. This limit is managed by your organization's group policy." Four
models gave the same answer, and so did a run with the team id of the account. The credential is the
one of the earlier research, `~/.cogwork-probe/cursor-sdk/sign-in.json`. The Cursor CLI on this
machine is signed in to the same account and the same team (the probe compared a hash of the two
addresses), so it was not tried. No tool call ran, and the agent called no MCP server of the person.

**SK-U-02. What the probe reads in its place [R].** The SDK builds a request context for the service
(`LocalRequestContextExecutor.execute` in the bundle). The probe calls it after the refused turn. Three
cases show that this is the data that goes to the service. In the case `dirs-no-project` the run
request on the network had the four skills of the home folder, each with its path, its frontmatter and
its text. In the cases `custom-tools` and `mcp-tools` it had the two tools. In the other runs the
service refused the turn before the SDK sent the context. `results.jsonl` has this in `sentOnWire`.

**SK-U-03. The folders that the SDK reads skills from [S, R].** The bundle has the list (search
`skills-cursor`):

| Where                                                               | Folders                                                                               | Proof                                                     |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Each workspace root: the working folder and each `local.dirs` entry | `.cursor/skills`, `.agents/skills`, `.claude/skills`, `.codex/skills`, `.grok/skills` | [R] for `.cursor` and `.agents`. [S] for the other three. |
| The home folder                                                     | The same five                                                                         | [R] for four. [S] for `.grok`.                            |
| Built-in skills of Cursor                                           | `~/.cursor/skills-cursor`                                                             | [R]                                                       |
| Plugins                                                             | `~/.cursor/plugins/cache/...` and `~/.cursor/plugins/local/<plugin>/skills`           | [R]                                                       |
| Nested: a `.cursor` or `.agents` folder at a lower level of a root  | Only when the root is in a git repository                                             | [S, `NestedExtensibilityService`]                         |

The docs give the same folders; they give `.grok/skills` for the terminal program only [D]. The folders of other Harnesses are always on in the
SDK: the switch for them is a constant [S, `getThirdPartyExtensibilityEnabled`].

**SK-U-04. `local.settingSources` is the only switch, and no value loads skills only [S, R].** The
default is the empty list, and then the SDK loads no skill and no rule [R, case `control`].

| Value       | Skills it loads                                                   | What comes with it                                                                             |
| ----------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `"project"` | Those of each workspace root [R]                                  | The rules, `.cursor/mcp.json` and `.cursor/hooks.json` of the working folder [S]               |
| `"user"`    | Those of the home folder [R]                                      | `~/.cursor/mcp.json` and `~/.cursor/hooks.json` [S]                                            |
| `"team"`    | The built-in skills of Cursor: 20 here [R]                        | The SDK downloads them to `~/.cursor/skills-cursor` [R]                                        |
| `"plugins"` | Those of each plugin of the account, and of each local plugin [R] | The MCP servers of the plugins. The SDK downloads the plugins to `~/.cursor/plugins/cache` [R] |
| `"mdm"`     | None                                                              | Hooks of the enterprise [S]                                                                    |
| `"all"`     | All of the above [R]                                              | All of the above                                                                               |

**SK-U-05. `local.dirs` adds a folder of Skills [R].** With `dirs: [<root>]` and `"project"`, the
Skill at `<root>/.cursor/skills/cogwork-probe-stack/SKILL.md` is in `agentSkills` of the request
context, with its path, its description and its full text. It is also in `rules`, with the type
`agentFetched`. `<root>/.agents/skills/` gave the same result. A skill in the working folder was in
the same list. Two roots gave one Skill from each [R, case `dirs-two-roots`]. The result is the same
on 1.5.5.

**SK-U-06. With no `"project"`, the Skill of `dirs` is absent [R].** With `["user"]`, the request
context had the four skills of the home folder and not the Skill of the root. The filter is in the
bundle: `allowedRoots` holds the workspace roots only when `"project"` is set (search
`allowedRoots:[...n?i:[]`).

**SK-U-07. A link out of the root does not load [R, S].** `<root>/.agents/skills/<name>` as a link to
the fixture folder gave no skill. The filter compares the real path of each `SKILL.md` with the real
path of each permitted root (search `function $L(`).

**SK-U-08. A `dirs` root is a workspace folder [R, S].** The request context has it in
`env.workspacePaths`, after the working folder. So the model sees its path. The read limit of the SDK
permits the workspace roots (search `resolveWorkspaceReadRoots`) [S]. [SK-U-27](./cogwork-skill-to-each-harness-cursor-turns.md) has what the agent
can write there [R].

**SK-U-09. The SDK has no other native option [S].** `options.d.ts` has no option for a skill folder
or a plugin folder. No environment variable adds one: the bundle reads `CURSOR_CONFIG_DIR` only for
`cli-config.json`. The CLI has `--add-dir` and `--plugin-dir`; the SDK has the first only, as `dirs`.
`local.fs` turns skill discovery off.

**SK-U-10. The Plugin route of Cursor needs the home folder [R, D].** A plugin in
`~/.cursor/plugins/local/<name>`, with `.cursor-plugin/plugin.json` and `skills/<skill>/SKILL.md`,
loads when `"plugins"` is set. It ran with a home folder of the probe (`HOME` set to a folder below
`/tmp`), not with the home folder of the person. `"plugins"` also loaded each plugin of the account:
141 skills and the tools of one plugin MCP server.

**SK-U-11. An inline MCP server needs no file [R].** One `mcpServers` entry on `Agent.create`, as
`http` with a header or as `stdio`, with no setting source: the SDK sent `initialize` and
`tools/list`, and the request context had the tools `cogwork-skill-list` and `cogwork-skill-load`.
`~/.cursor/mcp.json` did not change. The call of such a tool is in the research of 2026-12-15: it ran
with no sandbox of the SDK, and 1.5.5 refused it with the sandbox on. 1.6.0 adds `local.onToolApproval`,
which can approve an MCP call that the sandbox refuses [S, `options.d.ts`]; not run. A team policy
can stop an inline server [S, `InlineMcpServersBlockedError`].

**SK-U-12. A custom tool needs no file and no setting source [R].** `local.customTools` gives the
server `custom-user-tools`. The request context has the two tools, and an `mcpInstructions` text that
the SDK writes: "Available tools:" and one line for each tool with its description.

**SK-U-13. The `instructions` field reaches the request context [R].** The text of `initialize` is in
`mcpInstructions` and in `mcpMetaToolOptions.mcpDescriptors[].serverUseInstructions`, on 1.6.0 and
1.5.5. So an MCP endpoint of Cogwork can carry one line for the agent with no system prompt option.

**SK-U-14. An MCP prompt is no channel, and an MCP resource is a weak one [R, S].** The SDK called
`prompts/list` and `resources/list`. The request context had no prompt and no resource. The bundle
has two model tools for a resource, `ListMcpResources` and `FetchMcpResource`, and none for a prompt.
The docs say that prompts are "for users" [D]; the SDK gives them to no caller.

**SK-U-15. The `skills` field of an MCP server only declares a capability [R, S].** With
`skills: "auto"`, `initialize` had `capabilities.extensions["io.modelcontextprotocol/skills"]`. The
probe server `mcp-skills-extension-server.mjs` declared the same extension and served
`skill://index.json` and `skill://cogwork-probe-stack/SKILL.md`. The SDK called `resources/list` and
read nothing. The request context had no skill. The bundle has no code that reads `skill://`. The
docs do not have the field.

**SK-U-16. One option takes instructions, and the service limits it [S, D, R].** `systemPrompt` takes
a string, or `{ append }`, which keeps the prompt of Cursor. `Agent.create` accepted it, and the text
was in the run request [R]. "Server-side access is enabled per account" [S, `options.d.ts`]: the
usage limit came first, so this account is not tested. The SDK has no option for a rule. A read of a
path that is not in a workspace root can be refused: `ToolApprovalRequest` has the kind `read`, "a
read outside the workspace that the run's read boundary blocks" [S].

**SK-U-17. The SDK lists no skill [S, D].** See "What t3code does".

**SK-U-18. In the records of this machine, the agent of Cursor reads a `SKILL.md` with its `Read`
tool [R, records only].** 160 of 439 transcripts of the Cursor app and CLI since 2026-11-15 contain
`SKILL.md`. In the first 40 of them, 129 tool calls are a `Read` of a path
`.../skills/<name>/SKILL.md`. I read the tool name and the path only. This is not the SDK, and it does
not show who chose the skill.

## The turns of 2026-12-18

SK-U-19 to SK-U-29 are in [the turns of 2026-12-18](./cogwork-skill-to-each-harness-cursor-turns.md):
what the agent does with the Skill in a real turn, on each path and in each Permission mode.

## What t3code does

Read in `.repos/t3code` at `61ee644f` [S].

- **The SDK options** (`packages/provider-cursor/src/server/adapter.ts:326-376`). `settingSources` is
  `["project", "user", "team", "mdm", "plugins"]` in full access, and the same with no `"project"` in
  each other mode. `dirs` holds the extra roots of the workspace. t3code has no option for a skill.
- **It patches `@cursor/sdk` 1.5.5** (`pnpm-workspace.yaml:296-298`, `patches/@cursor__sdk@1.5.5.patch`).
  The part that I read (lines 117-144) changes the filter of SK-U-07, so that a rule file of a parent
  folder passes. It adds no skill folder.
- **It fills `skills` with its own scan** (`skills.ts:252-262`, `driver.ts:333-351`). It reads
  `.cursor/skills`, `.agents/skills`, `.codex/skills` and `.claude/skills` below the working folder and
  below the home folder, then `~/.cursor/skills-cursor`. It asks the SDK nothing. It does not scan
  `.grok/skills`, a plugin, or a `dirs` root.
- **`slashCommands` is one fixed entry**, `compact` (`status.ts:66`).
- **A mention.** The composer writes `$name`. The adapter changes it to `/name`
  (`skills.ts:312-324`). For a skill with `disable-model-invocation`, it adds the text of the
  `SKILL.md` to the message, because "Cursor hides" such a skill from the model (`skills.ts:331-342`).
- **Its own MCP server** goes in `mcpServers` of each send, with a URL and a header
  (`adapter.ts:246-250`).

## What each option writes to disk

Measured with a marker file and `find -newer`, in the working folder, the Skill root, `~/.cursor`, and
the top level of the home folder [R]. Each run of the table is a refused turn. [SK-U-28](./cogwork-skill-to-each-harness-cursor-turns.md) has
the writes of a full turn.

| Option                                                                  | The working folder and the Skill root | The home folder                                                                                      |
| ----------------------------------------------------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `settingSources: []`, with `dirs`, an inline MCP server or custom tools | Nothing                               | Nothing                                                                                              |
| `["project"]` with `dirs`                                               | Nothing                               | Nothing                                                                                              |
| `["user"]`                                                              | Nothing                               | Nothing                                                                                              |
| `["team"]`                                                              | Nothing                               | `~/.cursor/skills-cursor/`: 48 entries                                                               |
| `["plugins"]`, `["all"]`                                                | Nothing                               | `~/.cursor/plugins/`: 2,646 entries. `~/.cursor/projects/<name of the working folder>/mcp-auth.json` |

- The rows for the home folder come from runs with a home folder of the probe. With the home folder
  of the person, the runs with `[]` and `["project"]` changed no file below `~/.cursor` that the probe
  can assign to the SDK. Two kinds of file changed in that time, and each one has a different
  cause [I]: `~/.cursor/skills-cursor/.sync-manifest.json` (the Cursor app was open, and a run with
  `[]` on a home folder of the probe wrote no such file), and files of a git worktree of another task
  in `~/.cursor/worktrees/`.
- **The store of the agent** is in the folder that the adapter gives (`JsonlLocalAgentStore`): 3 files.
  With no store option, the default is `~/.cursor/projects/<name>/sdk-agent-store/` [S].
- **A full turn writes a transcript** in `~/.cursor/projects/<name>/agent-transcripts/`. The runs of
  2026-12-15 left 48 folders in `~/.cursor/projects/`, and the one that I opened holds a transcript
  [R, on disk]. I found no option of the SDK that moves it.

## Not proven

The turns of 2026-12-18 proved six lines of this list: column (d), `/name`, `systemPrompt`, the
writes of a full turn, the limits of the sandbox for a `dirs` root, and `onToolApproval` for an MCP
call. These stay:

- **Each load rate.** Each number is from 1 to 8 turns of one model, `composer-2.5`.
- A model that is not `composer-2.5`.
- The classifier of Auto-review. No step of the probe made a request that it had to decide.
- A `dirs` root that the agent cannot write, for example files with no write permission.
- `Agent.resume` with `dirs`.
- `"user"` and `"all"` with the home folder of the person: not run, because they start the MCP
  servers and the hooks of the person.
- Windows and Linux.

## Run the probe again

```sh
tmp=$(mktemp -d /tmp/cursor-skill-XXXXXX) && (cd "$tmp" && npm init -y && npm install --ignore-scripts @cursor/sdk@1.6.0)
cd docs/research/cogwork-skill-to-each-harness-probes/cursor
node instrument-sdk.mjs "$tmp/node_modules/@cursor/sdk"   # leave out for an unchanged SDK
export SCRATCH="$tmp" SDK_ENTRY="$tmp/node_modules/@cursor/sdk/dist/esm/index.js"
node skill-turn.mjs dirs-agents      # the cases are in cases.mjs
node summarize.mjs "$tmp"            # one line for each case, as in results.jsonl
node summarize-turns.mjs "$tmp"      # one line for each run with its turns
CASES='^mode' node summarize-turns.mjs "$tmp"   # as in turn-results-permission-modes.jsonl
```

- A case with `mode-` in its name turns on the shell tool and the edit tool. Give it a scratch folder
  below the home folder (`SCRATCH`), because the sandbox permits each write below `/tmp`.

- The credential: `CURSOR_API_KEY`, or the sign-in file of the earlier research.
- A turn that runs gives `hasCodeWord` and each tool call in `report.json`. The probe approves a read
  of the fixture `SKILL.md` and the two tools of the probe server, and it refuses each other request.
  It turns off the shell, edit, delete, task and web tools. The agent can read each file with no
  request (SK-U-26), so run a case in a scratch folder that has no other run in it.
- A case with `fake-home` in its name sets `HOME` to a folder of the run.
