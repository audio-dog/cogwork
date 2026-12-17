# Cursor: reach and identity (cases 1 to 4, and case 7)

The terms and the labels are in [`FINDINGS.md`](FINDINGS.md).

## Case 1: the entry

### Route T (decision TE-02)

- The adapter reads the Tool list of the thread from the endpoint, and it gives the child one
  custom tool for each Tool: the name, the description, the input schema and the annotations.
  [R] `c1-t.log`:

  ```text
  ADAPTER tools/list (protocol 2025-11-25): ["thread-read","thread-attachment","thread-mark","thread-start","wait-seconds","fail-with-retry","outside-write","ask-person"]
  ADAPTER the shape of one custom tool = {"name":"thread-read","description":"Read one thread of Cogwork. …","inputSchema":{"type":"object","properties":{"thread":{"type":"string",…}},"required":["thread"],"additionalProperties":false},"annotations":{"readOnlyHint":true,"destructiveHint":false,"idempotentHint":true,"openWorldHint":false}}
  ```

- The child gets no entry and no token. [R] `c1-t.log`:
  `"sandboxOfTheSdk":true,…,"mcpServerNames":[],"customToolNames":["thread-read",…]`
- **The callback sends the call to the adapter.** It does not call the endpoint. The request is on
  the stdio line of the child, and the answer is the result of the endpoint with no change.
  [R] `c1-t.log`:

  ```text
  CHILD in {"jsonrpc":"2.0","id":"child-1","method":"tool/call","params":{"name":"thread-read","args":{"thread":"t-9"},"toolCallId":"call-5f4b11b5-…-1\nfc_c55f8d58-…_0","sessionId":"agent-392d8f77-11c2-46d5-9789-c2936dac32c1"}}
  ADAPTER tools/call thread-read -> HTTP 200 after 10 ms, result = {"content":[{"type":"text","text":"{\"thread\":\"t-9\",\"title\":\"The title of t-9\",\"calledBy\":\"cursor-c1-t-p2wd6y (cursor)\"}"}],"isError":false}
  CHILD out {"id":"child-1","result":{"content":[{"type":"text","text":"{\"thread\":\"t-9\",…}"}],"isError":false}}
  ```

- **What names the thread:** the connection of the child. The adapter object owns one child for
  one thread, so a `tool/call` request on that connection is a call of that thread. In the probe,
  the adapter then sends `tools/call` to the endpoint with the token of the thread, and the client
  of the record is the adapter. [R] `c1-t.log`: `"client":"cogwork-cursor-adapter 0.0.0"`
- In the daemon, the adapter can call the Tool host in the same process, and then this path needs
  no token (PO, ADR 0061). [I]
- The callback also gets `sessionId`. It is the id of the SDK agent: the `sessionId` above is the
  `agentId` of the `open` result. [R] `c1-t.log`. A subagent of the SDK gets its own id, so
  `sessionId` is not a safe key for the thread. [S] `options.d.ts:199-209`
- The SDK shows a custom tool as a tool of a server with the name `custom-user-tools`.
  [R] `c1-t.log`: `"providerIdentifier":"custom-user-tools","toolName":"thread-read"`
  [S] `custom-tools.d.ts:4-11`
- Route T also ran against a daemon that the driver did not start (`ORIGIN`), with three calls.
  [R] `concurrent-t.log`: three records with `"client":"cogwork-cursor-adapter 0.0.0"`, and
  `CONCURRENT-RESULT {"harness":"cursor","route":"T",…}`

### Route M

- The adapter writes this entry, and no other key. [R] `c1-m.log`:
  `ENTRY mcpServers = {"cogwork":{"url":"http://127.0.0.1:47733/mcp","headers":{"Authorization":"Bearer (token)"}}}`
- The entry has no key for a time limit. [S] `options.d.ts:40-57`
- The token goes to the child on stdin, in the `open` request, which gives the entry to
  `Agent.create`. It is not in the environment of the child and not on its command line.
  [R] `c1-m.log`: `"secretIsInEnv":false,"secretIsInArgv":false`
