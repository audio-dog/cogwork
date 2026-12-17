# Cursor: the call (cases 5, 6 and 8)

The terms and the labels are in [`FINDINGS.md`](FINDINGS.md).

## The shape of a result

A `tools/call` result of the final endpoint has `isError`, one text part with the JSON of the
value or of the Tool failure, and one image part for each image. It has no `structuredContent`,
and the Tool list has no `outputSchema`. [S] `../endpoint/mcp-endpoint.ts:63-86`

- **Route T.** The callback returns the result of the endpoint to the SDK with no change:
  `{ content, isError }`. [R] `c5-t.log`:
  `CHILD out {"id":"child-1","result":{"content":[{"type":"text","text":"{\"reason\":\"wrong-input\",…}"}],"isError":true}}`.
  This is a result shape of a custom tool. [S] `options.d.ts:186-198`
- **On each route,** an SDK update has `content` and `isError` only, and each reply of the agent
  quotes the text part. [R] each log

## Case 5: wrong input

The prompt tells the agent to call `thread-mark` with the mark `later`, which the schema does not
permit.

### Route T

- The SDK does not check the input of a custom tool against the schema. The wrong input reached
  the Tool host through the adapter. [R] `c5-t.log`: a record with `"input":{"mark":"later"},…,"handling":"wrong-input"`
- **The agent gets the Tool failure.** [R] `c5-t.log`:
  `FIRST: {"reason":"wrong-input","cause":"The input of thread-mark is not valid. Correct each issue and call the Tool again.","reached":"The Tool did not r…`
- The agent corrected the call in the same turn, and the Tool ran. [R] `c5-t.log`:
  `CHECK ok     the agent corrected the call in the same turn, and the Tool ran :: {"mark":"wait"}`

### Route M

- The SDK does not check the input against the schema. The wrong input reached the Tool host.
  [R] `c5-m.log`:
  `RECORD {…,"protocolVersion":"2025-11-25",…,"tool":"thread-mark","input":{"mark":"later"},"handling":"wrong-input","ok":false,"millis":1}`
- The protocol is `2025-11-25`, so the endpoint answers with a result that has `isError: true`,
  not with the JSON-RPC error `-32602`.
- **With the final endpoint, the agent gets the Tool failure.** [R] `c5-m.log`:

  ```text
  THE FIRST RESULT in the SDK update: {"status":"success","value":{"content":[{"text":{"text":"{\"reason\":\"wrong-input\",\"cause\":\"The input of thread-mark is not valid. Correct each issue and call the Tool again.\",\"reached\":\"The Tool did not run.\",\"issues\":[{\"path\":[\"mark\"],\"message\":\"Expected \\\"wait\\\" | \\\"needs-person\\\" | \\\"none\\\"\"}]}"}}],"isError":true}}
  TURN 1: REPLY OF THE AGENT …First call failed: valid marks are `wait`, `needs-person`, or `none`. Calling again with `wait`.FIRST: {"reason":"wrong-input",…}
  MARK: wait
  ```

- The agent corrected the call in the same turn, and the Tool ran. [R] `c5-m.log`: the second
  record has `"input":{"mark":"wait"},"handling":"ran","ok":true`.

### Before TE-01 (history)

- With `structuredContent` and `outputSchema`, the agent did not get the Tool failure on route M.
  The MCP client in the SDK checks `structuredContent` against the output schema of the Tool, also
  when the result has `isError`. [R] `c5-m-structured-content.log`:

  ```text
  "result":{"status":"error","error":{"message":"Tool execution error"}}
  THE FIRST RESULT, as the agent writes it: Error: Tool execution error. MCP error -32602: Structured content does not match the tool's output schema: data must have required property 'thread', …
  ```

- The check in the bundle does not read `isError`. [S] `201.js:8`, offset 841032 (`callTool`). With
  no `outputSchema`, the client makes no check for the Tool. [S] `201.js:8`, offset 842020
  (`cacheToolMetadata`)
- `c5-m-text-only.log` ran through a proxy that removed `structuredContent` from a failed result.
  It showed the fix before the endpoint had it.

## Case 6: a Tool failure with a reason and a retry time

`fail-with-retry` fails with the reason `rate-limited` and `retryAfterSeconds: 120`.

### Route T

The adapter can give a failed result to the SDK in three shapes. One child ran the three, one turn
each. In each shape the agent wrote the reason `rate-limited` and the retry time 120.
[R] `c6-t.log`

| Shape that the callback returns                         | The result in the SDK update                                  | The text as the agent writes it              |
| ------------------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------- |
| The result of the endpoint, with `isError: true`        | `"status":"success"`, the text, `"isError":true`              | The JSON of the failure.                     |
| The callback throws an error with the text as a message | `"status":"error","error":{"message":"Tool execution error"}` | `Error: Tool execution error.` and the JSON. |
| The text only, as a string                              | `"status":"success"`, the text, `"isError":false`             | The JSON of the failure.                     |

- The first shape is the correct one: the agent gets the text, and the SDK update keeps
  `isError: true`, so the adapter can show the call as failed. [I]
