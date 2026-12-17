# Cursor: the patches, the endpoint, the owner of the Harness process, and what is not verified

The terms and the labels are in [`FINDINGS.md`](FINDINGS.md).

## Patches

**No case needs a patch to a package.** Each run loaded the published `@cursor/sdk` 1.6.0 with no
hook, and no run used `@tanstack/ai-harness` or `@tanstack/ai-sandbox`.

| Case          | Patch | What the case uses in its place                                                         |
| ------------- | ----- | --------------------------------------------------------------------------------------- |
| 1 to 7, 9, 10 | None  | Route T: `customTools` of `Agent.create` and `Agent.resume`. Route M: `mcpServers`.     |
| 8 on route T  | None  | `toolCallId` of the callback.                                                           |
| 8 on route M  | None  | No fix exists outside the SDK. A patch that turns `sendsToolCallMeta` on was not tried. |
| The image     | None  | An image part in the result of the callback.                                            |

## The endpoint

This probe did not change `../endpoint/`.

1. **Made (TE-01), and it works on Cursor: a result has no `structuredContent`, and the Tool list
   has no `outputSchema`.** On route M the agent now gets the Tool failure with no proxy.
   [R] `c5-m.log`, `c6-m.log`. Before the change it got an error of the SDK.
   [R] `c5-m-structured-content.log`, `c6-m-structured-content.log`. Route T has the same text and
   the same image as before. [R] `c5-t.log`, `c6-t.log`, `c11-t.log`
2. **Made, and it works on Cursor: a number input is a plain number.** The agent sends a JSON
   number on each route. [R] `c9a-t.log`, `c9a-m.log`
3. **Not made: progress notices for a Tool that runs longer than 120 seconds.** Only route M needs
   them. [R] `c9b-m-150-wire.log`, `c9b-m-330-progress.log` (a proxy sent the notices). With
   decision TE-02, Cursor does not need this change.
4. A fact: on route M, a request with a token that the endpoint does not know gets 401, and the
   SDK then tries OAuth discovery on the address. The agent gets
   `HTTP 404: Invalid OAuth error response`. [R] `c2-m.log`, `c10b-m.log`
5. A fact: the endpoint stops a Tool when the SDK cancels the request. A Tool that must not stop in
   the middle needs its own guard. [R] `c9b-m-150-wire.log`
   [S] `node_modules/effect/src/ai/McpServer.ts:2288-2311`

## For the owner of the Harness process, with decision TE-02 (route T)

A Harness process is here one child. One child serves one SDK agent of one thread.

- **The connection of the child names the thread.** The callback of a custom tool sends a
  `tool/call` request on the stdio line of the child. The adapter object that owns that line knows
  its thread. [R] `c1-t.log`
- **The child gets no token and no address of the endpoint.** [R] `c1-t.log`:
  `"mcpServerNames":[]`. In the probe, the adapter calls the endpoint over HTTP with a token,
  because the probe has no Tool host in its process. In the daemon the adapter can call the Tool
  host directly, and then Cursor needs no token (PO, ADR 0061). [I]
- If the adapter keeps the HTTP path, the token is a thing of the adapter. The owner makes it
  before the adapter reads the Tool list, and it can revoke it when the child ended. A new child
  of the same thread worked with a new token. [R] `c4-t.log`. A new token for a live child also
  worked: the child does not know the token. [R] `c10a-t.log`, `c10b-t.log`
- **The Tool list must be known before `open`.** The custom tools are an argument of
  `Agent.create` and of `Agent.resume`, and the SDK does not keep them: a resumed child with no
  custom tools has no Tool. [R] `c4-t.log`. A change for one run is possible with `customTools` of
  `send`. [S] `options.d.ts:612-615`. Not run.
- **The call id** is `toolCallId` of the request. It is the same value as the `callId` of the SDK
  update, and it has a newline character. The Tool host dropped a repeated call with it.
  [R] `c8-t.log`. Do not use `sessionId` as the key of the thread: a subagent gets a different one.
  [S] `options.d.ts:199-209`
- **Cursor asks nobody before a custom tool runs**, in Full access, with the sandbox on, and with
  Auto-review on. `outside-write` ran in each. [R] `c7-t-full-access.log`, `c7-t-auto-review.log`.
  The approval of a person for a Cogwork Tool must come from Cogwork.
- **When the daemon stops and the adapter lives,** the adapter writes the text that the agent
  gets, and the same child works again after the daemon is back. [R] `c10a-t.log`, `c10b-t.log`
- **When the adapter stops with the daemon,** the child loses its stdin, cancels its run and ends.
  A new child that resumes the agent works, the agent knows that its call was interrupted, and
  the SDK does not send the call again. [R] `c10c-t.log`. Thus the owner starts a new child for
  each thread after the daemon started again, and a Tool call that was open is lost.
- The child gets the environment of the adapter, and the agent can read it with a shell command.
  Give the child a small environment. [I]

## For the owner of the Harness process, on route M

- Make the token before the child gets its `open` request: the entry with the token is an argument
  of `Agent.create` and of `Agent.resume`. [R] `c1-m.log`, `c4-m.log`
- The SDK sends the token on each request, in one MCP session for the life of the child. The token
  must stay valid until the child ends. Revoke it after the child ended. [R] `c1-m-wire.log`,
  `c2-m.log`
- A revoke while the child lives does not stop the agent: it calls again, and it gets an OAuth
  error. [R] `c2-m.log`
- A new child gets a new token and the same address. The store of the SDK keeps no address and no
  token, so the adapter gives the entry at each start. [R] `c4-m.log`
