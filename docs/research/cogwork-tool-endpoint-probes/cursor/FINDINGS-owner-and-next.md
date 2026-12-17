# Cursor: the patches, the endpoint, the owner of the Harness process, and the runs that remain

The terms and the labels are in [`FINDINGS.md`](FINDINGS.md).

## Patches

**No case needs a patch to a package.** Each run loaded the published `@cursor/sdk` 1.6.0 with no
hook, and no run used `@tanstack/ai-harness` or `@tanstack/ai-sandbox`.

| Case            | Patch | What the case uses in its place                                                               |
| --------------- | ----- | --------------------------------------------------------------------------------------------- |
| 1, 2, 3, 4      | None  | `mcpServers` of `Agent.create` and `Agent.resume`; `customTools` on route T.                  |
| 5, 6 on route M | None  | The change to the endpoint (below), which is made. A patch to the SDK check is not necessary. |
| 7               | None  | `customTools`, or `onToolApproval`. The two are public options of SDK 1.6.0.                  |
| 8 on route M    | None  | No fix exists outside the SDK. A patch that turns `sendsToolCallMeta` on was not tried.       |
| 9 on route M    | None  | Progress notices from the endpoint (below, not made), or route T.                             |
| 10, the image   | None  | —                                                                                             |

## Changes that the endpoint needs

This probe did not change `../endpoint/`. Its owner made change 1 after the runs. Each item is for
route M only.

1. **Made: a result has no `structuredContent`, and the Tool list has no `outputSchema`.** Before
   the change, the MCP client of the SDK checked `structuredContent` against the output schema of
   the Tool, also when `isError` was true, and it replaced the result with its own error. Then the
   agent got no reason, no retry time and no issue list. [R] `c5-m.log`, `c6-m.log`. With text
   only, the agent got the JSON of the failure. [R] `c5-m-text-only.log`, `c6-m-text-only.log`
   (through the proxy, before the change). With no `outputSchema`, the SDK has no check for the
   Tool. [S] `201.js:8`, offset 842020. A Harness run against the changed endpoint did not run:
   usage limit of the account.
2. **Not made: a Tool that can run longer than 120 seconds must send progress notices.** The SDK
   ends a call that gets no message for 120 seconds, and no setting of the adapter changes that. A
   `notifications/progress` for the `progressToken` of the request starts the time again.
   [R] `c9b-m-330-progress.log` (the proxy sent the notices, each 30 seconds). `effect/ai` has a
   progress notification that goes on the response of the request.
   [S] `node_modules/effect/src/ai/McpServer.ts:139-164` and `:1228`. How a Tool handler sends it
   was not written and not run. The total limit of the SDK is one hour. [S] With route T for each
   mode of Cursor, this change is not necessary for Cursor.
3. **Not a change, a fact:** a request with a token that the owner revoked gets 401 with
   `www-authenticate: Bearer error="invalid_token"`, and the SDK then tries OAuth discovery on the
   address (`/.well-known/…`, `/register`). The endpoint answers each with 404. The agent gets
   `HTTP 404: Invalid OAuth error response`, and it calls again many times. [R] `c2-m.log`. The fix
   is in the owner (below), not in the endpoint.
4. **Not a change, a fact:** the endpoint stops a Tool when the SDK cancels the request at the time
   limit. A Tool that must not stop in the middle needs its own guard. [S] [R] weak, see case 9.

Route M also has one limit that no change to the endpoint removes: the SDK sends no call id, so
the Tool host cannot drop a repeated call of a Cursor thread on route M. [R] `c8-m.log`

## For the owner of the Harness process

A Harness process is here one child. One child serves one SDK agent of one thread.

### Route M: when the token must exist, and when it can go

- **Make the token before the child gets its `open` request.** The entry with the token is an
  argument of `Agent.create` and of `Agent.resume`. [R] `c1-m.log`, `c4-m.log`
- The SDK sends the token on each request, and it keeps one MCP session for the life of the child.
  [R] `c1-m-wire.log`: `"hasAuthorization":true` on each request. [R] `c2-m.log`: one `initialize`
  for two turns. Thus the token must stay valid until the child ends.
- In the runs, the first request to the endpoint came 1.6 to 3.6 seconds after the first `send`,
  not after `open`. [R] `c1-m-wire.log`, `c2-m.log`, `c3-m.log`. It is probable that the SDK
  connects at the first run. [I]
