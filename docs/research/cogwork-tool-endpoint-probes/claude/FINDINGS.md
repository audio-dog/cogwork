# Claude Code and the Cogwork Tool endpoint: findings

PROTOTYPE notes for
[Prototype the Cogwork Tool endpoint on each Harness](https://github.com/audio-dog/cogwork/issues/1730).
Versions: Claude Code 2.1.351, Claude Agent SDK 0.3.347, Effect 4.2.1. Date of the runs: 2026-12-17.

## Terms

- A **Harness** is an external coding-agent CLI that Cogwork drives. Here it is Claude Code.
- A **Cogwork Tool** is a function in the daemon that an agent calls.
- The **Tool host** is the module of the daemon that runs each call of a Cogwork Tool.
- A **thread** is one conversation in Cogwork. A **turn** is one message of the person and the work
  of the agent until its reply.
- The **entry** is the MCP server entry that the adapter gives to Claude Code.
- An **agent call** is a Tool call that the model makes in a turn.
- A **host call** is the control request `mcp_call` of the Claude Agent SDK. Claude Code calls the
  Tool with its own MCP client, and no model runs.

Labels: **[R]** ran (with the log file), **[S]** read in source (file and line), **[D]** read in
docs, **[I]** inference.

## The state of this note

**Each case ran with agent calls on 2026-12-17. The model is `haiku` (`claude-haiku-5-5`).**

- **[R]** Each log in `out/` has the line
  `MODEL ACCESS a gateway from the settings file of the person`. The sign-in of this machine was
  not used: it is at its spend limit. The driver reads the `env` block of `~/.claude/settings.json`
  and gives its `ANTHROPIC_*` and `CLAUDE_CODE_*` keys to each Claude Code process, in memory only.
  The person permitted this. The log names the keys and holds no value of them.
- **[S]** `claude-process.mjs:202`. The driver loads no other setting of the person
  (`settingSources: []`), so no rule, hook or plugin of the person changes a result.
- **[S]** `../endpoint/mcp-endpoint.ts:76-86`. The endpoint sends text only: a result has one text
  part with JSON, one image part for each image, and no `structuredContent`. With structured
  content, `@cursor/sdk` replaces a Tool failure with its own schema error, and Codex gives the
  model no image.
- Host calls ran before the agent calls. A fact of a host call is in this note only where it is
  different from the agent call, or where no agent call can show it.

## How to run

```sh
npm install --ignore-scripts --omit=optional
clean() { env -i HOME="$HOME" PATH="$PATH" USER="$USER" TMPDIR="$TMPDIR" "$@"; }
clean ../../../../node_modules/.bin/node real-claude.mjs C5   # one case; the output is in out/C5.log
clean ../../../../node_modules/.bin/node run-all.mjs          # C1 to C11, about 9 minutes
```

The driver starts `../endpoint/daemon.ts` on the port 47731, one daemon for each case. With `ORIGIN`
set, it uses the daemon at that origin: the case `concurrent` needs this. If no model turn can run,
a case uses host calls and its log says `PREFLIGHT BLOCKED`. `AGENT=off` gives host calls only.

## The table

| Case         | Subject                              | Result with agent calls                                                                                                                                           | Still missing                         |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| 1            | One entry `cogwork`                  | PASSED, 11 of 11. The agent calls a Tool through the one entry. Protocol `2025-11-25`.                                                                            | The three Harnesses at the same time. |
| 2            | A token for each process             | PASSED, 6 of 6. Each agent gets its own thread. After a revoke the agent receives an error, and the Tool does not run.                                            | A revoke while a call runs.           |
| 3            | The Tool list of a thread            | PASSED, 12 of 12. Each agent names the Tools of its grant. Tool search adds one step; `alwaysLoad` is not necessary.                                              | Nothing.                              |
| 4            | The address stays                    | PASSED, 7 of 7. Two real turns. A new process that resumes the session knows turn 1, with a new token and the same address.                                       | Nothing.                              |
| 5            | Wrong input                          | PASSED, 10 of 10. The agent receives the issues and corrects the call in the same turn. A number input arrives as a number after the change of the endpoint.      | Nothing.                              |
| 6            | A Tool failure                       | PASSED, 5 of 5. The agent reads the reason and the retry time from the JSON text.                                                                                 | Nothing.                              |
| 7            | The approval request                 | PASSED, 19 of 19. With the rule `mcp__cogwork`: no request in the four Permission modes. In plan mode a Tool that does not only read gives a request.             | A second run of Auto with no rule.    |
| 8            | The call id                          | PASSED, 7 of 7. `_meta["claudecode/toolUseId"]` is the id of the `tool_use` part. A repeated call gets the first result.                                          | Nothing.                              |
| 9            | Time                                 | PASSED, 5 of 5. With no `timeout` key the agent call stops after 60 seconds. With `timeout: 600000`, 330 seconds ran in the turn, with no move to the background. | A call of more than 600 seconds.      |
| 10           | The daemon stops                     | PASSED, 9 of 9. The agent receives an error at once and tells the person. `setMcpServers` with a new token connects the live process again.                       | Try 5 of the reconnect.               |
| 11           | The exports of `effect/ai`           | Read in source: three modules, eleven lines of `../endpoint/mcp-endpoint.ts`.                                                                                     | Nothing.                              |
| Image        | An image result (PH-24)              | PASSED, 3 of 3 (`C11.log`). The agent names the two colours.                                                                                                      | A large image.                        |
| `concurrent` | One daemon for more than one Harness | PASSED, 4 of 4, against a daemon that the driver did not start. One turn of the agent with three Tool calls. Claude Code only.                                    | The three Harnesses at the same time. |

## The facts for each case

| File                                               | Cases                                                                                           |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| [`FINDINGS-reach.md`](FINDINGS-reach.md)           | 1 to 4: the entry, the token, the Tool list and tool search, the address                        |
| [`FINDINGS-call.md`](FINDINGS-call.md)             | 5, 6, 8, 9 and the image result: wrong input, a number input, a Tool failure, the call id, time |
| [`FINDINGS-permission.md`](FINDINGS-permission.md) | 7: the approval request in each mode, and plan mode                                             |
| [`FINDINGS-edges.md`](FINDINGS-edges.md)           | 10 and 11: the daemon stops, the exports of `effect/ai`                                         |

## Where an agent call is different from a host call

The first runs of this driver were host calls only. These facts changed with agent calls.

| Subject                                                  | Host call                                                                           | Agent call                                                                                                      |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| A number input, with `Schema.Number` (before the change) | The number arrives, and the Tool runs.                                              | The number arrives as a string, and the Tool host refuses it. With `Schema.Finite` the two are the same.        |
| Plan mode, a Tool that does not only read                | Claude Code refuses the call. No approval request.                                  | An approval request comes. With "allow" the Tool runs.                                                          |
| The call id                                              | Only with `check_permissions`; the id is `toolu_mcp_call_…`.                        | In each call; it is the id of the `tool_use` part.                                                              |
| A call after a 401                                       | Claude Code sends no request: `MCP server not connected: cogwork`.                  | Claude Code sends the request again and gets 401 again.                                                         |
| The text for a 401                                       | Starts with `MCP server cogwork requires authentication — send mcp_authenticate …`. | `MCP server "cogwork" rejected the Authorization header in its config (update it, then run /mcp to reconnect)`. |
| A call while Claude Code connects again                  | Waits (12.8 seconds), then an error.                                                | An error at once: `MCP server "cogwork" is not connected`.                                                      |
| The answer "deny"                                        | The error starts with `The tool did not run: `.                                     | The tool result is the message of the callback only.                                                            |
| A result that fails                                      | `content` is a list of parts, with `isError`.                                       | `content` is one string, with `is_error`.                                                                       |
| Before a call                                            | Nothing.                                                                            | A `ToolSearch` call, if the entry has no `alwaysLoad`.                                                          |

The limit of 60 seconds with no `timeout` key, the protocol version, the requests on the wire and
the image parts are the same for the two.

## What the adapter must write

- **[R]** `C1.log`. The entry: `type: "http"`, `url: "<origin>/mcp"`, and
  `headers: { Authorization: "Bearer <token>" }`.
- **[R]** `C9.log`. The entry also needs `timeout`, in milliseconds. With no `timeout`, Claude Code
  stops each call that does not start its response in 60 seconds, and this endpoint starts its
  response when the Tool ends. A Tool that waits for a person has no timer, so the value must be
  very large. t3code uses 65 minutes ([S], see case 9).
- **[R]** `C7.log`. `allowedTools: ["mcp__cogwork"]`. Then no approval request comes in the four
  Permission modes. In plan mode the adapter must answer a request for each Tool that does not only
  read.
- **[R]** `C3.log`. `alwaysLoad: true` is optional. It removes the `ToolSearch` step of the agent
  and puts each Tool definition in the prompt.

## The change of the endpoint: made

**Rule for the build: a number input of a Cogwork Tool must be a finite number in the schema
(`Schema.Finite`). The JSON Schema of `Schema.Number` has a string form, and the Claude agent then
sends a string.**

- **Before** — **[R]** `C5-number-as-string.log`. With `Schema.Number`, the JSON Schema of the input
  was an `anyOf` with a string member. Each agent call sent the number as a string (10 of 10), and
  the Tool host refused it. The case `concurrent` failed, 1 of 4.
- **After** — **[S]** `../endpoint/probe-tools.ts:154`, **[R]** `C5.log`, `C7.log`, `C9.log`,
  `C10.log`, `concurrent.log`. With `Schema.Finite`, the schema is
  `{"type":"number","minimum":0,"maximum":900}`. Each agent call sent a JSON number (18 of 18), and
  the Tool ran. The case `concurrent` passes, 4 of 4.
- **[R]** `C9.log`. No change is necessary for time if the adapter writes `timeout`.

## Patches

**No case needs a patch to a package: cases 1 to 11 and the image result, with agent calls.**

- The driver changes no file in `node_modules` and no patch file.
- The entry with `timeout` and `alwaysLoad`, `allowedTools`, `permissionMode`, `canUseTool`,
  `resume`, `setMcpServers`, `mcpServerStatus` and `reconnectMcpServer` are in the types of the
  Claude Agent SDK.
- **[S]** `claude-process.mjs:357-362`. A host call uses `request({ subtype: "mcp_call" })`, a
  method of the `Query` object that the types of the SDK do not declare. Only the probe needs it.
  The adapter needs no host call.
- The number input needed a change of the endpoint, not a patch. The change is made.

## For the owner of the Harness process: the life of the token

Decision PO-50: the owner makes the token when the Harness process starts, and revokes it when the
process ends. The runs agree with it. They add these facts.

**When the token must exist**

- **[R]** `out/C2.log`. Make the token before the process starts. Claude Code connects to `cogwork`
  when the process starts, and it does not wait for the first turn. The debug line is
  `[MCP] early start-up round for 1 configured server(s), before the first turn needs them`.
- **[R]** `out/C1.log`. The first request gets to the daemon 0.1 seconds after the start of the
  process. Each request of the process has the token: 7 of 7. **[S]**
  `../endpoint/mcp-endpoint.ts:40-50`: the endpoint checks the token of each request, so the token
  must be valid for the full life of the process.
- **[R]** `out/C1.log`. The token is in the entry only. It is not on the command line of the
  process. The debug lines of Claude Code print the header as `"Authorization":"[REDACTED]"`
  (`out/C2.log`).
- **[I]** A token that is not valid at the start gives the status `failed`, and Claude Code does not
  try again. `out/C2.log` shows this for a reconnect with a revoked token.

**When the owner can revoke the token**

- **[R]** `out/C4.log`. Revoke the token when the process ends. Then the old token gets 401.
  **[R]** `out/C1.log`: Claude Code sends no request when it ends, so the sequence of the two steps
  is not important.
- **[R]** `out/C2.log`. A revoke while the process lives stops its Cogwork Tools: the next agent
  call gets 401, the Tool does not run, and the agent receives an error result. The status of the
  server is then `needs-auth`. Each later agent call sends one request and gets 401 again. The
  process lives, and the agent tells the person.
- **[R]** `out/C10.log`. A live process can get a new token: call `setMcpServers` with the same
  entry and the new header. The server is `connected` again, and the next call runs.
- **[R]** `out/C4.log`. A new process that resumes the Claude session needs a new token. The
  address is the same. The Claude session holds no part of the entry.
- **[R]** `out/C10.log`. When the daemon starts again, each old token gets 401, because the tokens
  are in memory. Each Claude Code process must get a new entry, or it must end.

**Not known**

- A revoke while a call runs. **[S]** `../endpoint/mcp-endpoint.ts:40-50`: the endpoint checks the
  token when a request starts, so a call that runs can end with its result. This did not run.
- If Claude Code writes the header of the entry to a file of its session. The driver did not check
  it.

## Notes on the logs

- Each log is the output of the last run of its case. Two logs are earlier runs of the case C5, kept
  as evidence: `C5-ambiguous.log` (another prompt) and `C5-number-as-string.log` (before the change
  of the endpoint). See case 5.
- No log has a token of the endpoint: the driver puts `<token>` in its place. It puts `<gateway>`
  in the place of each value that names or opens the gateway, and `<home>` in the place of the home
  folder of the person.
- A search of each file of this folder for the token, the address, the host and the headers of the
  gateway found 0 lines in the files of the driver, the notes and the logs.
