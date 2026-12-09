# A wait for a person

Part of [the Cursor Harness on `@cursor/sdk`](./cursor-sdk-live-turn.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. The case numbers
are those of [what ran](./cursor-sdk-live-turn-proof.md). The SDK source is `@cursor/sdk` 1.5.5.

## What the SDK does itself

The SDK has no callback that asks a person.

- **Approvals.** A local run answers each approval request itself [S, `dist/esm/977.js`]. With no
  sandbox and no Auto-review, it approves. With a sandbox or Auto-review, it denies: "Local SDK runs
  cannot request interactive approval".
- **The sandbox blocks, and it does not ask** [R, cases 14 and 15]. A write below the home folder
  failed with `operation not permitted`. A write to `/private/tmp` passed. No request came to the
  adapter.
- **Questions.** The SDK answers the AskQuestion tool with "AskQuestion is not available: no one can
  answer until this run ends" [S]. In a real run, the agent did not have the tool: it replied
  `NOTOOL` and made no tool call [R, case 13].
- **The other callbacks do not fit** [S, `options.d.ts`]. `onMcpElicitation` gets only the `url` mode
  of an MCP elicitation. For `onMcpAuthRequest` the types say: "decide without waiting on a person".

So the capability table of t3code is correct for what the SDK gives directly: steer, no approvals,
no questions. The two sections below use parts of the SDK that t3code does not use for this.

## A question: a custom tool

`customTools` of `Agent.create` are callbacks in the host process. The SDK gives them to the agent as
the MCP server `custom-user-tools`. A callback can return a Promise, so it can wait.

- The probe gives the agent one tool, `ask_person`, with a question and a list of options. Its
  callback calls `liveTurn.request({ kind: "question", … })` and returns the answer as the result of
  the tool [R, case 5].
- The types say that a custom tool "never requires interactive approval", also in a run with a
  sandbox or Auto-review [S]. So the question tool works in each permission mode. Not run with a
  sandbox.
- **Limits.** The agent decides when it calls the tool, as with each tool. The tool call shows as an
  `mcp` call, not as a question. `customTools` are for local agents only [S].
- This is a Tool that Cogwork gives to an agent. The same Tool can serve Claude Code and Codex
  through the Tool bridge [I]. The catalog of Cogwork Tools is a later part of the map.

## An approval: a hook

The local runtime of the SDK runs the hooks of Cursor [R]. A hook is a command. The SDK gives it the
tool call as JSON on stdin and reads a JSON answer, with `permission: "allow"` or `"deny"`, from its
stdout. The SDK waits for the hook process.

The probe [R, cases 6 to 10]:

1. The adapter listens on a Unix socket in its own folder.
2. It writes `.cursor/hooks.json` in the working folder of the agent, with one `beforeShellExecution`
   entry. The command is a script of 8 lines that sends its stdin to the socket and prints the answer.
3. The SDK agent has `settingSources: ["project"]`.
4. For each hook call, the adapter calls `liveTurn.request({ kind: "approval", … })`, and answers the
   socket with `allow` or `deny` when the person answered.

Results [R]:

- The command does not run before the answer. A denial reaches the agent as an error of the tool
  call, with the text that the adapter gives.
- A wait of 330 s passed. The hook entry had `timeout: 3600` (seconds). The default limit was not
  measured.
- A cancel during the wait ends the SDK run in 29 ms. The command does not run.
- `preToolUse` runs before a file write also [R, case 12]. The hook input named the tool `Read` for
  the write of a new file. A map from hook inputs to "what the person approves" needs its own tests
  (**Approval names what it approves**).

Limits:

- **The hook file must be in the working folder** [R, case 11]. The SDK reads the project hooks from
  `.cursor/hooks.json` of the working folder only. The other places are the configuration of the
  person or of the machine [S]: `~/.cursor/hooks.json`, `~/.claude/settings.json`, the team and
  enterprise files, and Plugins. Cogwork does not write its files into the Workspace of a person, and
  a repository can have its own `.cursor/hooks.json`.
- **`settingSources: ["project"]` loads more than the hook** [R]. In an empty working folder, the SDK
  logged `ruleCount: 114, skillCount: 114`. With `settingSources: []` it logged nothing. The source of
  those 114 Skills was not examined. A mandatory part must not depend on what the SDK finds on the
  machine (**Explicit over ambient**).
- **A hook that fails does not block**, unless its entry has `failClosed: true` [S]. Not run.
- **The hook sees each tool call of its event.** The adapter must decide which calls need a person.
- The SDK gives the hook the email address of the Cursor account, the model, and the path of the
  transcript [R, the keys of the input].

**A route with no file, not run.** `resourceProviderOptions` lets the host replace the executor of
the shell, the file write, the file read, and the delete tool [S, `options.d.ts`]. An executor in the
host process can wait for a person. The interfaces of the executors "are not published with the SDK",
so this route depends on shapes that the SDK can change with no notice.

## The two transports

|                | ACP (`agent acp`)                                                       | `@cursor/sdk` 1.5.5                                                                                                     |
| -------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Steer          | **No.** A second prompt cancels the turn and the command [R, CLI tests] | **Yes.** `run.steer`, `complete_delivered` [R]                                                                          |
| Cancel         | Yes [R, CLI tests]                                                      | Yes, 31 ms [R]                                                                                                          |
| Approval wait  | **Yes, native.** `session/request_permission` waits [R, CLI tests]      | Not native [S]. Possible through a hook, with a file in the working folder [R]. The sandbox blocks and does not ask [R] |
| Question       | No tool [R, CLI tests]. A tool that waits is possible [I], not run      | No tool [R]. Possible through a custom tool [R]                                                                         |
| Usage and cost | None. Cogwork estimates from the text length [S]                        | Token counts for each turn [S, the earlier research]                                                                    |
| Sign-in        | The sign-in of the Cursor CLI (Host login)                              | A Cursor API key. Not the sign-in of the CLI [R]                                                                        |
| Where it runs  | The `agent` process, which Cogwork starts in the sandbox                | In the process that loads the SDK [S]                                                                                   |

The CLI tests are
[`coding-cli-live-turn-tests.md`](https://github.com/audio-dog/cogwork/blob/research/tanstack-ai-harness-live-turn/docs/research/coding-cli-live-turn-tests.md),
on Cursor CLI 2026.12.01. The CLI of this machine is `2026.12.01-2cce722` [R], so no newer CLI was
available for a second test.

**Only the SDK can give the three parts.** A steer needs the agent to take input during its turn.
ACP has no message for that, and no tool or hook of Cogwork can add it. The two things that the SDK
does not have as callbacks, Cogwork can add from outside the SDK.
