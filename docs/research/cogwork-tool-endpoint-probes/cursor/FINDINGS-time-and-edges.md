# Cursor: time and the edges (cases 9 and 10, the image, and `thread-read` on route T)

The terms and the labels are in [`FINDINGS.md`](FINDINGS.md).

## Case 9: time

### A Tool that runs 10 seconds

- Route M passed. [R] `c9a-m.log`: `RECORD {…,"tool":"wait-seconds","input":{"seconds":10},"handling":"ran","ok":true,"millis":10016}`,
  and the reply `WAITED: 10`.
- Route T passed. [R] `c9a-t.log`: `ADAPTER tools/call wait-seconds -> HTTP 200 after 10142 ms`,
  and the reply `WAITED: 10`.

### Route M: the limit of Cursor

- **The limit is 120 seconds with no message from the server.** A call of 110 seconds passed. A
  call of 150 seconds and a call of 330 seconds ended after 120 seconds.
  [R] `c9b-m-110.log`: `"millis":110271`, `WAITED: 110`. [R] `c9b-m-150-wire.log`:

  ```text
  WIRE {"n":5,"http":"POST /mcp","rpc":"tools/call",…,"tool":"wait-seconds","meta":{"progressToken":2},"status":200,"contentType":"text/event-stream","ms":120059}
  WIRE {"n":6,"http":"POST /mcp","rpc":"notifications/cancelled",…,"cancelled":{"requestId":2,"reason":"McpError: MCP error -32001: Request timed out"},"status":202,"ms":41}
  SDK UPDATE tool-call-completed {…"result":{"status":"error","error":{"message":"MCP error -32001: Request timed out"}}}
  ```

  [R] `c9b-m-330.log`: the call started 7.4 s and ended 128.5 s after the start of the turn, with
  the same error. This log stops before its RESULT line: the first session ended while the case
  waited to read the records.

- The source has the same value. The time limit of a tool call is `toolCallIdleTimeoutMs ?? 12e4`,
  between 5 seconds and 30 minutes. The request options are
  `{timeout:n,resetTimeoutOnProgress:!0,maxTotalTimeout:o}`, and the total limit is
  `toolCallMaxTotalTimeoutMs ?? 36e5` (one hour). [S] `187.js:1`, offset 622115 (`function rx`)
- **The adapter cannot change the limit.** The values come from an object that the bundle makes
  empty and never fills (`let YC={}`), and the SDK calls `rx` with no argument. The entry has no
  key for a time limit. [S] `187.js:1`, offsets 621627 and 953802; `options.d.ts:40-57`
- **A progress notice extends the limit.** With one `notifications/progress` each 30 seconds, a
  call of 330 seconds passed. [R] `c9b-m-330-progress.log`:

  ```text
  WIRE {"n":5,…,"tool":"wait-seconds","meta":{"progressToken":2},"progressFromProxy":"one notifications/progress each 30 s","status":200,…,"isError":false,"ms":330081}
  RECORD {…,"tool":"wait-seconds","input":{"seconds":330},"handling":"ran","ok":true,"millis":330031}
  ```

  The reply was `WAITED: 330`.

- **The endpoint sends no progress notice.** In this case the recording proxy sent them: it
  answered the `tools/call` request with an event stream, and it used the `progressToken` of the
  request. It is a stand-in for a change to the endpoint. [S] `wire-proxy.mjs:73-88`
- The total limit of one hour is read in source only. The case of 900 seconds with notices did not
  run to its end: usage limit of the account. In it the call stayed open 267 seconds, which is more
  than 120, and then the usage limit ended the turn. [R] `c9b-m-900-progress.log`:
  `…"progressFromProxy":"one notifications/progress each 30 s",…,"ms":267134`, then
  `"cancelled":{"requestId":2,"reason":"AbortError: This operation was aborted"}`.

### Route M: after the limit

- The SDK sends `notifications/cancelled` for the request, and the tool call ends with an error.
  The turn continues. [R] `c9b-m-150-wire.log` (above)
