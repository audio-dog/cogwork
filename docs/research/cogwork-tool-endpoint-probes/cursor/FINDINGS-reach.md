# Cursor: reach and identity (cases 1 to 4, and case 7)

The terms and the labels are in [`FINDINGS.md`](FINDINGS.md).

## Case 1: the entry

### Route M

- The adapter writes this entry, and no other key. [R] `c1-m.log`:

  ```text
  ENTRY mcpServers = {"cogwork":{"url":"http://127.0.0.1:47733/mcp","headers":{"Authorization":"Bearer (token)"}}}
  ```

- The entry has no key for a time limit. The type of an HTTP entry has `type`, `url`, `headers`,
  `auth` and `skills` only. [S] `options.d.ts:40-57`
- The token goes to the child on stdin, in the `open` request, which gives the entry to
  `Agent.create` as `mcpServers`. The log shows the request with the token removed. [R] `c1-m.log`:
  `CHILD out {"id":1,"method":"open","params":{…,"mcpServers":{"cogwork":{…"Bearer (token)"}}}}`
- The token is not in the environment of the child and not on its command line. [R] `c1-m.log`:
  `"secretIsInEnv":false,"secretIsInArgv":false`
- The agent called two Tools, and the Tool host ran them for the thread of the token. [R] `c1-m.log`:

  ```text
  RECORD {"thread":"cursor-c1-m-15qgtm","process":"cursor-child-1","meta":{"progressToken":2},"protocolVersion":"2025-11-25","client":"Cursor 1.0.0","tool":"thread-read","input":{"thread":"t-9"},"handling":"ran","ok":true,"millis":1}
  ```

- The tool call of the SDK has the type `mcp`, and `providerIdentifier` is the key of the entry.
  [R] `c1-m.log`: `"toolCall":{"type":"mcp","args":{"providerIdentifier":"cogwork","toolName":"thread-read",…}}`
- **The protocol.** The SDK asks for `2025-11-25` and the endpoint gives it. [R] `c1-m-wire.log`:

  ```text
  WIRE {"n":1,"http":"POST /mcp","rpc":"initialize","hasAuthorization":true,"userAgent":"Cursor/1.0.0","asksProtocol":"2025-11-25","clientInfo":{"name":"Cursor","version":"1.0.0"},"capabilities":{},"status":200,…,"gotProtocol":"2025-11-25","newSession":"afb4f74d"}
  ```

  The MCP client of the bundle has `2025-11-25` as its newest version. [S] `201.js:8`, offset 872240

- One child with one turn sent six requests: `initialize`, `notifications/initialized`, a `GET`
  that the endpoint refuses with 405, `tools/list`, and two `tools/call`. Each request has the
  `Authorization` header. The log has no `DELETE` request for the time when the child closed.
  [R] `c1-m-wire.log`
- The agent names the Tools with no prefix. It also names `mcp_auth`, which is a tool of the SDK
  to sign in to a server. [R] `c1-m.log`: `TOOLS: ask-person, fail-with-retry, mcp_auth, outside-write, …`
  [S] `options.d.ts:58`

### Route M with the sandbox of the SDK on, Auto-review off

- The SDK refuses the call, and the Tool does not run. [R] `c1-m-sandbox.log`:

  ```text
  "result":{"status":"error","error":{"message":"User rejected MCP: cogwork-thread-read - Local SDK runs cannot request interactive approval for this MCP tool call. Keep the action within the configured sandbox policy or Smart Auto Review's auto-approval boundary, or re-run without sandboxing/autoReview enabled."}}
  RECORDS of the Tool host for the thread cursor-c1-m-sandbox-zyef09: 0
  ```

- The cause: with a sandbox or Auto-review, the SDK installs an approval provider that refuses each
  request. With a sandbox, the approval mode is `allowlist`. [S] `187.js:1`, offsets 1210933
  (`class uB`) and 1218387 (`approvalMode:T?"allowlist":void 0,pendingDecisionProvider:M?new uB:void 0`)

### Route T

- The adapter reads the Tool list of the thread from the endpoint, and it gives the child one
  custom tool for each Tool: the name, the description, the input schema and the annotations. In
  the runs, the endpoint also gave an output schema, and the custom tool had it. Now the endpoint
  gives none, and the driver sends none. [R] `c1-t.log`: `ADAPTER tools/list (protocol 2025-11-25): ["thread-read",…,"ask-person"]`
