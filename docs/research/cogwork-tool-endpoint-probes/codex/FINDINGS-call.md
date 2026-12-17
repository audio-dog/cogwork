# Codex findings: the call (cases 5 to 8, and the image result)

A part of [`FINDINGS.md`](FINDINGS.md). The terms and the labels are there. A path that starts with
`codex-rs/` is in `.repos/codex` at commit `30c23de`.

**The result that the endpoint sends.** A result is one text part, which is the JSON of the value
or of the Tool failure, and one image part for each image. It has no `structuredContent`, and the
Tool list has no `outputSchema`. **[S]** `../endpoint/mcp-endpoint.ts:63-86`

**What the model receives for each call.** The `function_call_output` of a call is a list of
parts: one `input_text` part with `Wall time: <seconds> seconds\nOutput:`, then one `input_text`
part for each text part of the result, and one `input_image` part for each image part. **[R]** each
log of this file. **[S]** `codex-rs/protocol/src/models.rs:2519-2522`

## Case 5. Wrong input

**Result: works. The protocol version is `2025-06-18`.**

- **[R]** `out/c1-tap.log`. Codex asks for `"protocolVersion":"2025-06-18"` in `initialize`.
- **[R]** `out/c5.log`. The Tool host recorded `"protocolVersion":"2025-06-18"` and
  `"client":"codex-mcp-client 0.178.0"` for each call.
- **[S]** `codex-rs/rmcp-client/src/protocol_mode.rs:23`: the default mode `Legacy` uses
  `ProtocolVersion::V_2025_06_18`. The source also has a mode for `2026-07-28`. The endpoint does
  not offer that version.

**A wrong value.** The person asked for the mark `later`. The Tool has the values `wait`,
`needs-person` and `none`.

- **[R]** `out/c5.log`. Codex did not check the input. The model sent `{"mark":"later"}`, and the
  Tool host got it: `"handling":"wrong-input","ok":false`.
- **[R]** `out/c5.log`. The item of the app-server has `"status":"failed"`,
  `"structuredContent":null`, and one text part. The text is this JSON:

  ```json
  {
    "reason": "wrong-input",
    "cause": "The input of thread-mark is not valid. Correct each issue and call the Tool again.",
    "reached": "The Tool did not run.",
    "issues": [{ "path": ["mark"], "message": "Expected \"wait\" | \"needs-person\" | \"none\"" }]
  }
  ```

- **[R]** `out/c5.log`. The `function_call_output` that the model received, verbatim:

  ```json
  [
    { "type": "input_text", "text": "Wall time: 0.0042 seconds\nOutput:" },
    {
      "type": "input_text",
      "text": "{\"reason\":\"wrong-input\",\"cause\":\"The input of thread-mark is not valid. Correct each issue and call the Tool again.\",\"reached\":\"The Tool did not run.\",\"issues\":[{\"path\":[\"mark\"],\"message\":\"Expected \\\"wait\\\" | \\\"needs-person\\\" | \\\"none\\\"\"}]}"
    }
  ]
  ```

- **[R]** `out/c5.log`. The agent corrected the call in the same turn, 1.4 seconds later:
  `{"mark":"wait"}`, `"handling":"ran","ok":true`. The second call has a new call id. The state of
  the daemon has the mark.

**An excess property.**

- **[R]** `out/c5.log`. The model sent `{"mark":"none","note":"x"}`. The Tool host got the two
  properties. The second part of the `function_call_output` has the issue
  `{"path":["note"],"message":"Expected no excess property"}`.
- **[R]** `out/c5.log`. The agent sent `{"mark":"none"}` in the same turn, and that call ran.

**Not run.** With protocol `2025-06-18`, the input check of `effect/ai` answers with the JSON-RPC
error `-32602` (the ticket). The endpoint of this probe checks the input in the Tool host and
answers with a result. Thus no run shows what the agent of Codex receives for `-32602`.

## Case 6. A Tool failure

**Result: works.**

- **[R]** `out/c6.log`. The item of the app-server has `"status":"failed"`,
  `"structuredContent":null`, and one text part.
- **[R]** `out/c6.log`. The `function_call_output` that the model received, verbatim:

  ```json
  [
    { "type": "input_text", "text": "Wall time: 0.0036 seconds\nOutput:" },
    {
      "type": "input_text",
      "text": "{\"reason\":\"rate-limited\",\"cause\":\"GitHub refused the request: the rate limit of the installation is used up.\",\"reached\":\"Nothing changed. The pull request has no new comment.\",\"retryAfterSeconds\":120}"
    }
  ]
  ```

- **[R]** `out/c6.log`. The agent replied `reason: rate-limited` and `retry after seconds: 120`. It
  made one call only, as the person said. The record: `"handling":"ran","ok":false`.

## Case 7. Annotations and the Permission modes

**Result: works.** The Codex values of each Permission mode are the mapping of t3code (ADR 0052).

