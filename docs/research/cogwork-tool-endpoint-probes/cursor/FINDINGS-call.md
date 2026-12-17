# Cursor: the call (cases 5, 6 and 8)

The terms and the labels are in [`FINDINGS.md`](FINDINGS.md).

## The endpoint changed after the runs

Each log of cases 5, 6 and 8 ran against the endpoint **before** this change. Then a result had
three parts: `isError`, the JSON of the value or of the Tool failure as text, and the same JSON as
`structuredContent`. The Tool list had an `outputSchema` for each Tool.

**Now** a result has `isError`, one text part with the same JSON, and one image part for each
image. It has no `structuredContent`, and the Tool list has no `outputSchema`.
[S] `../endpoint/mcp-endpoint.ts:63-86` [R] `../client/out/scripted-checks.log`

No Harness run used the changed endpoint: did not run: usage limit of the account.

### What the logs named `text-only` are

A `text-only` case put the recording proxy (`wire-proxy.mjs`) between the SDK and the endpoint
before the change. The proxy removed `structuredContent` from a result that had `isError`, and it
changed nothing else. [R] `c5-m-text-only.log`:

```text
WIRE {"n":5,…,"tool":"thread-mark","meta":{"progressToken":2},"changedByProxy":"`structuredContent` removed from a result with `isError`","status":200,…,"isError":true}
```

Thus `c5-m.log` and `c6-m.log` show route M before the change, and `c5-m-text-only.log` and
`c6-m-text-only.log` show what the SDK does with a failed result that has text only. The two
`text-only` cases and the proxy option are gone from the driver, because the plain cases now do
the same. Their logs stay as the evidence.

One difference stays between the `text-only` runs and the endpoint now: in those runs the Tool
list still had `outputSchema`, and a result that passed still had `structuredContent`. With no
`outputSchema`, the MCP client of the SDK makes no check for the Tool:
`if(t.outputSchema){…this._cachedToolOutputValidators.set(t.name,e)}`. [S] `201.js:8`, offset
842020 (`cacheToolMetadata`). Thus the check that hid the failure cannot run now. [I]

## Case 5: wrong input

The prompt tells the agent to call `thread-mark` with the mark `later`, which the schema does not
permit.

### Route M

- The SDK does not check the input against the schema. The wrong input reached the Tool host.
  [R] `c5-m.log`: `RECORD {…,"tool":"thread-mark","input":{"mark":"later"},"handling":"wrong-input","ok":false,…}`
- The protocol is `2025-11-25` ([R] the same record), so the endpoint answers with a result that
  has `isError: true`, not with the JSON-RPC error `-32602`.
- **Before the change, the agent did not get the Tool failure.** The MCP client in the SDK checks
  `structuredContent` against the output schema of the Tool, also when the result has `isError`.
  The failure did not match the schema of a success, so the client threw. [R] `c5-m.log`:

  ```text
  SDK UPDATE tool-call-completed {…"toolName":"thread-mark","args":{"mark":"later"}},"result":{"status":"error","error":{"message":"Tool execution error"}}}
  THE FIRST RESULT, as the agent writes it: Error: Tool execution error. MCP error -32602: Structured content does not match the tool's output schema: data must have required property 'thread', data must have required property 'mark', data must have required property 'changed', data must NOT have additional properties, …
  ```

- The check in the bundle: `if(n.structuredContent)try{const e=r(n.structuredContent);if(!e.valid)throw new a.Nh(a.O4.InvalidParams,"Structured content does not match the tool's output schema: …")`.
  It does not read `isError`. [S] `201.js:8`, offset 841032 (`callTool`)
- The SDK has a switch that sends the call with no check, but no code in the bundle turns it on.
  [S] `187.js:1`, offset 589088 (`_toolCallOutputSchemaPassthrough` in `sendToolCall`)
- The agent corrected the call in the same turn, and the Tool ran. It used the schema of the Tool
  list, not the failure. [R] `c5-m.log`: the second record has `"input":{"mark":"wait"},"handling":"ran","ok":true`,
  and the reply has `` `later` is invalid; valid marks are `wait`, `needs-person`, and `none`. ``
