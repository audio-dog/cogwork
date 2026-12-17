# Cursor: findings for the Cogwork Tool endpoint

PROTOTYPE notes for
[Prototype the Cogwork Tool endpoint on each Harness](https://github.com/audio-dog/cogwork/issues/1730).
The runs are from 2026-12-17: `@cursor/sdk` 1.6.0, the model `default`, Node.js 26.13.0, and the
final endpoint of `../endpoint/`. No run used a session of `@tanstack/ai-harness`.

## Terms

- A **Harness** is an external coding-agent program that Cogwork drives. Here it is Cursor.
- A **Cogwork Tool** is a function in the daemon that an agent calls. The **Tool host** is the one
  module that runs each call.
- The **child** is the small program that the adapter starts (`cursor-sdk-child.mjs`). It loads
  `@cursor/sdk`, and the agent loop runs in it. Decision TE-02 calls it the Cursor program.
- The **adapter** is `harness-process.mjs`. It has the place of the Cursor adapter of the daemon.
- **Route T**: the adapter gives the child one custom tool (`customTools` of the SDK) for each
  Cogwork Tool. The child gets no `mcpServers` entry. **This is the route of decision TE-02**, for
  each Permission mode.
- **Route M**: the adapter writes one `mcpServers` entry with the name `cogwork`. The SDK calls the
  endpoint.
- **The sandbox of the SDK** is the SDK option `sandboxOptions: { enabled: true }`. It is not the
  Cogwork sandbox. **Auto-review** is the SDK option `autoReview: true`.
- An **SDK update** is one `onDelta` update of a run, for example `tool-call-completed`.
- A **turn** is one `agent.send` on the SDK agent of a thread.

Labels: **[R]** ran (the log is in `out/`), **[S]** read in source, **[D]** read in docs, **[I]**
inference. An [S] label for the SDK bundle gives the file below `node_modules/@cursor/sdk/dist/esm/`,
its line, and the character offset in that line, because each bundle line is very long.

## The logs

Each log in `out/` is the last run of its case against the final endpoint: a result is one text
part and one image part for each image, with no `structuredContent`; the Tool list has no
`outputSchema`; a number input is a plain JSON Schema number. These logs are different:

- `c5-m-structured-content.log`, `c6-m-structured-content.log`: route M before the endpoint
  dropped `structuredContent` and `outputSchema` (TE-01).
- `c5-m-text-only.log`, `c6-m-text-only.log`: before TE-01, through a proxy that removed
  `structuredContent` from a failed result.
- `c9b-m-110.log`: before TE-01, not run again.
- `concurrent.log`: the Cursor part of the run of the three Harnesses on one daemon
  (`../all/out/together.log`).

The usage limit of the account, which stopped an earlier session, did not come back in this
session. Each case ran one time.

## The table

| Case                          | Route | Result                                                                                                                       | What is missing                                                          |
| ----------------------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 1 The entry                   | T     | Passed, with the sandbox of the SDK on and with it off. Passed on a daemon that the driver did not start (`concurrent-t`).   | Nothing.                                                                 |
| 1 The entry                   | M     | Passed with the sandbox off. Refused with the sandbox on and Auto-review off. Passed with the three Harnesses on one daemon. | Nothing.                                                                 |
| 2 The token                   | T     | Passed. The child has no token. After a revoke the Tool does not run.                                                        | Nothing.                                                                 |
| 2 The token                   | M     | Passed. After a revoke the Tool does not run.                                                                                | Nothing. The scripted checks have the call with no token.                |
| 3 The Tool list               | T, M  | Passed on each route.                                                                                                        | Nothing.                                                                 |
| 4 The address                 | T     | Passed: two turns in one child, then `Agent.resume` in a new child with a new token in the adapter.                          | Nothing.                                                                 |
| 4 The address                 | M     | Passed: the same, with a new token in the entry.                                                                             | Nothing.                                                                 |
| 5 Wrong input                 | T     | Passed.                                                                                                                      | Nothing.                                                                 |
| 5 Wrong input                 | M     | **Passed with the final endpoint.** Before TE-01 the agent got an error of the SDK, not the Tool failure.                    | Nothing.                                                                 |
| 6 A Tool failure              | T     | Passed for three shapes of the result.                                                                                       | Nothing.                                                                 |
| 6 A Tool failure              | M     | **Passed with the final endpoint.** Before TE-01 the agent got no reason and no retry time.                                  | Nothing.                                                                 |
| 7 The Permission modes        | T     | Passed in each mode, with `outside-write` and with no approval request.                                                      | Nothing.                                                                 |
| 7 The Permission modes        | M     | Runs when Auto-review approves the call, or when `onToolApproval` approves it. Refused with the sandbox on and neither.      | A Tool that Auto-review refuses: no run found one.                       |
| 8 The call id                 | T     | Passed: the id of the callback is the id of the SDK update, and the Tool host dropped a repeated call.                       | Nothing.                                                                 |
| 8 The call id                 | M     | The SDK sends no call id. Two calls ran two times.                                                                           | Nothing. This is a limit of the SDK.                                     |
| 9 Time                        | T     | 10 s passed. `ask-person` waited 330 s and the answer reached the agent. A number input arrives as a JSON number.            | A wait longer than 330 s.                                                |
| 9 Time                        | M     | 10 s passed. The SDK ends a call after 120 s with no progress notice. With a notice each 30 s from a proxy, 330 s passed.    | The endpoint sends no progress notice. A retry after the limit.          |
| 10 The daemon stops           | T     | Passed, during a call and between two turns: the agent gets the text of the adapter, and the same child works again.         | Nothing in the probe. In the daemon the adapter stops too: see `c10c-t`. |
| 10 The daemon stops           | M     | Passed, during a call and between two turns. The way back is a new token in a new child, or in the entry of one run.         | Nothing.                                                                 |
| 11 The exports of `effect/ai` | —     | Not a Cursor case.                                                                                                           | The note of the endpoint has the list.                                   |
| An image as a result (PH-24)  | T, M  | Passed on each route: the agent named the two colours. The driver names this case `c11`.                                     | A model that cannot read an image.                                       |

## The runs that decision TE-02 depends on

TE-02: on Cursor, each Cogwork Tool is a custom tool in the Cursor program, in each Permission
mode. **Each run that it depends on passed.**

| Run                                                           | Result                                                                                                                        | Log                      |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| (a) Custom tools in Full access: sandbox off, Auto-review off | Passed. A read-only Tool, a Tool that sets a state and `outside-write` ran. The SDK asked for no approval.                    | `c7-t-full-access.log`   |
| (b) `Agent.resume` in a new child with custom tools           | Passed. The new child got the custom tools again, the adapter got a new token, and the agent knew its first turn.             | `c4-t.log`               |
| (c) The daemon stops during a call                            | Passed. The callback throws the text of the adapter, the agent writes it, and the same child works after the daemon is back.  | `c10a-t.log`             |
| (c) The daemon stops between two turns                        | Passed. The same result and the same way back.                                                                                | `c10b-t.log`             |
| (c) The adapter stops with the daemon, during a call          | Passed. The child ends, a new child resumes the agent, and the agent knows that its call was interrupted. No call came again. | `c10c-t.log`             |
| (d) A number input arrives as a JSON number                   | Passed on each route: `"input":{"seconds":10}`.                                                                               | `c9a-t.log`, `c9a-m.log` |

## The parts

- [`FINDINGS-reach.md`](FINDINGS-reach.md): cases 1 to 4, and case 7 (the Permission modes).
- [`FINDINGS-call.md`](FINDINGS-call.md): cases 5, 6 and 8.
- [`FINDINGS-time-and-edges.md`](FINDINGS-time-and-edges.md): cases 9 and 10, the image, and
  `thread-read` on route T.
- [`FINDINGS-owner-and-next.md`](FINDINGS-owner-and-next.md): the patches, the endpoint, the facts
  for the owner of the Harness process, the comparison of the two routes, and what is not verified.

## The answer in short

- **Route T works in each Permission mode with no patch.** It gives `ask-person`, `thread-read`
  and an image. The callback sends the call to the adapter. The connection of the child names the
  thread. The child gets no token and no address.
- On route T the Tool host gets the call id, a call can stay open 330 seconds, and after the
  daemon stopped the same child works again when the adapter has a new token.
- Cursor asks nobody before a custom tool runs, in any mode. If a Cogwork Tool needs a person,
  Cogwork must ask.
- Route M also works with no patch. The entry is
  `{ cogwork: { url: "<origin>/mcp", headers: { Authorization: "Bearer <token>" } } }`, and the SDK
  negotiates protocol `2025-11-25`. It has two limits that route T does not have: no call id, and
  a time limit of 120 seconds with no progress notice.