- **Revoke the token after the child ended, not before.** Each case did this:
  `CHILD end {…"code":0…}`, then `PROCESS cursor-child-1: ended, and its token is revoked`.
  [R] each log
- A revoke while the child lives does not stop the agent. The agent called the Tool 8 times in 164
  seconds, and it searched files outside its working folder. [R] `c2-m.log`. If the owner must
  revoke a token of a live child, it must cancel the run first.
- **A new child gets a new token and the same address.** `Agent.resume` works with them. The store
  of the SDK keeps no address and no token, so the adapter gives the entry at each start.
  [R] `c4-m.log`
- The token is in the memory of the child only: not in its environment, not on its command line,
  and not in the store of the SDK. [R] `c1-m.log`, `c4-m.log`
- After the daemon stopped and started again, each old token is gone. The plan of the probe is: end
  the child, and start a new child with a new token. That turn did not run: usage limit of the
  account. A new entry for one run of the same child (`send({ mcpServers })`) also did not run.

### Route T: what names the thread

- **The connection of the child names the thread.** The callback of a custom tool sends a
  `tool/call` request on the stdio line of the child. The adapter object that owns that line knows
  its thread. [R] `c1-t.log`
- The child gets no token and no address of the endpoint. [R] `c1-t.log`: `"mcpServerNames":[]`
- In the probe, the adapter calls the endpoint over HTTP with the token of the thread, because the
  probe has no Tool host in its process. In the daemon the adapter can call the Tool host
  directly, and this path needs no token (PO, ADR 0061). [I]
- If the adapter keeps the HTTP path, the token must exist before the adapter reads the Tool list,
  which is before `open`, and it can go when the child ended. A revoke before that gives the agent
  the error text of the adapter. [R] `c2-t.log`
- **The Tool list must be known before `open`.** The custom tools are an argument of
  `Agent.create`. [R] `c1-t.log`: the `open` request has `tools`. A change for one run is possible
  with `customTools` of `send`. [S] `options.d.ts:612-615`. Not run.
- The request has `toolCallId` and `sessionId`. `toolCallId` is the call id for the Tool host: the
  adapter sends it as `_meta["cogwork/callId"]`. It has a newline character. `sessionId` is the id
  of the SDK agent, and a subagent gets a different one, so do not use it as the key of the thread.
  [R] `c8-t.log` [S] `options.d.ts:199-209`
- The child gets the environment of the adapter, and the agent can read it with a shell command.
  [R] `c2-t.log`. Give the child a small environment.

### The two ways to serve a thread below Full access

| Fact                              | Route T: custom tools                  | Route M with `onToolApproval` for `cogwork`                                  |
| --------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------- |
| Ran below Full access             | Yes, Auto-review off and on            | Yes, Auto-review off and on                                                  |
| The token is in the child         | No                                     | Yes                                                                          |
| The call id reaches the Tool host | Yes                                    | No                                                                           |
| A call of 330 seconds             | Passed                                 | Needs progress notices from the endpoint, which are not made                 |
| The agent gets a Tool failure     | Yes, before the change of the endpoint | Yes with text only, through the proxy. Not run against the changed endpoint. |
| The place that runs the Tool      | The Tool host, through the adapter     | The Tool host, through the endpoint                                          |
| The code in the child             | One callback for each Tool             | One handler that approves one server name                                    |

Each route T log ran before the change of the endpoint. Then the custom tool had an `outputSchema`,
and the callback returned `structuredContent` with the text. Now the custom tool has a name, a
description, an input schema and annotations, and the callback returns `{ content, isError }`: the
text part, and the image parts. [S] `harness-process.mjs` (`customToolOf`, `customToolResultOf`),
`cursor-sdk-child.mjs` (`customToolsOf`). This is a result shape of a custom tool.
[S] `options.d.ts:186-198`

### Route T for each mode

The owner of the endpoint plans route T for each mode of Cursor. **The evidence agrees.**

- Route T has the call id, and route M cannot have it. [R] `c8-t.log`, `c8-m.log`
- Route T held a call open for 330 seconds. Route M ends a call after 120 seconds with the endpoint
  as it is. [R] `c9c-t.log`, `c9b-m-150-wire.log`
- Route T puts no token in the child, and it gives `ask-person`, `thread-read` and an image.
  [R] `c1-t.log`, `c3-t.log`, `c11-t.log`
- A custom tool needs no approval in any mode. [S] `options.d.ts:391-400`

No evidence speaks against it. These facts stay open for that plan:

- **Route T with the sandbox of the SDK off (Full access) did not run.** Each route T run had the
  sandbox on. The source says that a custom tool runs in each mode. [S] [I]
- **Cursor does not ask a person for a custom tool, in any mode.** In Supervised, the approval of
  Cursor does not guard a Cogwork Tool on route T. If a destructive Tool needs a person, the
  adapter or the Tool host must ask, before the Tool runs. The adapter gets each call first.
  [S] `options.d.ts:391-400`, `:419-429`. Not run.
- Not run on route T: `Agent.resume`, a daemon that stops, and a wait longer than 330 seconds.
- `concurrent` runs route M by default. `CURSOR_ROUTE=T` selects route T for it. On route T the
  MCP client of the endpoint is the adapter, not the SDK, and in the daemon the adapter can call
  the Tool host with no MCP request. Then Cursor is not a client of the one endpoint. [I]

## Runs that remain

Each needs a model turn. Run them when the usage limit of the account is reset. `node` is
`../../../../node_modules/.bin/node`.

| Run                                                                  | Why                                                                                                                     |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `node real-cursor.mjs preflight`                                     | One small turn. It fails while the usage limit holds.                                                                   |
| `node real-cursor.mjs c10a-m`                                        | Turns 2 and 3 did not run: usage limit of the account.                                                                  |
| `node real-cursor.mjs c10b-m`                                        | Did not run: usage limit of the account.                                                                                |
| `ORIGIN=<origin> node real-cursor.mjs concurrent`                    | Did not run: usage limit of the account. The last line is `CONCURRENT-RESULT <json>`. `CURSOR_ROUTE=T` selects route T. |
| `node real-cursor.mjs c9b-m-330`                                     | The log stops before its RESULT line. `c9b-m-150-wire.log` proves the limit.                                            |
| `node real-cursor.mjs c9b-m-900-progress`                            | Did not run to its end: usage limit of the account. It takes 16 minutes.                                                |
| `node real-cursor.mjs c7-m-auto-review`, `c7-m-approval-auto-review` | The RESULT line of each log says FAILED for a check that this session corrected.                                        |
| `node real-cursor.mjs c5-m`, `c6-m`                                  | Against the changed endpoint: the agent must get the Tool failure on route M with no proxy.                             |
| `node real-cursor.mjs c5-t`, `c6-t`, `c8-t`, `c11-t`                 | Against the changed endpoint: route T with no `outputSchema` and a result of text and image parts.                      |
| `node real-cursor.mjs c8-m`, `c11-m`                                 | Against the changed endpoint: a result that passed, and an image, on route M with no `structuredContent`.               |
| `node real-cursor.mjs c2-t`                                          | The log is from an earlier version of the driver. Not necessary for a claim.                                            |

Not in the driver: a Tool that Auto-review refuses on route M (for example `outside-write`),
`Agent.resume` on route T, the daemon stops on route T, and a retry after the time limit.

`concurrent` uses a daemon that the three Harnesses share. With `ORIGIN`, the driver starts no
daemon and stops none. This session started no such run, so the case is not verified.

## Changes to the driver in this session

No model turn ran after these changes, except the one turn of `preflight`. Each file passes
`node --check`. Thus each log in `out/` is from the driver before these changes.

- `cases-entry.mjs`: a new case `preflight`.
- `cases-permission.mjs`: `c7-m-auto-review` expects that the calls pass. The check that the
  handler got a request applies only when Auto-review is off. The option `expectRefusal` is gone.
- `cases-time.mjs`: `c9b-m-330` expects the time limit. The case `c9b-m-900` with no progress
  notice is gone: it can only show the limit of 120 seconds again.

After the change of the endpoint:

- `cases-calls.mjs`: the cases `c5-m-text-only` and `c6-m-text-only` are gone. `c8-t` reads the
  `started` value of a scripted call from the text part, not from `structuredContent`.
- `wire-proxy.mjs`: the option `failureAsTextOnly` and its code are gone.
- `harness-process.mjs`, `cursor-sdk-child.mjs`: a custom tool has no `outputSchema`, and the
  callback returns no `structuredContent`.
- `cases-daemon.mjs`, `real-cursor.mjs`: `CURSOR_ROUTE=T` selects route T for `concurrent`.

A scripted client of this session, with no Harness and no log, sent the calls of `c8-t` and the
calls of the adapter to the changed endpoint: the Tool list had no `outputSchema`, a result had
`content` and `isError` only, and the same call id gave `thread-1`, `thread-1`, then `thread-2` for
a different id.
