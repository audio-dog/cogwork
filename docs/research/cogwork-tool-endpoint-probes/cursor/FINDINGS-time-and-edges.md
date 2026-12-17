# Cursor: time and the edges (cases 9 and 10, the image, and `thread-read` on route T)

The terms and the labels are in [`FINDINGS.md`](FINDINGS.md).

## Case 9: time

### A Tool that runs 10 seconds, and a number input (TE-02, run d)

- Route T passed. [R] `c9a-t.log`: `ADAPTER tools/call wait-seconds -> HTTP 200 after … ms`, and the
  reply `WAITED: 10`.
- Route M passed. [R] `c9a-m.log`: a record with `"millis":10000`, and the reply `WAITED: 10`.
- **A number input arrives as a JSON number on each route.** The Tool list has
  `"seconds":{"type":"number","minimum":0,"maximum":900}`. [R] `c9a-t.log`, `c9a-m.log`:

  ```text
  CHILD in {…"method":"tool/call","params":{"name":"wait-seconds","args":{"seconds":10},…}}
  RECORD {…,"client":"Cursor 1.0.0","tool":"wait-seconds","input":{"seconds":10},"handling":"ran","ok":true,"millis":10000}
  CHECK ok     the Tool host got `seconds` as a JSON number :: {"seconds":10}
  ```

- No Cursor claim depended on the earlier schema, which had `anyOf` with a number and three
  strings. With that schema the agent also sent a JSON number. [R] `c9b-m-110.log` (before TE-01):
  `"input":{"seconds":110}`

### Route T: a long call

- **`ask-person` waited 330 seconds, and the answer reached the agent.** The driver gave the answer
  through `/control`. [R] `c9c-t.log`:

  ```text
  THE QUESTION REACHED THE TOOL HOST: question-1. The driver answers after 330 s.
  ADAPTER tools/call ask-person -> HTTP 200 after 330056 ms, result = {"content":[{"type":"text","text":"{\"answer\":\"BLUE\"}"}],"isError":false}
  TURN 1: REPLY OF THE AGENT I will ask the person with `ask-person` and wait for the answer.ANSWER: BLUE
  ```

- The callback ran one time, and the Tool host ran the Tool one time. [R] `c9c-t.log`:
  `CHECK ok     the Tool host ran the Tool one time, and the call stayed open for more than 330 s :: ["ran 330049 ms"]`
- No run found a time limit for a custom tool, and the types give none. [S] `options.d.ts:199-209`.
  The code of the custom tool executor was not found in the bundle. A wait longer than 330 seconds
  did not run.
- In the probe the adapter holds an HTTP request to the endpoint open for the wait, so the driver
  sets the header time limit of `fetch` (300 seconds) off. In the daemon the adapter calls the
  Tool host in the same process, and this request does not exist. [S] `probe-kit.mjs:15-19`

### Route M: the limit of Cursor

- **The limit is 120 seconds with no message from the server.** A call of 150 seconds ended after
  120 seconds. [R] `c9b-m-150-wire.log`:

  ```text
  WIRE {"n":5,"http":"POST /mcp","rpc":"tools/call",…,"tool":"wait-seconds","meta":{"progressToken":2},"status":200,"contentType":"text/event-stream","ms":120016}
  WIRE {"n":6,"http":"POST /mcp","rpc":"notifications/cancelled",…,"cancelled":{"requestId":2,"reason":"McpError: MCP error -32001: Request timed out"},"status":202,"ms":8}
  SDK UPDATE tool-call-completed {…"result":{"status":"error","error":{"message":"MCP error -32001: Request timed out"}}}
  ```

  A call of 110 seconds passed. [R] `c9b-m-110.log` (before TE-01)

- The source has the same value: `toolCallIdleTimeoutMs ?? 12e4`, with
  `{timeout:n,resetTimeoutOnProgress:!0,maxTotalTimeout:o}` and a total limit of one hour.
  [S] `187.js:1`, offset 622115 (`function rx`)
- **The adapter cannot change the limit.** The values come from an object that the bundle makes
  empty and never fills, and the entry has no key for a time limit. [S] `187.js:1`, offsets 621627
  and 953802; `options.d.ts:40-57`
- **A progress notice extends the limit.** With one `notifications/progress` each 30 seconds, a
  call of 330 seconds passed. [R] `c9b-m-330-progress.log`:
  `WIRE {"n":5,…,"progressFromProxy":"one notifications/progress each 30 s","status":200,…,"isError":false,"ms":330019}`,
  and the reply `WAITED: 330`.
- **The endpoint sends no progress notice.** In this case the recording proxy sent them. It is a
  stand-in for a change to the endpoint that is not made. [S] `wire-proxy.mjs:73-88`
