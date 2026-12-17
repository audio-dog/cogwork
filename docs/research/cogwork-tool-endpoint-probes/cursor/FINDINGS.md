# Cursor: findings for the Cogwork Tool endpoint

PROTOTYPE notes for
[Prototype the Cogwork Tool endpoint on each Harness](https://github.com/audio-dog/cogwork/issues/1730).
The runs are from 2026-12-17: `@cursor/sdk` 1.6.0, the model `default`, Node.js 26.13.0, and the
endpoint of `../endpoint/`. No run used a session of `@tanstack/ai-harness`.

## Terms

- A **Harness** is an external coding-agent program that Cogwork drives. Here it is Cursor.
- A **Cogwork Tool** is a function in the daemon that an agent calls. The **Tool host** is the one
  module that runs each call.
- The **child** is the small program that the adapter starts (`cursor-sdk-child.mjs`). It loads
  `@cursor/sdk`, and the agent loop runs in it.
- The **adapter** is `harness-process.mjs`. It has the place of the Cursor adapter of the daemon.
- **Route M**: the adapter writes one `mcpServers` entry with the name `cogwork`. The SDK calls the
  endpoint.
- **Route T**: the adapter gives the child one custom tool (`customTools` of the SDK) for each
  Cogwork Tool. The child gets no `mcpServers` entry.
- **The sandbox of the SDK** is the SDK option `sandboxOptions: { enabled: true }`. It is not the
  Cogwork sandbox. **Auto-review** is the SDK option `autoReview: true`.
- An **SDK update** is one `onDelta` update of a run, for example `tool-call-completed`.
- A **turn** is one `agent.send` on the SDK agent of a thread.

Labels: **[R]** ran (the log is in `out/`), **[S]** read in source, **[D]** read in docs, **[I]**
inference. An [S] label for the SDK bundle gives the file below `node_modules/@cursor/sdk/dist/esm/`,
its line, and the character offset in that line, because each bundle line is very long.

## The usage limit of the account

The Cursor account reached its monthly usage limit while the first session ran its last cases. On
this session, one small turn got the same error, and no more model turn ran. [R] `preflight.log`:

```text
TURN 1: END {"status":"error","error":{"name":"Error","message":"You've reached your monthly usage limit This limit is managed by your organization's group policy. ...","code":"RATE_LIMITED"}
```

Each claim below is from a log of the first session. "Did not run: usage limit of the account"
marks each case or turn that this limit stopped.

## The endpoint changed after the runs

Each log in `out/` ran against the endpoint **before** this change. Then a `tools/call` result
had the JSON of the value or of the Tool failure two times: as a text part and as
`structuredContent`. The Tool list had an `outputSchema` for each Tool.

**Now** a result is one text part with that JSON, and one image part for each image. It has no
`structuredContent`, and the Tool list has no `outputSchema`. [S] `../endpoint/mcp-endpoint.ts:63-86`
[R] `../client/out/scripted-checks.log`. The driver follows the change. No Harness run used the
changed endpoint: did not run: usage limit of the account.

What this does to the claims:

- A claim about the token, the entry, the protocol, the Tool names, the approval, the call id or
  the time does not use the shape of a result. Its evidence holds.
- A claim that the agent got a value or an image used the text part and the image part. Each SDK
  update shows these two parts only, and they did not change. The claim is "ran before the
  change", and it holds by inference. [I]
- A claim about `structuredContent` or `outputSchema` is "ran before the change" and is history:
  the failure of cases 5 and 6 on route M, and the three claims of route T that
  [`FINDINGS-call.md`](FINDINGS-call.md) marks.

## The table

| Case                          | Route | Result                                                                                                                                                                        | What is missing                                                                                                                            |
| ----------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 1 The entry                   | M     | Passed with the sandbox of the SDK off and Auto-review off. Refused with the sandbox on and Auto-review off.                                                                  | `concurrent` (one daemon for the three Harnesses): did not run: usage limit of the account.                                                |
| 1 The entry                   | T     | Passed with the sandbox on.                                                                                                                                                   | Nothing.                                                                                                                                   |
| 2 The token                   | M     | Passed. After a revoke the Tool does not run.                                                                                                                                 | Nothing. The SDK always sends the header, so the scripted checks have the call with no token.                                              |
| 2 The token                   | T     | Passed. The child has no token.                                                                                                                                               | The log is from an earlier version of the driver. It proves the claim.                                                                     |
| 3 The Tool list               | M, T  | Passed on each route.                                                                                                                                                         | Nothing.                                                                                                                                   |
| 4 The address                 | M     | Passed: two turns in one child, then `Agent.resume` in a new child with a new token.                                                                                          | `Agent.resume` on route T: not in the driver.                                                                                              |
| 5 Wrong input                 | M     | Before the change of the endpoint: **failed**, the agent got an error of the SDK, not the Tool failure. With text only, as the endpoint sends now: passed, through the proxy. | `c5-m` against the changed endpoint: did not run: usage limit of the account.                                                              |
| 5 Wrong input                 | T     | Passed, before the change of the endpoint.                                                                                                                                    | `c5-t` against the changed endpoint: did not run: usage limit of the account.                                                              |
| 6 A Tool failure              | M     | Before the change: **failed**, for the same cause. With text only: passed, through the proxy.                                                                                 | `c6-m` against the changed endpoint: did not run: usage limit of the account.                                                              |
| 6 A Tool failure              | T     | Passed for three shapes of the result, before the change.                                                                                                                     | `c6-t` against the changed endpoint: did not run: usage limit of the account.                                                              |
| 7 Below Full access           | M, T  | Passed: route T runs in each mode. Route M runs when Auto-review approves the call, or when `onToolApproval` approves it.                                                     | A Tool that Auto-review refuses: not in the driver. The RESULT line of two logs says FAILED: the check was wrong, and the wire lines hold. |
| 8 The call id                 | M     | The SDK sends no call id. Two calls ran two times.                                                                                                                            | Nothing. This is a limit of the SDK.                                                                                                       |
| 8 The call id                 | T     | Passed: the id of the callback is the id of the SDK update, and the Tool host dropped a repeated call.                                                                        | The scripted calls of the log read `structuredContent`. `c8-t` against the changed endpoint: did not run: usage limit of the account.      |
| 9 Time                        | M     | 10 s passed. The SDK ends a call after 120 s with no progress notice. With a notice each 30 s, 330 s passed.                                                                  | The endpoint sends no progress notice. 900 s with notices: did not run to its end: usage limit of the account. A retry after the limit.    |
| 9 Time                        | T     | 10 s passed. `ask-person` waited 330 s and the answer reached the agent.                                                                                                      | Nothing.                                                                                                                                   |
| 10 The daemon stops, a call   | M     | The first turn passed: the SDK ends the call at once, and the turn ends.                                                                                                      | Turns 2 and 3 (the daemon runs again): did not run: usage limit of the account.                                                            |
| 10 The daemon stops, between  | M     | No log.                                                                                                                                                                       | `c10b-m`: did not run: usage limit of the account.                                                                                         |
| 10 The daemon stops           | T     | No log.                                                                                                                                                                       | Not in the driver. On route T the adapter makes the call, so the adapter decides what the agent gets.                                      |
| 11 The exports of `effect/ai` | —     | Not a Cursor case.                                                                                                                                                            | The note of the endpoint has the list.                                                                                                     |
| An image as a result (PH-24)  | M, T  | Passed on each route, before the change: the agent named the two colours. The driver names this case `c11`.                                                                   | `c11-m`, `c11-t` against the changed endpoint: did not run: usage limit of the account.                                                    |

## The parts

- [`FINDINGS-reach.md`](FINDINGS-reach.md): cases 1 to 4, and case 7 (the route below Full access).
- [`FINDINGS-call.md`](FINDINGS-call.md): cases 5, 6 and 8.
- [`FINDINGS-time-and-edges.md`](FINDINGS-time-and-edges.md): cases 9 and 10, the image, and
  `thread-read` on route T.
- [`FINDINGS-owner-and-next.md`](FINDINGS-owner-and-next.md): the patches, the changes that the
  endpoint needs, the facts for the owner of the Harness process, and the runs that remain.

## The answer in short

- Route M works with no patch in Full access. The entry is
  `{ cogwork: { url: "<origin>/mcp", headers: { Authorization: "Bearer <token>" } } }`. The SDK
  negotiates protocol `2025-11-25`.
- Route M has two limits that route T does not have: no call id, and a time limit of 120 seconds
  with no progress notice. A third limit, an SDK check that hid a Tool failure with structured
  content, is gone with the change of the endpoint. That fix ran through a proxy only.
- Below Full access, route T runs in each mode, and it gives `ask-person` and `thread-read`. The
  callback sends the call to the adapter. The connection of the child names the thread. The child
  gets no token.
- `onToolApproval` of SDK 1.6.0 is a setting that permits the MCP server `cogwork` in a run with
  the sandbox of the SDK on. Thus one entry can serve each mode, but with the two limits of
  route M.
- The evidence agrees with route T for each mode of Cursor. See "Route T for each mode" in
  [`FINDINGS-owner-and-next.md`](FINDINGS-owner-and-next.md).