- When the callback throws, the agent gets the message of the error, and the SDK update can lose
  it. [R] `c6-t.log`. `c10b-t.log` has an SDK update that kept the message of a thrown error, so
  an adapter must not depend on the update for that text.

### Route M

- The Tool ran, and the Tool host recorded the failure. [R] `c6-m.log`:
  `RECORD {…,"tool":"fail-with-retry","input":{},"handling":"ran","ok":false,"millis":0}`
- **With the final endpoint, the agent gets the reason and the retry time.** [R] `c6-m.log`:

  ```text
  "result":{"status":"success","value":{"content":[{"text":{"text":"{\"reason\":\"rate-limited\",\"cause\":\"GitHub refused the request: the rate limit of the installation is used up.\",\"reached\":\"Nothing changed. The pull request has no new comment.\",\"retryAfterSeconds\":120}"}}],"isError":true}}
  REASON: rate-limited
  RETRY: 120
  TEXT: {"reason":"rate-limited","cause":"GitHub refused the request: the rate limit of the installation is used up.","reached":"Nothing changed. The pull request has no new comment.","retryAfterSeconds":120}
  ```

- Before TE-01 the agent got no reason and no retry time, for the cause of case 5.
  [R] `c6-m-structured-content.log`:
  `REASON: Structured content does not match the tool's output schema: data must have required property 'never', …`

## Case 8: the call id

### Route T

- **The callback gets the id.** `toolCallId` of the callback is the same value as the `callId` of
  the `tool-call-started` update. [R] `c8-t.log`:

  ```text
  THE callId OF THE `tool-call-started` UPDATE: "call-020182ce-2cd0-46a6-956e-9818f1f19b1f-1\nfc_92f55a3c-b1ca-9f66-9b87-bb6e96da562f_0"
  THE toolCallId OF THE CALLBACK:            "call-020182ce-2cd0-46a6-956e-9818f1f19b1f-1\nfc_92f55a3c-b1ca-9f66-9b87-bb6e96da562f_0"
  ```

- **The id has a newline character** between its two parts. A key, a log line or an HTTP header
  that holds it must permit that. [R] `c8-t.log`: `"callIdHasANewline":true`
- The adapter sends the id to the endpoint as `_meta["cogwork/callId"]`, and the Tool host reads
  it. [R] `c1-t.log`: `"meta":{"cogwork/callId":"call-5f4b11b5-…_0"},…,"callId":"call-5f4b11b5-…_0","handling":"ran"`
- **The repeated-id drop works.** After the call of the agent, the driver sent the same call again
  in the same MCP session, then from a new MCP session with the same token, then with a different
  id. The driver read each `started` value from the text part. [R] `c8-t.log`:

  ```text
  THE `started` VALUES: {"first":"thread-1","sameIdSameSession":"thread-1","sameIdNewSession":"thread-1","differentId":"thread-2"}
  CHECK ok     the Tool host handled the calls as ran, repeated, repeated, ran :: ["ran same id","repeated same id","repeated same id","ran other id"]
  ```

- The SDK itself can deliver one custom tool call two times with the same `toolCallId` when a run
  resumes from a checkpoint. SDK 1.6.0 joins the two deliveries, so the callback runs one time.
  [S] `custom-tools.d.ts:29-32`. No run shows a second delivery: not a call of 330 seconds
  ([R] `c9c-t.log`), and not a new child that resumed an agent with a call in progress
  ([R] `c10c-t.log`: one request, with a new id).

### Route M

- **The SDK sends no call id.** The `_meta` of each real call has one key, `progressToken`.
  [R] `c8-m.log`:
  ``EACH KEY OF `_meta` IN A REAL CALL OF THE SDK: ["progressToken"] [{"progressToken":2},{"progressToken":3}]``
- `progressToken` is the JSON-RPC id of the request in the MCP session. [S] `201.js:8`, offset 824753. It starts again in each child, and in each run that gets its own entry: the first call
  of such a run also had `progressToken: 2`. [R] `c4-m.log`, `c10b-m.log`. Thus it is not an id of
  the call.
- The bundle has code that sends the call id: `_meta:{"cursor.com/run":{bcId:r,toolCallId:t}}`.
  It runs only when the client option `sendsToolCallMeta` is true, and the SDK does not set it for
  an `mcpServers` entry. [S] `187.js:1`, offsets 588966 (`runMetaOf`), 540382 (`function ek`),
  953802 and 1220909. No type file of the SDK names the option, so no setting turns it on. [S]
- With no id, the Tool host cannot drop a repeated call. Two calls of `thread-start` with the same
  input ran two times and started two things. [R] `c8-m.log`:
  `CHECK ok     with no call id, two calls with the same input run two times and start two things :: ["thread-1","thread-2"]`.
  In this run the agent made the two calls. No run shows that the SDK sends one call two times on
  route M. [I]
- With `onToolApproval`, the handler gets the `toolCallId` of a call before the call.
  [R] `c7-m-approval.log`. The handler is in the child, and the request to the endpoint has no
  key for it, so this does not give the endpoint an id. [I]