- After the limit, the agent gets the text `MCP error -32001: Request timed out`, and the turn
  continues. [R] `c9b-m-150-wire.log`: `FAILED: MCP error -32001: Request timed out`
- **The endpoint stops the Tool when it gets the cancel notice.** The Tool host had no record of
  the call 152 seconds after the call started, which is 2 seconds after the time when a Tool that
  was not stopped would end. [R] `c9b-m-150-wire.log`:
  `RECORDS of the Tool host for the thread cursor-c9b-m-150-wire-wp4or7 (150 s after the start of the call): 0`.
  `effect/ai` makes an interrupt for the request that the notice names.
  [S] `node_modules/effect/src/ai/McpServer.ts:2288-2311`
- The next call has a new `callId` in the SDK and a new `progressToken`, and no id at the
  endpoint. [R] `c2-m.log`: three calls of `thread-read` with the same input. A retry after the
  time limit did not run. [I]
- Thus `ask-person` cannot use route M as the endpoint is now: the call ends after 120 seconds,
  the agent can call again, and the Tool host cannot know that the second call is a repeat. [I]

### The repeated `tool-call-started` update

- An earlier prototype got a second `tool-call-started` with the same `callId` after 211 seconds.
  **No run of this probe has it**, also not two calls of 330 seconds. [R] `c9c-t.log`:
  `"toolCallStartedAtSeconds":[4]`. [R] `c9b-m-330-progress.log`: `"tool-call-started":1`
- One run had a transport retry of the SDK, and it had no second update for a call.
  [R] `c2-t.log`: `CHILD in {…"method":"connection","params":{"state":"reconnecting","attempt":1,"trigger":{"errorClass":"RetriableError","stallAborted":false}}}`.
  No tool call was open at that time.
- The source says that after a transport retry the server can send a tool call that is in progress
  again. [S] `options.d.ts:278-287`, `custom-tools.d.ts:29-32`. Thus an adapter must ignore a
  second `tool-call-started` with a `callId` that it knows. The driver does that.

## Case 10: the daemon stops

### Route T, the adapter lives (TE-02, run c)

In the probe the adapter is the driver, and the daemon is a different process. The driver stops
the daemon with SIGKILL.

- **During a call.** The HTTP request of the adapter fails, the adapter answers the child with an
  error, and the callback throws. The agent gets the text of the adapter, and the turn ends in the
  normal way. [R] `c10a-t.log`:

  ```text
  SIGKILL the daemon, pid 97678, 25 s after the start of the turn
  ADAPTER tools/call wait-seconds -> no answer after 21509 ms: UND_ERR_SOCKET
  CHILD out {"id":"child-1","error":{"code":-32000,"message":"Cogwork could not run wait-seconds: the daemon does not answer (UND_ERR_SOCKET)."}}
  TURN 1 (the daemon stops during the call): REPLY OF THE AGENT …FAILED: Cogwork could not run wait-seconds: the daemon does not answer (UND_ERR_SOCKET).
  ```

- **Between two turns.** The same: the adapter gets `ECONNREFUSED`, and the agent gets the text of
  the adapter. It made one call. [R] `c10b-t.log`:
  `TURN 2 (the daemon is stopped): REPLY OF THE AGENT FAILED: Cogwork could not run thread-read: the daemon does not answer (ECONNREFUSED).`
- **The way back needs no new child.** The daemon started again on the same port. The adapter got
  a new token and opened a new MCP session. The next turn of the same child called the Tool.
  [R] `c10a-t.log`, `c10b-t.log`:

  ```text
  THE DAEMON STARTED AGAIN on http://127.0.0.1:47733, pid 98132. It knows no old token.
  ADAPTER cursor-child-1: a new token and a new MCP session. The child is the same.
  ADAPTER tools/call thread-read -> HTTP 200 after 8 ms, result = {"content":[{"type":"text","text":"{\"thread\":\"t-2\",\"title\":\"The title of t-2\",\"calledBy\":\"cursor-c10a-t-up5at1 (cursor)\"}"}],"isError":false}
  ```

- The adapter writes the text that the agent gets, so the adapter decides what the agent knows.
  [S] `harness-process.mjs` (`connection.onRequest`)

### Route T, the adapter stops with the daemon

In the daemon the adapter is a part of the daemon. When the daemon stops, the child loses its
stdin. The driver ended the stdin of the child during a call and stopped the daemon.

- **The child cancels its run and ends.** [R] `c10c-t.log`:

  ```text
  END the stdin of the child, and SIGKILL the daemon, pid 98434, 25 s after the start of the turn
  CHILD end {"pid":98435,"code":0,"signal":null}
  STATE 1, the turn of the child that lost its adapter: {"status":"cancelled"}
  ```