- The agent called two Tools, and the Tool host ran them for the thread of the token.
  [R] `c1-m.log`:
  `RECORD {"thread":"cursor-c1-m-rqb0we","process":"cursor-child-1","meta":{"progressToken":2},"protocolVersion":"2025-11-25","client":"Cursor 1.0.0","tool":"thread-read","input":{"thread":"t-9"},"handling":"ran","ok":true,"millis":0}`
- **The protocol.** The SDK asks for `2025-11-25` and the endpoint gives it. [R] `c1-m-wire.log`:

  ```text
  WIRE {"n":1,"http":"POST /mcp","rpc":"initialize","hasAuthorization":true,"userAgent":"Cursor/1.0.0","asksProtocol":"2025-11-25","clientInfo":{"name":"Cursor","version":"1.0.0"},"capabilities":{},"status":200,…,"gotProtocol":"2025-11-25","newSession":"dee7a7a5"}
  ```

  The MCP client of the bundle has `2025-11-25` as its newest version. [S] `201.js:8`, offset 872240

- One child with one turn sent six requests: `initialize`, `notifications/initialized`, a `GET`
  that the endpoint refuses with 405, `tools/list`, and two `tools/call`. Each has the
  `Authorization` header. The log has no `DELETE` request. [R] `c1-m-wire.log`
- The agent names the Tools with no prefix. [R] `c1-m.log`:
  `TOOLS: thread-read, thread-attachment, thread-mark, thread-start, wait-seconds, fail-with-retry, outside-write, ask-person`.
  In a run before TE-01 the agent also named `mcp_auth`, a tool of the SDK to sign in to a server
  ([S] `options.d.ts:58`). No log of this session has that name.
- **With the sandbox of the SDK on and Auto-review off, the SDK refuses the call**, and the Tool
  does not run. [R] `c1-m-sandbox.log`:
  `"error":{"message":"User rejected MCP: cogwork-thread-read - Local SDK runs cannot request interactive approval for this MCP tool call. …"}`,
  then `RECORDS of the Tool host for the thread cursor-c1-m-sandbox-wq73pp: 0`.
  The cause is an approval provider that refuses each request. [S] `187.js:1`, offsets 1210933
  (`class uB`) and 1218387
- One endpoint served a Claude process, a Codex process and a Cursor process at the same time, with
  Cursor on route M. [R] `concurrent.log`, `../all/out/together.log`

## Case 7: the Permission modes

The mapping of ADR 0052 gives each Permission mode two SDK settings. Each run asked for three
calls: `thread-read` (read-only), `thread-mark` (sets a state) and `outside-write` (destructive and
open-world).

| Permission mode   | Auto-review / sandbox | Route T                                   | Route M, no handler                       | Route M, `onToolApproval` approves `cogwork`                   |
| ----------------- | --------------------- | ----------------------------------------- | ----------------------------------------- | -------------------------------------------------------------- |
| Full access       | off / off             | The three ran. [R] `c7-t-full-access.log` | Runs. [R] `c1-m.log`                      | Not run.                                                       |
| Auto-accept edits | off / on              | Runs. [R] `c1-t.log`                      | Refused. [R] `c1-m-sandbox.log`           | The three ran, three requests. [R] `c7-m-approval.log`         |
| Supervised, Auto  | on / on               | The three ran. [R] `c7-t-auto-review.log` | The three ran. [R] `c7-m-auto-review.log` | The three ran, no request. [R] `c7-m-approval-auto-review.log` |

### Route T

- **Full access (TE-02, run a).** With the sandbox off and Auto-review off, the three custom tools
  ran. [R] `c7-t-full-access.log`:

  ```text
  THE SETTINGS OF THE SDK: sandbox off, Auto-review off, onToolApproval: no handler
  CHECK ok     no handler: the three calls passed, and the Tool host ran them :: ["thread-read ran ok=true","thread-mark ran ok=true","outside-write ran ok=true"]
  ```

