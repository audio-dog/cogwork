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

**No agent call ran. Each [R] in this note is a host call or a control request.**

- **[R]** Each log in `out/` has this line:
  `PREFLIGHT BLOCKED: the account cannot run a model turn. … You've hit your individual spend limit`.
  The sign-in of this machine refused each model turn, on 2026-12-17 also.
- **[R]** (by hand, in no log) `claude -p` answers when it loads the settings file of the person. It
  refuses with the text above when it loads no settings file (`--setting-sources ""`). The driver
  loads no settings file (`settingSources: []` in `claude-process.mjs:194`), so that a rule or a
  hook of the person cannot change a result. The driver cannot run a turn until the limit of the
  sign-in goes, or until the person permits a second way to the model for the driver.
- **[S]** `../endpoint/mcp-endpoint.ts:76-86`. The endpoint sends text only since 2026-12-17: a
  result has one text part with JSON, one image part for each image, and no `structuredContent`.
  With structured content, `@cursor/sdk` replaces a Tool failure with its own schema error, and
  Codex gives the model no image. Each log in `out/` is from a run against this endpoint.
- A host call proves what the MCP client of Claude Code sends and receives. It does not prove what
  the agent receives, says or does. Each case below has a list of what is missing.
- The driver has the code for the agent part of each case. That code did not run one time. See
  "To run the agent parts".

## How to run

```sh
npm install --ignore-scripts --omit=optional
../../../../node_modules/.bin/node real-claude.mjs C5     # one case; the output is in out/C5.log
../../../../node_modules/.bin/node run-all.mjs            # C1 to C11, one after the other
```

The driver starts `../endpoint/daemon.ts` on the port 47731. With `ORIGIN` set, it uses the daemon
at that origin. The case `concurrent` is for the run of the three Harnesses against one daemon.

## The table

Each case has two parts. The host part ran, and the column gives its last result line. The agent
part did not run for any case: the sign-in is at its spend limit.

| Case         | Subject                              | Ran: host calls                                                                                                                                                                | Did not run: the agent part                                                                  |
| ------------ | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| 1            | One entry `cogwork`                  | PASSED, 10 of 10. Claude Code connects, lists the Tools, calls one. Protocol `2025-11-25`.                                                                                     | The agent calls a Tool in a turn.                                                            |
| 2            | A token for each process             | PASSED, 6 of 6. Each process gets its own thread. A revoked token gives 401, and the Tool does not run.                                                                        | What the agent sees and says after a revoke.                                                 |
| 3            | The Tool list of a thread            | PASSED, 6 of 6. `result` is in the list of one thread only. No list has `ask-person`.                                                                                          | The agent names its Tools. If tool search hides them.                                        |
| 4            | The address stays                    | PASSED, 6 of 6. Two calls in one process. A new process that resumes the session has a new token and the same address.                                                         | Two real turns. The resumed agent knows turn 1.                                              |
| 5            | Wrong input                          | PASSED, 5 of 5. A result with `isError: true` and one text part: the reason `wrong-input` and the issues.                                                                      | What the agent receives. The corrected call in the same turn.                                |
| 6            | A Tool failure                       | PASSED, 2 of 2. `isError: true` and one text part: the reason and `retryAfterSeconds: 120`.                                                                                    | What the agent receives and says.                                                            |
| 7            | The approval request                 | PASSED, 16 of 16 (with `check_permissions`). With the rule `mcp__cogwork`: no request in the four Permission modes. Plan mode refuses a Tool that does not only read.          | An agent call in each mode. Plan mode for an agent call.                                     |
| 8            | The call id                          | PASSED, 7 of 7. With `check_permissions`, the call has `_meta["claudecode/toolUseId"]`. A second call with the same `_meta` gets the first result, and the Tool runs one time. | The `_meta` of an agent call. Its id is the id of the `tool_use` part.                       |
| 9            | Time                                 | PASSED, 8 of 8. 10 seconds ran. With no `timeout` key, Claude Code stops the call after 60 seconds. With `timeout: 600000`, 330 seconds ran.                                   | The limit for an agent call. The move to the background after two minutes. The next call id. |
| 10           | The daemon stops                     | PASSED, 9 of 9. The call fails in less than 1 second. The old token gives 401 at the new daemon. `setMcpServers` with a new token connects the live process again.             | What the agent sees and does.                                                                |
| 11           | The exports of `effect/ai`           | Read in source, not a run: three modules, eleven lines of `../endpoint/mcp-endpoint.ts`.                                                                                       | Nothing.                                                                                     |
| Image        | An image result (PH-24)              | PASSED, 2 of 2 (`out/C11.log`). Claude Code makes an image part for the model and writes the image to a file.                                                                  | The agent names the two colours.                                                             |
| `concurrent` | One daemon for more than one Harness | PASSED, 4 of 4, against a daemon that the driver did not start. Claude Code only.                                                                                              | One turn of the agent. The three Harnesses at the same time.                                 |

## The facts for each case

| File                                     | Cases                                                                                             |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------- |
| [`FINDINGS-reach.md`](FINDINGS-reach.md) | 1 to 4: the entry, the token, the Tool list, the address                                          |
| [`FINDINGS-call.md`](FINDINGS-call.md)   | 5 to 9 and the image result: wrong input, a Tool failure, the approval request, the call id, time |
| [`FINDINGS-edges.md`](FINDINGS-edges.md) | 10 and 11: the daemon stops, the exports of `effect/ai`                                           |