- The agent gets the text `MCP error -32001: Request timed out`. In the two runs it wrote that
  text and made no other call, as the prompt told it to give one line.
  [R] `c9b-m-150-wire.log`, `c9b-m-330.log`: `FAILED: MCP error -32001: Request timed out`
- The endpoint stops the Tool when it gets the notice. `effect/ai` makes an interrupt for the
  request that the notice names. [S] `node_modules/effect/src/ai/McpServer.ts:2288-2311`. The
  response of the `tools/call` request ended 41 ms after the notice, and the Tool host had no record
  of the call 150 seconds after the call started. [R] `c9b-m-150-wire.log`. The record check came
  only 0.1 second after the time when a Tool that was not stopped would end, so this run is weak
  evidence alone.
- **The next call has a new id in the SDK, and no id at the endpoint.** Each call in each log has
  its own `callId` in the SDK update and its own `progressToken`. [R] `c2-m.log`: 8 calls of
  `thread-read` with the same input have 8 `callId` values and 8 tokens between 3 and 12. A retry after
  the time limit did not run. [I]
- Thus a Tool that waits for a person (`ask-person`) cannot use route M as the endpoint is now:
  the call ends after 120 seconds, the agent calls again, and the Tool host cannot know that the
  second call is a repeat. [I]

### Route T

- **`ask-person` waited 330 seconds, and the answer reached the agent.** The driver gave the answer
  through `/control`. [R] `c9c-t.log`:

  ```text
  THE QUESTION REACHED THE TOOL HOST: question-1. The driver answers after 330 s.
  ADAPTER tools/call ask-person -> HTTP 200 after 330934 ms, result = {"content":[{"type":"text","text":"{\"answer\":\"BLUE\"}"}],…}
  TURN 1: REPLY OF THE AGENT I'll ask the person now and wait for their answer.ANSWER: BLUE
  ```

- The callback ran one time, and the Tool host ran the Tool one time. [R] `c9c-t.log`:
  one `tool/call` request of the child (`callbackRuns: 1` in the summary), and one record with
  `"millis":330879`.
- No run found a time limit for a custom tool. The types give none. [S] `options.d.ts:199-209`,
  `custom-tools.d.ts`. The code of the custom tool executor was not found in the bundle. A wait
  longer than 330 seconds did not run.
- In the probe the adapter holds an HTTP request to the endpoint open for the wait. The `fetch` of
  Node.js stops a request that gets no response header in 300 seconds, so the driver sets that
  limit off. In the daemon the adapter calls the Tool host in the same process, and this request
  does not exist. [S] `probe-kit.mjs:15-19`

### The repeated `tool-call-started` update

- The earlier prototype got a second `tool-call-started` with the same `callId` after 211 seconds.
  **No run of this probe has it.** Two calls of 330 seconds have one `tool-call-started` each.
  [R] `c9c-t.log`: one update, 13 seconds after the start of the turn (`"toolCallStartedAtSeconds":[13]`).
  [R] `c9b-m-330-progress.log`: `"tool-call-started":1`
- The source says when it comes: after a transport retry, the server can send a tool call that is
  in progress again. [S] `options.d.ts:278-287`, `custom-tools.d.ts:29-32`. Thus an adapter must
  ignore a second `tool-call-started` with a `callId` that it knows. The driver does that: it keeps
  one call for one `callId`. [S] `harness-process.mjs` (`onDelta` in `turn`)

## Case 10: the daemon stops

### During a call (route M)

- The driver sent SIGKILL to the daemon 25 seconds after the start of the turn, while a call of 60
  seconds was open. **The SDK ended the call at once with an error, and the turn ended in the
  normal way.** [R] `c10a-m.log`:

  ```text
  SIGKILL the daemon, pid 72923, 25020 ms after the start of the turn
  SDK UPDATE tool-call-completed {…"toolName":"wait-seconds","args":{"seconds":60}},"result":{"status":"error","error":{"message":"Tool execution error"}}}
  TURN 1 (the daemon stops during the call): END {"status":"finished","cancelled":false,"ms":26338,…}
  REPLY OF THE AGENT …FAILED: fetch failed
  ```