- **No approval request.** A second child had a handler that rejects each request. With a handler
  and no sandbox, the SDK asks for each operation that needs approval. The handler got no request,
  and the three calls passed. Thus a custom tool does not ask. [R] `c7-t-full-access.log`:
  `onToolApproval: a handler that rejects each request`, then ``EACH REQUEST THAT `onToolApproval` GOT: []``
  and three records with `"handling":"ran","ok":true`. [S] `options.d.ts:391-400`, `:419-429`
- With the sandbox on and Auto-review on, `outside-write` also ran as a custom tool, with no
  request. [R] `c7-t-auto-review.log`: ``FACT the destructive, open-world Tool `outside-write` ran: {"written":true}``
- **Thus Cursor does not guard a Cogwork Tool on route T, in any mode.** The annotations of a
  custom tool are hints only. [S] `options.d.ts:241-248`. If a Tool needs a person in Supervised,
  the adapter or the Tool host must ask before the Tool runs. The adapter gets each call first. [I]

### Route M

- **Auto-review does not refuse each call to an MCP server.** With the sandbox on and Auto-review
  on, the three calls ran with no handler, `outside-write` also. [R] `c7-m-auto-review.log`:
  `THE SETTINGS OF THE SDK: sandbox on, Auto-review on, onToolApproval not set`, then
  ``FACT the destructive, open-world Tool `outside-write` ran: {"written":true}``
- A call that Auto-review does not approve goes to the approval provider, which refuses it when
  there is no handler. [S] `187.js:1`, offset 1218387. No run found such a call. [I]
- **`onToolApproval` permits one MCP server in a run with a sandbox.** The handler of the probe
  approves a request of the kind `mcp` for the server `cogwork`, and it rejects each other request.
  [R] `c7-m-approval.log`:

  ```text
  CHILD in {"jsonrpc":"2.0","method":"approval","params":{"kind":"mcp","toolCallId":"call-b3bc62a5-…-3\nfc_39385f49-…_0","serverName":"cogwork","toolName":"outside-write","args":{"text":"probe"},"reason":"MCP tool: outside-write","approved":true}}
  ```

- The sandbox stayed on. A write outside the working folder failed. The agent then tried the
  command with no sandbox, the handler got a request of the kind `shell`, and it rejected it.
  [R] `c7-m-approval.log`: `"stderr":"(eval):1: operation not permitted: …"`, then
  `"kind":"shell",…,"reason":"Not in allowlist: echo","approved":false`
- With Auto-review on, the handler got no request: Auto-review approved the three calls first.
  [R] `c7-m-approval-auto-review.log`: ``EACH REQUEST THAT `onToolApproval` GOT: []``

## Case 2: the token

- The handler of a Tool gets the thread of the token. [R] `c2-t.log`, `c2-m.log`: the result of
  `thread-read` has `"calledBy":"cursor-c2-t-80q8k7 (cursor)"`, and the agent wrote that value.
- **Route T: the token is in the adapter only.** [R] `c2-t.log`:
  ``CHECK ok     the child got no `mcpServers` entry, so the token is not in the child``
- **Route T, the token is revoked while the child lives.** The call of the adapter gets 401, the
  Tool does not run, and the agent gets the text of the adapter. [R] `c2-t.log`:
  `ADAPTER tools/call thread-read -> HTTP 401 after 4 ms`, then
  `THE TEXT OF THE FAILURE, as the agent writes it: Error: Cogwork could not run thread-read: HTTP 401.`
- The agent did not stop. It called `thread-read` 7 times and other Tools, it read files outside
  its working folder, and the driver cancelled the turn after 180 seconds. [R] `c2-t.log`. In the
  daemon the adapter has no token to lose, so this state does not exist there. [I]
- **Route M, the token is revoked while the child lives.** The endpoint answers 401, and the Tool
  does not run. The SDK then tries OAuth discovery on the address, and each request gets 404.
  [R] `c2-m.log`:

  ```text
  WIRE {"n":6,"http":"POST /mcp","rpc":"tools/call",…,"tool":"thread-read","meta":{"progressToken":3},"status":401,…,"challenge":"Bearer error=\"invalid_token\""}
  WIRE {"n":7,"http":"GET /.well-known/oauth-protected-resource/mcp",…,"status":404}
  ```