- **With text only, the agent gets the failure.** This is the shape that the endpoint sends now.
  [R] `c5-m-text-only.log` (through the proxy, before the change):

  ```text
  "result":{"status":"success","value":{"content":[{"text":{"text":"{\"reason\":\"wrong-input\",\"cause\":\"The input of thread-mark is not valid. Correct each issue and call the Tool again.\",\"reached\":\"The Tool did not run.\",\"issues\":[{\"path\":[\"mark\"],\"message\":\"Expected \\\"wait\\\" | \\\"needs-person\\\" | \\\"none\\\"\"}]}"}}],"isError":true}}
  ```

  The agent wrote the same JSON as the first result, and it corrected the call in the same turn.

- `c5-m` against the changed endpoint: did not run: usage limit of the account.

### Route T

- The SDK does not check the input for a custom tool. The wrong input reached the Tool host
  through the adapter. [R] `c5-t.log`: a record with `"handling":"wrong-input"` and the
  `callId` of the callback.
- The adapter returned the result of the endpoint to the SDK with no change. In this run the
  result had `structuredContent`, and the custom tool had an `outputSchema`. The agent got the
  failure. [R] `c5-t.log` (before the change):
  `"result":{"status":"success","value":{"content":[{"text":{"text":"{\"reason\":\"wrong-input\",…}"}}],"isError":true}}`
- The SDK did not check that result against the output schema of the custom tool.
  [S] `options.d.ts:234-240` [R] `c5-t.log` (before the change). Now no custom tool has an output
  schema.
- Now the callback returns `{ content, isError }`: the text part with the JSON of the failure, and
  `isError: true`. That is the same text as in this run. [S] `harness-process.mjs`
  (`customToolResultOf`). Not run with the Harness: usage limit of the account.
- The agent corrected the call in the same turn. [R] `c5-t.log`: the second record has
  `"handling":"ran"`.
- `c5-t.log` is from an earlier version of the driver: two of its line names differ from the code.
  Its wire lines prove each claim above.

### On each route

- An SDK update never had `structuredContent`, also when the result of the endpoint had it. The
  value of a result had `content` and `isError` only. [R] each log, for example `c1-m.log`. Each
  reply of the agent quoted the text part. Thus no run shows that the agent used
  `structuredContent`, and the change of the endpoint removes nothing that a log shows. [I]

## Case 6: a Tool failure with a reason and a retry time

`fail-with-retry` fails with the reason `rate-limited` and `retryAfterSeconds: 120`.

### Route M

- The Tool ran, and the Tool host recorded the failure. [R] `c6-m.log`:
  `RECORD {…,"tool":"fail-with-retry","input":{},"handling":"ran","ok":false,…}`
- **Before the change, the agent got no reason and no retry time**, for the cause of case 5.
  [R] `c6-m.log`:

  ```text
  "result":{"status":"error","error":{"message":"Tool execution error"}}
  REPLY OF THE AGENT …REASON: Structured content does not match the tool's output schema: data must have required property 'never', data must NOT have additional properties, …
  ```

- **With text only, the agent gets each fact.** This is the shape that the endpoint sends now.
  [R] `c6-m-text-only.log` (through the proxy, before the change):

  ```text
  REASON: rate-limited
  RETRY: 120
  TEXT: {"reason":"rate-limited","cause":"GitHub refused the request: the rate limit of the installation is used up.","reached":"Nothing changed. The pull request has no new comment.","retryAfterSeconds":120}
  ```

- `c6-m` against the changed endpoint: did not run: usage limit of the account.

### Route T

The adapter can give a failed result to the SDK in three shapes. One child ran the three, one turn
each. In each shape the agent wrote the reason `rate-limited` and the retry time 120.
[R] `c6-t.log` (before the change: the first shape also had `structuredContent`)

| Shape that the callback returns                         | The result in the SDK update                                  | The text as the agent writes it              |
| ------------------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------- |
| The result of the endpoint, with `isError: true`        | `"status":"success"`, the text, `"isError":true`              | The JSON of the failure.                     |
| The callback throws an error with the text as a message | `"status":"error","error":{"message":"Tool execution error"}` | `Error: Tool execution error.` and the JSON. |
| The text only, as a string                              | `"status":"success"`, the text, `"isError":false`             | The JSON of the failure.                     |

- The first shape is the correct one: the agent gets the text, and the SDK update keeps
  `isError: true`, so the adapter can show the call as failed. [I]
- When the callback throws, the SDK update loses the text, and only the agent has it. [R] `c6-t.log`

## Case 8: the call id

### Route M

- **The SDK sends no call id.** The `_meta` of each real call has one key, `progressToken`.
  [R] `c8-m.log`:

  ```text
  EACH KEY OF `_meta` IN A REAL CALL OF THE SDK: ["progressToken"] [{"progressToken":2},{"progressToken":3}]
  ```

