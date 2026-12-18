# A Skill of Cogwork on Cursor

Research for [issue 1750](https://github.com/audio-dog/cogwork/issues/1750), Cursor part. The Harness
is Cursor, which the adapter drives through the local agent of `@cursor/sdk`. Nothing here is a
decision.

**The question.** Cogwork ships a Skill as files in its own package. How does the adapter give that
Skill to the agent with no file in the working folder and no change to the configuration of the
person?

**The short answer.** The SDK has one native option that does it: `local.dirs`. The adapter gives it
a folder that holds `.agents/skills/<name>/SKILL.md`, and `local.settingSources` must include
`"project"`. The Skill is then in the list of skills that the SDK sends to the Cursor service, with
the skills of the Project. The SDK wrote no file. A Cogwork Tool also reaches the agent, as an inline
MCP server or as a custom tool of the SDK, with no setting source.

**The model turns ran on 2026-12-18**, for
[Run the turns of the Skill research that the Cursor usage limit stopped](https://github.com/audio-dog/cogwork/issues/1761).
On 2026-12-17 the Cursor account was at the monthly usage limit of its organization, and the service
refused each turn (SK-U-01). With usage again, the agent loaded the Skill of the native option with
no line in the instructions in 8 of 8 turns. The findings are [SK-U-19 to SK-U-29](./cogwork-skill-to-each-harness-cursor-turns.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

## Versions

- `@cursor/sdk` 1.6.0, the newest version, installed in a temporary folder. Two cases ran again on
  1.5.5, the version that t3code pins. Node.js 22.23.1, macOS 26.5.2 on arm64.
- Installed CLI: `cursor-agent` 2026.12.01. It was not run for a turn.
- t3code: `.repos/t3code` commit `61ee644f`.
- Docs, read 2026-12-17: `cursor.com/docs` redirects to `docs.grok.com/build/agents-window/`. The pages
  are `skills`, `sdk/typescript`, `mcp` and `plugins`. The docs name the product "Grok Build".
- Model in each request: `composer-2.5`. Three more were tried: `default`, `auto-smart`, `gpt-5.4-nano`.
- The turns of 2026-12-18: 33 runs on 1.6.0 with `composer-2.5`. 33 turns got a reply of the model.

## What "ran" means in this note

Each case is one process: `node skill-turn.mjs <case>`. It makes an SDK agent in a new folder below
`/tmp` and sends one message. In each case [R]:

1. The SDK made the agent, read its setting sources, and connected each MCP server.
2. The SDK sent the run request. The service answered `RATE_LIMITED`.
3. The probe then read the **request context**. This is the message that the SDK builds for the
   service: the rules, the skills, the MCP tools, the MCP instructions and the workspace paths. The
   probe calls the function of the SDK that builds it.

Step 3 needs an **instrumented copy** of the SDK: `instrument-sdk.mjs` adds three assignments to one
file of the bundle, so that the probe can reach three objects. It changes no behaviour. In three
cases a part of the request context was also in the request on the network, which the probe records
([SK-U-02](./cogwork-skill-to-each-harness-cursor-findings.md)).

A cell with [R] in columns (a), (b) and (c) thus proves what the Harness reads, sends and writes. It
does not prove what the model does.

Column (d) is from the turns of 2026-12-18. There the service answered, and the probe recorded the
reply, each tool call, and each request to `onToolApproval`. "n of n" is the number of turns where the
reply had the code word.

## Result for each candidate

The columns: **(a)** is the Skill in a list that a client can show in the `/` menu and the `$` menu;
**(b)** do the skills, rules and plugins of the person continue to load; **(c)** which files does it
write; **(d)** does the agent load the Skill when it needs it, with no line in the instructions.

No call of the SDK lists skills or slash commands, for any row [S]. So in column (a), "in the
catalog" means: the Skill is in the list that the SDK sends to the service.

| Candidate                                            | (a)                                                                                                     | (b)                                                                                                                    | (c)                                                                                       | (d)                                                                                                                                           |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **1a. `local.dirs` and `"project"`**                 | In the catalog, as a skill, with its description and text [R].                                          | Project skills stay [R]. User skills stay when `"user"` is also set [R]. With no `"project"`, the Skill is absent [R]. | No file in the working folder, the Skill folder or the home folder [R, refused turn].     | Yes: 8 of 8 turns [R]. The agent reads the `SKILL.md` with `read`, and no request comes (SK-U-19).                                            |
| **1b. A Plugin folder in `~/.cursor/plugins/local`** | In the catalog, as a plugin skill [R, a home folder of the probe].                                      | Loads each plugin of the account also: 141 skills [R].                                                                 | Needs a folder below `~/.cursor`. The SDK wrote 2,646 entries in `~/.cursor/plugins` [R]. | Not run: it loads each plugin of the account.                                                                                                 |
| **1c. The `skills` field of an MCP server**          | Not in the catalog [R].                                                                                 | No effect.                                                                                                             | None [R].                                                                                 | No. The SDK reads no skill from the server [R, S].                                                                                            |
| **2a. A Cogwork Tool, inline `mcpServers`**          | Not a skill. `skill-list` and `skill-load` are in the tools of the request context [R].                 | No setting source is necessary, so all values of (b) are possible.                                                     | No file. `~/.cursor/mcp.json` did not change [R].                                         | Yes: 1 of 1, and 1 of 1 with the sandbox on [R]. Each call makes a request to `onToolApproval` (SK-U-23).                                     |
| **2b. A Cogwork Tool, `local.customTools`**          | Not a skill. The two tools and a generated text with their descriptions are in the request context [R]. | As 2a.                                                                                                                 | No file [R].                                                                              | Yes: 1 of 1, and 1 of 1 with the sandbox on [R]. No request comes (SK-U-22).                                                                  |
| **3a. `systemPrompt: { append }`**                   | No.                                                                                                     | No effect.                                                                                                             | No file [R].                                                                              | Not applicable: it is the line. The service refused it for this account: "Custom system prompt is not enabled for this account" [R, SK-U-24]. |
| **3b. A line in the first message**                  | No.                                                                                                     | No effect.                                                                                                             | No file [R].                                                                              | Not applicable: it is the line. The agent read the file: 1 of 1, and 1 of 1 with the sandbox on [R, SK-U-24].                                 |
| **4a. An MCP prompt**                                | No. The SDK calls `prompts/list` and gives the result to nothing [R, S].                                | No effect.                                                                                                             | None [R].                                                                                 | No. The model has no tool for a prompt [S].                                                                                                   |
| **4b. An MCP resource**                              | No. The SDK calls `resources/list`; the request context has no resource [R].                            | No effect.                                                                                                             | None [R].                                                                                 | Weak: the agent read the resource in 2 of 2 turns, after 6 to 15 file searches [R, SK-U-25].                                                  |
| **4c. The `instructions` field of `initialize`**     | No.                                                                                                     | No effect.                                                                                                             | None [R].                                                                                 | Not applicable: it is a line. The text reached the model in 3 of 3 turns [R, SK-U-25].                                                        |

"The research of 2026-12-15" is
[the Cursor SDK in a child process](https://github.com/audio-dog/cogwork/issues/1705), on the branch
`research/cursor-sdk-live-turn`.

## What a client does for the menus

- **The SDK reports nothing.** `Agent`, `Cursor` and the run have no call for skills or slash
  commands. The `system` message of a run has `tools` only [S, `messages.d.ts`; D].
- **For the Skills of Cogwork and of a Plugin, Cogwork has the data.** It reads the `name` and the
  `description` from each `SKILL.md` that it ships.
- **For the skills of the person, the client must scan the folders**, as t3code does
  ([SK-U-17](./cogwork-skill-to-each-harness-cursor-findings.md)). The list of folders is in SK-U-03.
- **t3code puts `/name` in the text of the message.** Its composer writes `$name`, and its adapter
  changes that to `/name` [S]. The docs say that a person invokes a skill with `/` in the chat of
  Cursor [D]. That `/name` in a message of the SDK invokes the skill is a comment in t3code [S]. It
  ran on 2026-12-18: the message `/<name>` loaded the Skill in 1 of 1 turn, but it is text for the
  model, and it does not load a Skill that has `disable-model-invocation` (SK-U-20, SK-U-21).

## The path that I recommend for this Harness

**Recommendation: the native option, 1a.** Give the Skills to the SDK as an extra workspace root:
`local.dirs: [<root>]`, with `"project"` in `local.settingSources`.

The reason:

- It is the only path where Cursor knows the Skill as a skill. The Skill is in the same list as the
  skills of the person, with the same fields [R]. The agent of Cursor is made to choose from that
  list [D]. A Cogwork Tool is one step more for the model: it must first decide to call `skill-list`.
- It writes no file in the working folder, in the home folder or in the configuration of Cursor [R].
- The skills of the person continue to load, and the adapter controls that with the same option [R].
- A Plugin's skills and Cogwork's own Skills use the same path (see below).

Three conditions come with it. Each one is a cost of this path:

1. **It needs `"project"`.** That source also loads the rules, the hooks and the MCP servers of the
   Project folder. t3code removes `"project"` in each mode but full access [S]. If Cogwork does the
   same, its own Skills go away in those modes ([SK-U-06](./cogwork-skill-to-each-harness-cursor-findings.md)).
2. **The root becomes a workspace folder.** The model sees its path as a second workspace
   ([SK-U-08](./cogwork-skill-to-each-harness-cursor-findings.md)). So the root must hold the Skills
   and nothing else. It must not be the root of the engine package. The agent searches the root with
   `glob` and `grep` (SK-U-21). In each Permission mode it can change a file of the root with a shell
   command, and no request goes to the person ([SK-U-27](./cogwork-skill-to-each-harness-cursor-turns.md)).
3. **Column (d) passed on 2026-12-18**, in 8 of 8 turns of one model ([SK-U-19](./cogwork-skill-to-each-harness-cursor-turns.md)).

**Where `"project"` is off, the path is 2b, a custom tool.** It needs no setting source, and it loaded
the Skill with the sandbox of the SDK on and off, with no request (SK-U-22). The adapter already needs a custom tool for a question
of the agent. Put the name and the description of each Skill in the description of the tool: the SDK
copies each tool description into a text of the request context [R].

### What the adapter needs from Cogwork

For the native option:

- **One absolute path of a root folder** for each source of Skills: the Cogwork package, and each
  Plugin. Below the root, each Skill is `<root>/.agents/skills/<name>/SKILL.md`. `.cursor/skills` has
  the same effect [R].
- **The files must be real files below the root.** A link to a folder that is not below the root does
  not load [R, SK-U-07]. So the package ships this layout, or Cogwork copies the Skills to such a
  folder in its own Data folder. A file inside an archive of the app is not a file for the SDK [I].
- **The folder name is the name of the Skill.** Lowercase letters, digits and hyphens, 64 characters
  at most. The `name` in the file must be the same. The `description` has a limit of 1,024
  characters. The SDK gives a warning for each, and it loads the Skill [S].
- **The setting sources of the thread**, with `"project"` in them.
- **The same options on each `Agent.create` and `Agent.resume`** [I: the SDK does not say that it
  keeps `dirs`].

For a Cogwork Tool: the name, the description and the absolute path of the `SKILL.md` of each Skill.

### A Plugin's skills and Cogwork's own Skills

**Yes, one path is possible.** Each `dirs` entry is one more root, so the adapter gives one root for
the Cogwork package and one for each Plugin [R: two extra roots, one Skill from each]. The condition is the layout: a
`skills` folder at the top of a Plugin is not a skill folder for Cursor. Its skills must be below
`.agents/skills` or `.cursor/skills` of the root. The Plugin route of Cursor itself (1b) is not a
choice: it needs a folder below `~/.cursor`, and it loads each plugin of the account. The MCP servers
of a Plugin go in `mcpServers`, which is a second option on the same call.

## Parts

- [The turns of 2026-12-18](./cogwork-skill-to-each-harness-cursor-turns.md): SK-U-19 to SK-U-29, from real turns.
- [The findings](./cogwork-skill-to-each-harness-cursor-findings.md): each finding with its label,
  what t3code does, what each option writes to disk, what is not proven, and how to run the probe
  again.
- The probe: `docs/research/cogwork-skill-to-each-harness-probes/cursor/`. `results.jsonl` has one
  line for each case of 2026-12-17. The three `turn-results-*.jsonl` files have one line for each run of 2026-12-18.