- The agent wrote this text for the failure:
  `Error: Tool execution error. HTTP 404: Invalid OAuth error response: SyntaxError: Unexpected end of JSON input. Raw body:`.
  It does not learn that its token is revoked. It called `thread-read` 3 times and two other
  Tools in 21 seconds, then it stopped. [R] `c2-m.log`: `"toolsCall":6,…,"status401":5`. In the run
  before TE-01 it called 8 times in 164 seconds.
- The child gets the environment of the adapter with `CURSOR_API_KEY` removed. In a run before
  TE-01 the agent read it with `env`. An adapter must give the child a small environment. [I]
- A call with no token: the SDK sends the header on each request ([R] `c1-m-wire.log`:
  `"withNoAuthorization":[]`), so no Cursor run has this call. `../client/scripted-checks.mjs` has it.

## Case 3: the Tool list of a thread

- **Route T.** The adapter reads the list with the token of the thread and makes the custom tools
  from it. A Cursor thread lists `ask-person`. `result` is in the list of the thread that owes a
  result only. `thread-read` is in each list. [R] `c3-t.log`:

  ```text
  THE TOOL LISTS {"owes-result":{"agent":[…,"ask-person","result"],"listed":[…,"ask-person","result"],…},"owes-nothing":{"agent":[…,"ask-person"],"listed":[…,"ask-person"],…}}
  ```

- **Route M.** The `tools/list` answer follows the grant of the token, and the agent names the same
  Tools. [R] `c3-m.log`: the same two lists.
- On route T the list is an argument of `Agent.create` and of `Agent.resume`. `customTools` can
  also change for one `send`. [S] `options.d.ts:612-615`. Not run.
- Route M reads the list one time for each child. [R] `c2-m.log`: `"initialize":1,"toolsList":1`
  for three turns.

## Case 4: the address, two turns, and `Agent.resume`

### Route T (TE-02, run b)

- Two turns in one child worked. Then a new child resumed the SDK agent. The adapter gave the
  custom tools again and used a new token. The Tools worked, and the agent knew its first turn.
  [R] `c4-t.log`:

  ```text
  CHILD in {…"result":{"agentId":"agent-edb6c149-e69a-451d-83e3-27926dd011d3","how":"resume",…}}
  ADAPTER tools/call thread-read -> HTTP 200 after 3 ms, result = {"content":[{"type":"text","text":"{\"thread\":\"t-3\",\"title\":\"The title of t-3\",\"calledBy\":\"cursor-c4-t-xhuh0r (cursor)\"}"}],"isError":false}
  TURN 3 (child 2, resumed, a new token in the adapter, custom tools again): REPLY OF THE AGENT TITLE: The title of t-3
  FIRST: t-1
  CHECK ok     the records name the two Harness processes of the thread :: ["cursor-child-1 thread-read","cursor-child-1 thread-mark","cursor-child-2 thread-read"]
  ```

- **The SDK does not keep the custom tools.** A new child that gets none has no Tool. The adapter
  must give them at each `Agent.resume`. [R] `c4-t.log`:
  `TURN 4 (child 3, resumed, with no custom tools): REPLY OF THE AGENT NO TOOL`

### Route M

- Two turns in one child used the same entry. A new child resumed the agent with a new token and
  the same address, and the agent knew its first turn. [R] `c4-m.log`:
  `TURN 3 (child 2, resumed, a new token, the same address): REPLY OF THE AGENT TITLE: The title of t-3`,
  `FIRST: t-1`
- The store of the SDK does not keep the entry. It keeps that a run needs it. No file has the
  address or the token. [R] `c4-m.log`: the text near `mcpServers` in a store file is
  `"resume":"{\"kind\":\"turn\",\"needs\":[\"mcpServers\"],…`
- A new child that gets no entry has no Tool. [R] `c4-m.log`:
  `TURN 4 (child 3, resumed, with no entry): REPLY OF THE AGENT NO TOOL`
- One child keeps one MCP session for its turns. [R] `c2-m.log`: one `initialize`, and each
  `tools/call` has `"session":"871e506d"`.