- The earlier reading said that the SDK sends no `_meta`. That is not exact: it sends `_meta` with
  `progressToken`, and no id of the call.
- `progressToken` is the JSON-RPC id of the request in the MCP session. [S] `201.js:8`, offset
  824753: `const p=this._requestMessageId++`, then `_meta:{…,progressToken:p}`. It starts again in
  each child: the first call of a resumed child also had `progressToken: 2`. [R] `c4-m.log`. Thus
  it is not an id of the call.
- The bundle has code that sends the call id: `_meta:{"cursor.com/run":{bcId:r,toolCallId:t}}`.
  It runs only when the client option `sendsToolCallMeta` is true. The SDK makes the client options
  of an `mcpServers` entry from `mcpAppsUi`, `elicitation` and `skills`, and it does not set
  `sendsToolCallMeta`. [S] `187.js:1`, offsets 588966 (`runMetaOf`), 540382 (`function ek`),
  953802 and 1220909. No type file of the SDK names the option, so no setting turns it on. [S]
- The SDK has an id for each call: the `callId` of the SDK update. It does not reach the endpoint.
  [R] `c8-m.log`: `"sdkCallIds":["call-e022fe67-…-1\nfc_7b5d6c1d-…_0","call-c8d4e239-…-2\nfc_edfd412d-…_0"]`
- With no id, the Tool host cannot drop a repeated call. Two calls of `thread-start` with the same
  input ran two times and started two things. [R] `c8-m.log`: two records with `"handling":"ran"`,
  and `STARTED: thread-1 thread-2`. In this run the agent made the two calls. No run shows that the
  SDK sends one call two times on route M. [I]
- With `onToolApproval`, the handler gets the `toolCallId` of a call before the call. It is the
  same value as the `callId` of the SDK update. [R] `c7-m-approval.log`. The handler is in the
  child, and the request to the endpoint has no key for it, so this does not give the endpoint an
  id. [I]

### Route T

- **The callback gets the id.** `toolCallId` of the callback is the same value as the `callId` of
  the `tool-call-started` update. [R] `c8-t.log`:

  ```text
  THE callId OF THE `tool-call-started` UPDATE: "call-202434cd-18f1-49d2-8b1a-42d7a35b0267-1\nfc_98d92030-1c5f-95b8-a487-38751cd32807_0"
  THE toolCallId OF THE CALLBACK:            "call-202434cd-18f1-49d2-8b1a-42d7a35b0267-1\nfc_98d92030-1c5f-95b8-a487-38751cd32807_0"
  ```

- **The id has a newline character** between its two parts. A key, a log line or an HTTP header
  that holds it must permit that. [R] `c8-t.log`: `"callIdHasANewline":true`
- The adapter sends the id to the endpoint as `_meta["cogwork/callId"]`, and the Tool host reads
  it. [R] `c8-t.log`: `"meta":{"cogwork/callId":"call-202434cd-…_0"},…,"callId":"call-202434cd-…_0","handling":"ran"`
- **The repeated-id drop works.** After the call of the agent, the driver sent the same call again
  in the same MCP session, then from a new MCP session with the same token, then with a different
  id. [R] `c8-t.log`:

  ```text
  THE `started` VALUES: {"first":"thread-1","sameIdSameSession":"thread-1","sameIdNewSession":"thread-1","differentId":"thread-2"}
  CHECK ok     the Tool host handled the calls as ran, repeated, repeated, ran :: ["ran same id","repeated same id","repeated same id","ran other id"]
  ```

- **This log is from before the change of the endpoint.** The `started` values of the three
  scripted calls came from `structuredContent`. The driver now reads them from the text part. The
  handling of each call (`ran`, `repeated`) is a record of the Tool host, and it does not use the
  shape of the result. The scripted checks of the changed endpoint have the same drop with no
  Harness. [R] `../client/out/scripted-checks.log`:
  `PASS a second call with the same call id gets the first result, and the Tool runs one time`
- Case 8 on route M does not use `structuredContent`: the driver reads the `started` values from
  the text of the SDK update. `c8-m.log` is also from before the change.

- The SDK itself can deliver one custom tool call two times with the same `toolCallId` when a run
  resumes from a checkpoint. SDK 1.6.0 joins the two deliveries, so the callback runs one time.
  [S] `custom-tools.d.ts:29-32`. No run shows a second delivery. [R] `c9c-t.log`: one `tool/call`
  request in a call of 330 seconds.