- The child gets no entry and no token. [R] `c1-t.log`: `"sandboxOfTheSdk":true,…,"mcpServerNames":[],"customToolNames":["thread-read",…]`
- **The callback sends the call to the adapter.** It does not call the endpoint. The request is on
  the stdio line of the child. [R] `c1-t.log`:

  ```text
  CHILD in {"jsonrpc":"2.0","id":"child-1","method":"tool/call","params":{"name":"thread-read","args":{"thread":"t-9"},"toolCallId":"call-dcde9d7b-…-1\nfc_6e345489-…_0","sessionId":"agent-dd734bf5-a9c2-431a-8a42-032d66e1eeb3"}}
  ADAPTER tools/call thread-read -> HTTP 200 after 905 ms, result = {"content":[{"type":"text","text":"{\"thread\":\"t-9\",\"title\":\"The title of t-9\",\"calledBy\":\"cursor-c1-t-sjaq9o (cursor)\"}"}],…}
  ```

- **What names the thread:** the connection of the child. The adapter object owns one child for
  one thread, so a `tool/call` request on that connection is a call of that thread. In the probe,
  the adapter then sends `tools/call` to the endpoint with the token of the thread, and the client
  of the record is the adapter. [R] `c1-t.log`: `"client":"cogwork-cursor-adapter 0.0.0"`
- In the daemon, the adapter can call the Tool host in the same process, and then this path needs
  no token (PO, ADR 0061). [I]
- The callback also gets `sessionId`. It is the id of the SDK agent. [R] `c1-t.log`: the
  `sessionId` above is the `agentId` of the `open` result. A subagent of the SDK gets its own id, so
  `sessionId` is not a safe key for the thread. [S] `options.d.ts:199-209`
- The SDK shows a custom tool as a tool of a server with the name `custom-user-tools`. [R]
  `c1-t.log`: `"providerIdentifier":"custom-user-tools","toolName":"thread-read"`
  [S] `custom-tools.d.ts:4-11`
- The variant where the callback calls the endpoint from the child with the token of the thread
  did not run. It puts the token in the child and gives no gain. [I]

## Case 7: the route below Full access

The mapping of ADR 0052 gives each Permission mode two SDK settings.

| Permission mode   | Auto-review / sandbox | Route M, no handler                                                  | Route M, `onToolApproval` approves `cogwork`                          | Route T                          |
| ----------------- | --------------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------- |
| Full access       | off / off             | Runs. [R] `c1-m.log`                                                 | Not run.                                                              | Not run. [S] says that it runs.  |
| Auto-accept edits | off / on              | Refused. [R] `c1-m-sandbox.log`                                      | Runs. The handler got two requests. [R] `c7-m-approval.log`           | Runs. [R] `c1-t.log`             |
| Supervised, Auto  | on / on               | Runs: Auto-review approved the two calls. [R] `c7-m-auto-review.log` | Runs. The handler got no request. [R] `c7-m-approval-auto-review.log` | Runs. [R] `c7-t-auto-review.log` |

- **Auto-review does not refuse each call to an MCP server.** With the sandbox on and Auto-review
  on, `thread-read` (read-only) and `thread-mark` (not destructive, not open-world) ran with no
  handler. [R] `c7-m-auto-review.log`:
  `THE SETTINGS OF THE SDK: sandbox on, Auto-review on, onToolApproval not set`, then two records
  with `"handling":"ran","ok":true`. The RESULT line of this log says FAILED, because the check
  expected a refusal. The check was wrong, and this session corrected it.
- A call that Auto-review does not approve goes to the approval provider. With no handler, that
  provider refuses it. [S] `187.js:1`, offset 1218387. No run has a Tool that Auto-review refuses
  (for example `outside-write`). Thus route M with no handler is not sure in Supervised and Auto. [I]
- **`onToolApproval` is the setting that permits one MCP server in a run with a sandbox.** The
  handler of the probe approves a request of the kind `mcp` for the server `cogwork`, and it rejects
  each other request. [R] `c7-m-approval.log`:

  ```text
  CHILD in {"jsonrpc":"2.0","method":"approval","params":{"kind":"mcp","toolCallId":"call-1bb308f5-…-2\nfc_cd26265d-…_0","serverName":"cogwork","toolName":"thread-read","args":{"thread":"t-9"},"reason":"MCP tool: thread-read","approved":true}}
  ```

  The sandbox stayed on: a write outside the working folder failed, and the handler got no request
  for it. [R] `c7-m-approval.log`: `"stderr":"(eval):1: operation not permitted: /Users/…/cogwork-probe-outside-aicayh.txt\n"`

- The handler gets the operations that the sandbox or Auto-review would refuse, not each tool call.
  [S] `options.d.ts:419-429`
- A custom tool never asks for approval, with the sandbox on or with Auto-review on.
  [S] `options.d.ts:391-400` [R] `c1-t.log`, `c7-t-auto-review.log`

## Case 2: the token

- The handler of a Tool gets the thread of the token. [R] `c2-m.log`, `c2-t.log`: the result of
  `thread-read` has `"calledBy":"cursor-c2-m-gkm07y (cursor)"`, and the agent wrote that value.