- **A new daemon and a new child that resumes the agent work.** The agent knows that its call did
  not end, the SDK did not send that call again, and a new call had a new id. [R] `c10c-t.log`:

  ```text
  EARLIER: CallDynamicTool was interrupted by the user after 24245ms before it completed.
  WAITED: 5
  EACH `tool/call` REQUEST OF THE NEW CHILD: ["wait-seconds {\"seconds\":5} a new id"]
  ```

- The child ends because `cursor-sdk-child.mjs` stops at the end of its stdin. A child that does
  not do this was not run. [S] `cursor-sdk-child.mjs` (`lines.on("close", stop)`)

### Route M

- **During a call.** The SDK ended the call at once with an error, and the turn ended in the normal
  way. The agent gets `fetch failed`. [R] `c10a-m.log`:

  ```text
  SIGKILL the daemon, pid 4527, 25001 ms after the start of the turn
  "result":{"status":"error","error":{"message":"Tool execution error"}}
  REPLY OF THE AGENT …FAILED: Tool execution error. fetch failed
  ```

- **Between two turns, the daemon is stopped.** The same text, after one call. [R] `c10b-m.log`:
  `TURN 2 (the daemon is stopped): REPLY OF THE AGENT FAILED: Error: Tool execution error. fetch failed`
- **The daemon runs again, and the child has its old token.** The endpoint answers 401, the SDK
  tries OAuth discovery, and the Tool does not run. `c10a-m.log` has the same error. [R] `c10b-m.log`:
  `REPLY OF THE AGENT FAILED: Error: Tool execution error. HTTP 404: Invalid OAuth error response: SyntaxError: Unexpected end of JSON input. Raw body:`,
  then `RECORDS of the Tool host … (the new daemon, before a new token): 0`
- **Way back 1: a new child that resumes the agent with a new token.** [R] `c10a-m.log`:
  `TURN 3 (a new child, a new token): REPLY OF THE AGENT TITLE: The title of t-3`
- **Way back 2: the same child, with a new entry for one run** (`send({ mcpServers })`,
  [S] `agent.d.ts:66`). The SDK opened a new MCP session with the new token. [R] `c10b-m.log`:

  ```text
  TURN 4 (the same child, a new token in the entry of this run): REPLY OF THE AGENT TITLE: The title of t-4
  RECORD {…,"process":"cursor-child-1","meta":{"progressToken":2},…,"tool":"thread-read","input":{"thread":"t-4"},"handling":"ran","ok":true,"millis":0}
  ```

  The entry of `send` is for that run only, so the adapter must give it at each later run. [I]

## An image as the result of a Tool call (PH-24)

`thread-attachment` returns a text part and an image part: a PNG of 64 by 64 pixels, the left half
blue and the right half yellow. No text names the colours.

- **Route T: the agent gets the image.** The adapter returns the content of the endpoint with no
  change. An image part is a content type of a custom tool result. [S] `options.d.ts:186-198`.
  [R] `c11-t.log`:

  ```text
  ADAPTER tools/call thread-attachment -> HTTP 200 after 4 ms, result = {"content":[{"type":"text","text":"{\"attachment\":\"a-1\",\"mimeType\":\"image/png\"}"},{"type":"image","data":"iVBORw0KGgo…","mimeType":"image/png"}],"isError":false}
  TURN 1: REPLY OF THE AGENT I'll fetch attachment `a-1` and read the image colours.LEFT: blue RIGHT: yellow
  ```

- **Route M: the agent gets the image.** [R] `c11-m.log`: `TURN 1: REPLY OF THE AGENT LEFT: blue RIGHT: yellow`
- The model was `default`. A model that cannot read an image did not run.

## `thread-read` on route T (PH-92)

- **The custom tool path gives `thread-read` to a session in each Permission mode.** It is in the
  Tool list of the agent, and the agent called it with the sandbox of the SDK on and off, and with
  Auto-review off and on. [R] `c3-t.log`: the check that `thread-read` is in the list of a thread
  below Full access passed. [R] `c1-t.log`, `c7-t-auto-review.log`, `c7-t-full-access.log`: a
  record with `"tool":"thread-read",…,"handling":"ran","ok":true`.
- The agent names the Tool `thread-read` on each route. The server name differs: `custom-user-tools`
  on route T, and `cogwork` on route M. Thus the header of a handoff can name the Tool with no
  server name. [R] `c1-t.log`, `c1-m.log`
- The image of an attachment also reaches the agent on route T (above), so `thread-read` can give
  an attachment to such a session.