## What the adapter must write

- **[R]** `out/C1.log`. The entry: `type: "http"`, `url: "<origin>/mcp"`, and
  `headers: { Authorization: "Bearer <token>" }`.
- **[R]** `out/C9.log`. The entry also needs `timeout`, in milliseconds. With no `timeout`, Claude
  Code stops each call that does not start its response in 60 seconds, and this endpoint starts its
  response when the Tool ends. A Tool that waits for a person has no timer, so the value must be
  very large. t3code uses 65 minutes ([S], see case 9).
- **[R]** `out/C7.log`. `allowedTools: ["mcp__cogwork"]`. Then no approval request comes in the four
  Permission modes.
- **[D]** The key `alwaysLoad: true` puts each Cogwork Tool in the prompt. The run of the agent part
  of case 3 must show if it is necessary.

## To run the agent parts

**The driver code for the agent part never ran.** Expect errors in it, and read each log: do not
trust a `RESULT` line alone.

Do this when the sign-in has usage again. The driver gives no settings of the person to Claude
Code, so the check must pass with `--setting-sources ""`.

```sh
cd docs/research/cogwork-tool-endpoint-probes/claude
npm install --ignore-scripts --omit=optional
clean() { env -i HOME="$HOME" PATH="$PATH" USER="$USER" TMPDIR="$TMPDIR" "$@"; }
node=../../../../node_modules/.bin/node

# 0. The check. It must print PONG. If it prints the spend limit, stop.
clean claude -p "Reply with exactly: PONG" --model haiku --setting-sources ""

# 1. One short case. The log must say "PREFLIGHT the account can run a model turn".
clean $node real-claude.mjs C1

# 2. The short cases, one process or two for each: about 1 to 2 minutes each.
clean $node run-all.mjs C3 C4 C5 C6 C8 C11 C2

# 3. The approval request: 14 processes at the same time, about 2 to 4 minutes.
clean $node run-all.mjs C7

# 4. The daemon stops: about 3 to 5 minutes. The driver stops and starts its own daemon.
clean $node run-all.mjs C10

# 5. Time, the last case: about 7 to 9 minutes. Wait for the exit in one long call.
clean $node run-all.mjs C9
```

- The times are estimates. The full set is about 20 to 30 minutes with the model `haiku`.
- Each case starts its own daemon on the port 47731, so run one case at a time.
- For the three Harnesses at the same time: start one daemon, then
  `clean env ORIGIN=<origin> $node real-claude.mjs concurrent`.
- What to expect, from the host calls and the docs:
  - Case 9. `cases-time.mjs:32` expects a stop near 300 seconds. The host calls stop at 60 seconds.
    If the agent call stops at 60 seconds also, change the check to say that.
  - Case 9. A call of more than two minutes can move to the background ([D], see case 9). Then the
    turn ends before the result comes, and the checks of the driver do not fit.
  - Case 7. In plan mode, the agent call of `thread-mark` can give an approval request. The driver
    answers "deny" for the row `plan-rule`.
  - Case 3. With tool search, the agent can have the names of the Tools only. Then it calls
    `ToolSearch` first.
  - Case 5. Claude Code or the model can refuse to send a value that is not in the enum.
  - The image result. If `haiku` does not name the colours, run `MODEL=sonnet` for `C11` only.
- After the runs: change each "did not run" in the table, and add the tool result that the agent
  got to each case.

## Patches

**No case needs a patch to a package for the part that ran: cases 1 to 11 and the image result.**

- The driver changes no file in `node_modules` and no patch file.
- The entry, `allowedTools`, `permissionMode`, `resume`, `setMcpServers`, `mcpServerStatus` and
  `reconnectMcpServer` are in the types of the Claude Agent SDK.
- **[S]** `claude-process.mjs:346-351`. A host call uses `request({ subtype: "mcp_call" })`, a
  method of the `Query` object that the types of the SDK do not declare. Only the probe needs it.
  The adapter needs no host call.
- The agent parts did not run, so this note cannot say that they need no patch.

## For the owner of the Harness process: the life of the token

Decision PO-50: the owner makes the token when the Harness process starts, and revokes it when the
process ends. The runs agree with it. They add these facts.

**When the token must exist**

- **[R]** `out/C2.log`. Make the token before the process starts. Claude Code connects to `cogwork`
  when the process starts, and it does not wait for the first turn. The debug line is
  `[MCP] early start-up round for 1 configured server(s), before the first turn needs them`.
- **[R]** `out/C1.log`. The first request gets to the daemon 0.2 seconds after the start of the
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
- **[R]** `out/C2.log`. A revoke while the process lives stops its Cogwork Tools: the next call gets
  401, and the Tool does not run. Claude Code then sets the server to `needs-auth` and sends no
  more calls. The process lives.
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

- Each log is the output of the last run of its case (2026-12-17, against the text-only endpoint).
- No log has a token: the driver puts `<token>` in its place. It puts `<home>` in the place of the
  home folder of the person.
- A search of the logs found no email address, no account id and no connector URL. The only URLs
  are the loopback address of the daemon and `https://claude.com/claude-code`.