- The agent gets the text `fetch failed`. The SDK update has `Tool execution error` only.
- The agent made no second call in that turn. The child lived.
- **The daemon runs again, and the child has its old token** (turn 2): did not run: usage limit of
  the account. [R] `c10a-m.log`: `TURN 2 … END {"status":"error","error":{…"code":"RATE_LIMITED"}…}`
- **A new child resumes the agent with a new token** (turn 3): did not run: usage limit of the
  account. The log has a failed check for it. The cause is the usage limit, not the Harness.
- A daemon that starts again knows no old token, so a call of the old child gets 401. Case 2 shows
  what the SDK and the agent do with 401 on a live child. [R] `c2-m.log` [I] for the daemon case.
- `Agent.resume` in a new child with a new token works when the daemon did not stop.
  [R] `c4-m.log`

### Between two turns (route M)

- `c10b-m`: did not run: usage limit of the account. The case is in the driver. It stops the
  daemon after turn 1, runs turn 2 with no daemon, starts the daemon again on the same port, runs
  turn 3 with the old token, and then gives the same child a new entry for one run
  (`send({ mcpServers })`, [S] `agent.d.ts:66`).
- Not known: what the agent gets for a call when no process listens on the address, if the SDK
  connects again to a daemon that started again, and if one run can get a new token with no new
  child.

### Route T

- The driver has no case. On route T the child does not speak to the daemon. The adapter makes the
  call, so the adapter gets the failure and decides what text the agent gets. Case 2 on route T
  shows this path for 401: the agent gets the text that the adapter wrote. [R] `c2-t.log`

## An image as the result of a Tool call (PH-24)

`thread-attachment` returns a text part and an image part: a PNG of 64 by 64 pixels, the left half
blue and the right half yellow. No text names the colours.

- **Route M: the agent gets the image.** [R] `c11-m.log`:

  ```text
  "result":{"status":"success","value":{"content":[{"text":{"text":"{\"attachment\":\"a-1\",\"mimeType\":\"image/png\"}"}},{"image":{"data":"iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJ…","mimeType":"image/png"}}],"isError":false}}
  TURN 1: REPLY OF THE AGENT LEFT: blue RIGHT: yellow
  ```

- **Route T: the agent gets the image.** The adapter returns the content of the endpoint with no
  change: `{"type":"image","data":"…","mimeType":"image/png"}`. This is a content type of a custom
  tool result. [S] `options.d.ts:186-198`. [R] `c11-t.log`: the same result in the SDK update, and
  the reply `LEFT: blue RIGHT: yellow`.
- The two runs are from before the change of the endpoint: the result also had
  `structuredContent` (`{"attachment":"a-1","mimeType":"image/png"}`), and the Tool list had an
  `outputSchema`. The SDK update had the text part and the image part only. Now the endpoint sends
  those two parts and no more. [S] `../endpoint/mcp-endpoint.ts:79-86`
  [R] `../client/out/scripted-checks.log`. `c11-m` and `c11-t` against the changed endpoint: did
  not run: usage limit of the account.
- The model was `default`. A model that cannot read an image did not run.

## `thread-read` on route T (PH-92)

- **The custom tool path gives `thread-read` to a session below Full access.** It is in the Tool
  list of the agent, and the agent called it with the sandbox of the SDK on, with Auto-review off
  and with Auto-review on. [R] `c3-t.log`: the check that `thread-read` is in the list of a thread below Full access passed.
  [R] `c1-t.log`, `c7-t-auto-review.log`: a record with `"tool":"thread-read",…,"handling":"ran","ok":true`.
- The agent names the Tool `thread-read` on each route. The server name differs: `cogwork` on
  route M, and `custom-user-tools` on route T. Thus the header of a handoff can name the Tool with
  no server name. [R] `c1-m.log`, `c1-t.log`
- The image of an attachment also reaches the agent on route T (above), so `thread-read` can give
  an attachment to such a session.