- **Route M, the token is revoked while the child lives.** The endpoint answers 401, and the Tool
  does not run. The SDK then tries OAuth discovery on the address, and each request gets 404.
  [R] `c2-m.log`:

  ```text
  WIRE {"n":6,"http":"POST /mcp","rpc":"tools/call",…,"tool":"thread-read","meta":{"progressToken":3},"status":401,…,"challenge":"Bearer error=\"invalid_token\""}
  WIRE {"n":7,"http":"GET /.well-known/oauth-protected-resource/mcp",…,"status":404}
  WIRE {"n":11,"http":"POST /register",…,"status":404}
  ```

- The SDK update has `"error":{"message":"Tool execution error"}`. The agent wrote this text for
  the failure: `Error: Tool execution error. HTTP 404: Invalid OAuth error response: SyntaxError: Unexpected end of JSON input. Raw body:`
  [R] `c2-m.log`
- The agent does not learn that its token is revoked. It called `thread-read` 8 times in 164
  seconds, each with a new `callId`. It also called `fail-with-retry` and `wait-seconds`, and it
  searched files outside its working folder. [R] `c2-m.log`: `"toolsCall":11,…,"status401":10`
- **Route T, the token is revoked.** The call of the adapter gets 401, and the adapter gives the
  child an error. The agent gets the text of the adapter. [R] `c2-t.log`:
  `ADAPTER tools/call thread-read -> HTTP 401 …`, then
  `"result":{"status":"error","error":{"message":"Cogwork could not run thread-read: HTTP 401."}}`
- On route T the agent also searched for a way: it ran `env` in a shell, and it read files outside
  its working folder. The sandbox of the SDK permits a read. [R] `c2-t.log`. The child gets the
  environment of the adapter with `CURSOR_API_KEY` removed, so an adapter must give the child a
  small environment. [I]
- A call with no token: the SDK sends the header on each request ([R] `c1-m-wire.log`:
  `"withNoAuthorization":[]`), so no Cursor run has this call. `../client/scripted-checks.mjs` has it.

## Case 3: the Tool list of a thread

- **Route M.** The `tools/list` answer follows the grant of the token, and the agent names the same
  Tools. A Cursor thread lists `ask-person`. `result` is in the list of the thread that owes a
  result only. [R] `c3-m.log`:

  ```text
  THE TOOL LISTS {"owes-result":{"agent":[…,"ask-person","result"],"listed":[…,"ask-person","result"],…},"owes-nothing":{"agent":[…,"ask-person"],"listed":[…,"ask-person"],…}}
  ```

- **Route T.** The adapter reads the list with the token of the thread and makes the custom tools
  from it, so the list of the agent follows the grant in the same way. [R] `c3-t.log`: the same
  two lists.
- Route M reads the list one time for each child. Three turns in one child had one `tools/list`
  request. [R] `c2-m.log`: `"initialize":1,"toolsList":1`. Thus a thread that starts to owe a
  result gets `result` in a new child only. A `tools/list_changed` notice did not run, and the
  endpoint refuses the `GET` stream that would carry it. [I]
- On route T, `customTools` can change for one `send`. [S] `options.d.ts:612-615`. Not run.

## Case 4: the address, two turns, and `Agent.resume`

- Two turns in one child used the same entry, and the Tools worked in each. [R] `c4-m.log`: two
  records with `"process":"cursor-child-1"`.
- One child keeps one MCP session for its turns. [R] `c2-m.log`: the log has one `initialize`, and
  each `tools/call` of the two turns has `"session":"f82163f2"`.
- **The store of the SDK does not keep the entry.** It keeps that a run needs it. No file has the
  address or the token. [R] `c4-m.log`:
  the text near `mcpServers` in a store file is `"resume":"{\"kind\":\"turn\",\"needs\":[\"mcpServers\"],…`
- **A new child resumed the SDK agent with a new token and the same address.** The Tools worked,
  and the agent knew its first turn. [R] `c4-m.log`:

  ```text
  CHILD in {…"result":{"agentId":"agent-9b28ac56-8689-4f4e-9755-cebf08ee7a1b","how":"resume",…}}
  TURN 3 (child 2, resumed, a new token, the same address): REPLY OF THE AGENT TITLE: The title of t-3
  FIRST: t-1
  RECORD {…,"process":"cursor-child-2","meta":{"progressToken":2},…,"tool":"thread-read","input":{"thread":"t-3"},"handling":"ran","ok":true,…}
  ```

- A new child that gets no entry has no Tool. The adapter must give the entry at each
  `Agent.resume`. [R] `c4-m.log`: `TURN 4 (child 3, resumed, with no entry): REPLY OF THE AGENT NO TOOL`
- Route T: three turns in one child ran ([R] `c6-t.log`). `Agent.resume` on route T is not in the
  driver. The adapter must give `customTools` again, as it gives the entry. [I]