- After the daemon started again, the old token is gone. A new child with a new token works, and
  the same child with a new entry in `send` works. [R] `c10a-m.log`, `c10b-m.log`

## The two routes

| Fact                                         | Route T: custom tools (TE-02)                 | Route M: one `mcpServers` entry                            |
| -------------------------------------------- | --------------------------------------------- | ---------------------------------------------------------- |
| Full access                                  | Runs. [R] `c7-t-full-access.log`              | Runs. [R] `c1-m.log`                                       |
| The sandbox on, Auto-review off              | Runs. [R] `c1-t.log`                          | Refused, or runs with `onToolApproval`. [R]                |
| The sandbox on, Auto-review on               | Runs. [R] `c7-t-auto-review.log`              | Ran when Auto-review approved. [R] `c7-m-auto-review.log`  |
| Who can stop a call before it runs           | The adapter only. Cursor does not ask.        | Auto-review, or the handler of `onToolApproval`.           |
| The token is in the child                    | No                                            | Yes                                                        |
| The call id reaches the Tool host            | Yes. [R] `c8-t.log`                           | No. [R] `c8-m.log`                                         |
| A call of 330 seconds                        | Passed. [R] `c9c-t.log`                       | Needs progress notices, which the endpoint does not send   |
| The agent gets a Tool failure                | Yes. [R] `c5-t.log`, `c6-t.log`               | Yes, with the final endpoint. [R] `c5-m.log`, `c6-m.log`   |
| The agent gets an image                      | Yes. [R] `c11-t.log`                          | Yes. [R] `c11-m.log`                                       |
| `Agent.resume` in a new child                | Passed. [R] `c4-t.log`                        | Passed. [R] `c4-m.log`                                     |
| The daemon stops, the adapter lives          | The same child works again. [R] `c10a-t.log`  | A new child, or a new entry for each run. [R] `c10b-m.log` |
| The text of the agent when no daemon answers | The text of the adapter                       | `fetch failed`, or an OAuth error                          |
| The MCP client of the endpoint               | The adapter in the probe. None in the daemon. | The SDK                                                    |
| The code in the child                        | One callback for each Tool                    | None, or one handler that approves one server name         |

## Decision TE-02

Each run that TE-02 depends on passed: custom tools in Full access with `outside-write` and no
approval request, `Agent.resume` with custom tools, the daemon stops during a call and between two
turns, and a number input as a JSON number. The table is in [`FINDINGS.md`](FINDINGS.md). No
evidence speaks against route T for each mode.

With TE-02, Cursor is not an MCP client of the endpoint. In the probe the adapter is that client.
In the daemon the adapter can call the Tool host with no MCP request. [I]

## What is not verified

| Claim                                                                         | Why                                                                               |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| The adapter calls the Tool host in the same process, with no token            | The probe has no Tool host in the driver. Each route T run used HTTP and a token. |
| A custom tool call longer than 330 seconds                                    | Not run, to keep the usage small. The types give no limit.                        |
| A second delivery of one custom tool call with the same `toolCallId`          | Read in source. No run made the SDK do it.                                        |
| `customTools` of `send` changes the Tool list of one run                      | Read in source. Not run.                                                          |
| A Tool that Auto-review refuses on route M                                    | Auto-review approved each call, `outside-write` also.                             |
| The total limit of one hour for a route M call with progress notices          | Read in source. A case of 900 seconds did not run.                                |
| A retry of the agent after the time limit of route M                          | The prompt asked for one line, and the agent made no second call.                 |
| A model that cannot read an image                                             | Each run used the model `default`.                                                |
| The SDK connects to the endpoint at the first `send`, not at `open` (route M) | Inference from the times of the wire lines.                                       |

`c9b-m-110.log` is from before TE-01. The cases `c9b-m-110`, `c9b-m-330`, `c9b-m-900-progress` and
`c9b-t-330` are in the driver and did not run against the final endpoint.

## Changes to the driver

Each file passes `node --check`. Each log of this session is from the driver as it is now.

- New file `cases-route-t.mjs`: the cases `c7-t-full-access`, `c4-t`, `c10a-t`, `c10b-t` and
  `c10c-t`.
- `harness-process.mjs`: the adapter can get a new token and a new MCP session for a live child
  (`renewToken`). When the endpoint does not answer, the adapter throws a text of its own. The
  option `giveTools: false` starts route T with no custom tool. A custom tool has no
  `outputSchema`, and the callback returns no `structuredContent`.
- `cases-permission.mjs`: each case also calls `outside-write`. The checks say what is true for
  each setting, and `c7-m-auto-review` expects no refusal.
- `cases-time.mjs`: a check that `seconds` arrives as a JSON number. `c9b-m-330` expects the time
  limit, and the case `c9b-m-900` with no progress notice is gone.
- `cases-calls.mjs`, `wire-proxy.mjs`: the `text-only` cases and the proxy option
  `failureAsTextOnly` are gone. `c8-t` reads the `started` value from the text part.
- `cases-daemon.mjs`, `real-cursor.mjs`: `CURSOR_ROUTE=T` selects route T for `concurrent`, and its
  log is then `concurrent-t.log`. It ran one time against a daemon on port 47733.
- `cases-entry.mjs`: the case `preflight`.
- Removed logs: `c9b-m-330.log` (it stopped before its end) and `c9b-m-900-progress.log` (the usage
  limit ended it). `c9b-m-150-wire.log` and `c9b-m-330-progress.log` have their claims.