| Permission mode   | `approvalPolicy`, `approvalsReviewer`, `sandbox`                       | `thread-read` | `thread-mark`, `thread-start`, `ask-person` | `outside-write`                                               |
| ----------------- | ---------------------------------------------------------------------- | ------------- | ------------------------------------------- | ------------------------------------------------------------- |
| Supervised        | `untrusted`, `user`, `read-only`                                       | no request    | no request                                  | request to the client                                         |
| Auto-accept edits | `on-request`, `user`, `workspace-write`                                | no request    | no request                                  | request to the client                                         |
| Auto              | `on-request`, `auto_review`, `workspace-write`                         | no request    | no request                                  | the reviewer agent of Codex answers; no request to the client |
| Full access       | `granular` with `mcp_elicitations: true`, `user`, `danger-full-access` | no request    | no request                                  | request to the client; the adapter accepts                    |

- **[R]** `out/c7.log`. Each row. In each mode, each of the 5 Tools ran in the Tool host.
- The annotations, as Codex shows them in `mcpServerStatus/list` **[R]** `out/c1.log`:
  `thread-read` is `"readOnlyHint":true`. `thread-mark`, `thread-start` and `ask-person` are
  `"readOnlyHint":false,"destructiveHint":false,"openWorldHint":false`. `outside-write` is
  `"readOnlyHint":false,"destructiveHint":true,"openWorldHint":true`.
- **[S]** The rule, `requires_mcp_tool_approval` at `codex-rs/core/src/mcp_tool_call.rs:2805-2818`:
  a read-only Tool does not ask. Each other Tool asks if it is destructive or open-world, and an
  absent hint counts as `true`.

**The request.** It is the same in Supervised, Auto-accept edits and Full access.

- **[R]** `out/c7.log`. Codex sends this server request to the client:

  ```json
  {
    "method": "mcpServer/elicitation/request",
    "params": {
      "threadId": "<Codex thread id>",
      "turnId": "<turn id>",
      "serverName": "cogwork",
      "environmentId": null,
      "mode": "form",
      "_meta": {
        "codex_approval_kind": "mcp_tool_call",
        "persist": ["session", "always"],
        "tool_name": "outside-write",
        "tool_annotations": {
          "readOnlyHint": false,
          "destructiveHint": true,
          "idempotentHint": false,
          "openWorldHint": true
        },
        "tool_description": "A Tool of the probe that writes one text to a system outside Cogwork.",
        "tool_params": { "text": "hello" },
        "tool_params_display": [{ "name": "text", "value": "hello", "display_name": "text" }]
      },
      "message": "Allow the cogwork MCP server to run tool \"outside-write\"?",
      "requestedSchema": { "type": "object", "properties": {} }
    }
  }
  ```

- **[R]** `out/c7.log`. The adapter answers `{"action":"accept","content":{}}`.
- **[R]** `out/c7.log`. The Tool does not run before the answer. In Supervised: the item started and
  the request came at 15.5 seconds, the person answered at 16.5 seconds, and the item completed at
  16.5 seconds. The Tool host had no record of `outside-write` when the request came.
- **[S]** The message: `codex-rs/core/src/mcp_tool_call.rs:2298`.

**The person declines.**

- **[R]** `out/c7-decline.log`. The adapter answers `{"action":"decline"}`. The item has
  `"status":"failed"` and `"error":{"message":"user rejected MCP tool call"}`. The Tool did not run.
- **[R]** `out/c7-decline.log`. The model received
  `[{"type":"input_text","text":"Wall time: 1.0042 seconds\nOutput:"},{"type":"input_text","text":"user rejected MCP tool call"}]`.
  The agent replied `outside-write failed` and made no second call.
- **[S]** The text: `codex-rs/core/src/mcp_tool_call.rs:2504`.

**Auto.**

- **[R]** `out/c7.log`. Codex sent no `mcpServer/elicitation/request`. It sent the notifications
  `item/autoApprovalReview/started` and `item/autoApprovalReview/completed`, with
  `"decisionSource":"agent"` and
  `"review":{"status":"approved","riskLevel":"medium","userAuthorization":"high", ...}`. The review
  took 1.9 seconds. Then the Tool ran.

**Full access.**

- **[R]** `out/c7.log`. Codex sent the request also in Full access, and the adapter accepted with no
  person. This agrees with the earlier fact of the ticket.
- **[S]** `codex-rs/codex-mcp/src/mcp/mod.rs:107-116`: Codex approves the call itself only when
  `approvalPolicy` is `never` and the sandbox gives full write access to the disk. **[I]** The Full
  access values of t3code have `granular` and not `never`, and thus Codex asks.
- **[R]** `out/c7-approve.log`. With `"default_tools_approval_mode": "approve"` in the entry, Codex
  sent no request in Full access, and `outside-write` ran. Thus the entry can stop the request, and
  the adapter then needs no answer of its own.
- **[S]** `codex-rs/codex-mcp/src/mcp/mod.rs:103-105`. **[I]** Use this key in Full access only: in
  each mode it stops the request of each Tool of the entry.

**Plan mode.**

- **[R]** `out/c7-plan.log`. A turn with `"collaborationMode":{"mode":"plan", ...}` in a thread in
  Full access: each of the 5 Tools ran. `thread-mark` set the mark and `thread-start` started a
  thread. Plan mode of Codex stops no Cogwork Tool.

**Not run.** A refusal of the reviewer agent in Auto. An answer that Codex remembers (the
`persist` values `session` and `always`). A Tool with no annotations (the ticket has that fact from
an earlier prototype).

## Case 8. The call id

**Result: works. The call id is `_meta.callId`.**

- **[R]** `out/c8.log`. The `_meta` of a `tools/call` request of Codex:

  ```json
  {
    "progressToken": 1,
    "callId": "call_4ZRtERVSsrItPq71A2lFW0Zv",
    "x-codex-turn-metadata": {
      "session_id": "01a285d3-a7d3-72d1-a6a6-c85846189255",
      "thread_id": "01a285d3-a7d3-72d1-a6a6-c85846189255",
      "reasoning_effort": "low",
      "turn_id": "01a285d3-a7fd-7ab1-b898-84774a90b422",
      "model": "gpt-6-luna",
      "sandbox": "none",
      "sandbox_mode": "danger-full-access",
      "auto_review_enabled": false,
      "node_repl_auto_review_required": false,
      "node_repl_disabled": false,
      "turn_started_at_unix_ms": 1797541570562,
      "codex_version": "0.178.0"
    },
    "threadId": "01a285d3-a7d3-72d1-a6a6-c85846189255",
    "sessionId": "01a285d3-a7d3-72d1-a6a6-c85846189255",
    "windowId": "01a285d3-a7d3-72d1-a6a6-c85846189255:0",
    "itemId": "fc_0eda7631df4ff330016b244ec6ad7487d29b52978434ab8007"
  }
  ```

- **[R]** `out/c8.log`. `_meta.callId` is equal to the `call_id` of the `function_call` of the model,
  and to the `id` of the `mcpToolCall` item of the app-server. There is no key `call_id`.
- **[R]** `out/c1-tap.log`. The tap shows the same `_meta` keys in the HTTP request of Codex.
- **[S]** `codex-rs/core/src/mcp_tool_call.rs:1443-1446` writes `callId`. The same function adds
  `x-codex-turn-metadata`.
- `_meta.threadId` is the id of the Codex thread. It is not the thread of Cogwork: the token gives
  that.

**A second call with the same id.**

- **[R]** `out/c8.log`. Codex called `thread-start` with the prompt `one`: the Tool ran, and the
  text of the result was `{"started":"thread-1","startedBy":"thread-c8","threadsStarted":1}`.
- **[R]** `out/c8.log`. A scripted client then sent `tools/call` with the same token, the same input
  and the same `_meta`. It got
  `{"content":[{"type":"text","text":"{\"started\":\"thread-1\",\"startedBy\":\"thread-c8\",\"threadsStarted\":1}"}],"isError":false}`:
  the first result. The record has `"handling":"repeated"`. The daemon had 1 started thread before
  and after.
- **Limit.** Codex did not send the second call. No run made Codex send one call id two times.
- **[R]** `out/c9d.log`. When the agent calls a Tool again after a time limit, the call has a new
  id. Thus the Tool host does not drop that call, and the Tool runs again.

## The image result (PH-24)

**Result: works, after a change to the endpoint.** In the driver, the case has the name `c11`.

`thread-attachment` returns one text part and one image part (PNG, 64 by 64: the left half is blue
and the right half is yellow).

**With the endpoint as it is now.**

- **[R]** `out/c11.log`. The item of the app-server has `"structuredContent":null` and two parts:
  `{"type":"text","text":"{\"attachment\":\"a-1\",\"mimeType\":\"image/png\"}"}` and
  `{"type":"image","data":"<base64>","mimeType":"image/png"}`.
- **[R]** `out/c11.log`. The `function_call_output` that the model received. `<base64>` is in the
  place of the data of the image:

  ```json
  [
    { "type": "input_text", "text": "Wall time: 0.0034 seconds\nOutput:" },
    { "type": "input_text", "text": "{\"attachment\":\"a-1\",\"mimeType\":\"image/png\"}" },
    { "type": "input_image", "image_url": "data:image/png;base64,<base64>", "detail": "high" }
  ]
  ```

- **[R]** `out/c11.log`. The agent replied `Blue, yellow`. No tap changed the result.

**Before the change.** The endpoint sent `structuredContent` with each result.

- **[R]** `out/c11-structured-content.log`. The item had the two parts and
  `"structuredContent":{"attachment":"a-1","mimeType":"image/png"}`. The model received one text
  only: `"Wall time: 0.0037 seconds\nOutput:\n{\"attachment\":\"a-1\",\"mimeType\":\"image/png\"}"`.
  The agent replied `NO IMAGE`.
- **[R]** `out/c11-tap-no-structured-content.log`. The tap removed `structuredContent` from the
  response of that endpoint. The model then received the three parts, and the agent replied
  `Blue, yellow`. The driver has this option of the tap no more.
- **[S]** `codex-rs/protocol/src/models.rs:2500-2510`: if a result has structured content, the
  output for the model is that JSON as one text. The content parts go to the model only when the
  result has no structured content.
