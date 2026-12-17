# Claude Code: the call (cases 5, 6, 8 and 9, and the image result)

This file is a part of [`FINDINGS.md`](FINDINGS.md). Read the terms and the state of the note there
first. Each **[R]** names its log in `out/`. The logs are from runs with agent calls. Case 7 is in
[`FINDINGS-permission.md`](FINDINGS-permission.md).

`sdk.d.ts` is `node_modules/@anthropic-ai/claude-agent-sdk/sdk.d.ts` of version 0.3.347.

- **[S]** `../endpoint/mcp-endpoint.ts:76-86`. The endpoint sends text only: a result is one text
  part with the JSON of the value or of the Tool failure, and one image part for each image. It has
  no `structuredContent`, and the Tool list has no `outputSchema`. The reason is in the other two
  Harnesses: `@cursor/sdk` replaces a Tool failure that has structured content with its own schema
  error, and Codex gives the model the structured content only, so an image is lost.
- **[R]** `C1.log`, `C5.log`. The shape of the tool result that the agent receives:
  - A call that passes: `"content":[{"type":"text","text":"<JSON of the value>"}]`.
  - A call that fails: `"content":"<JSON of the Tool failure>","is_error":true`. The content is one
    string, not a list of parts.

## Case 5: wrong input

**Result: passed with agent calls. A number input passes after a change of the endpoint.**

- **[R]** `C5.log`. Claude Code does not check the input of an agent call against the JSON Schema
  of the Tool. The call with `{"mark":"later"}` got to the Tool host (`"handling":"wrong-input"`).
- **[R]** `C5.log`. The protocol version is `2025-11-25`. Wrong input comes back as a result, not
  as a JSON-RPC error. The agent received this tool result:

  ```json
  {
    "type": "tool_result",
    "is_error": true,
    "content": "{\"reason\":\"wrong-input\",\"cause\":\"The input of thread-mark is not valid. Correct each issue and call the Tool again.\",\"reached\":\"The Tool did not run.\",\"issues\":[{\"path\":[\"mark\"],\"message\":\"Expected \\\"wait\\\" | \\\"needs-person\\\" | \\\"none\\\"\"}]}"
  }
  ```

- **[R]** `C5.log`. The agent corrected the call in the same turn. The turn has two calls of
  `thread-mark`: `{"mark":"later"}`, then `{"mark":"wait"}`, and the second call ran. This passed
  in 3 of 3 runs. The prompt says which mark is correct ("this thread waits for background work").
- **[R]** `C5-ambiguous.log`. With a prompt that gives the wrong value only, the agent did not
  guess in 1 of 2 runs. It ended the turn and asked the person: "Which should I use: `wait`,
  `needs-person`, or `none`?" In the other run it sent `wait`.
- **[R]** `C5.log`. An excess property (`{"mark":"none","extra":1}`) gave the issue
  `{"path":["extra"],"message":"Expected no excess property"}`. The agent removed the property and
  called again in the same turn, and that call ran.
- **[R]** `C5.log`. A host call with `{}` gives `{"path":["mark"],"message":"Missing key"}`.
- **[S]** `../endpoint/cogwork-tool.ts:82-91` and `:109-110`. The Tool host decodes the input and
  makes this result. `effect/ai` does not check the input, because the endpoint gives it a JSON
  Schema and no Effect schema (`../endpoint/mcp-endpoint.ts:63-74`).

### A number input (the endpoint changed for this)

**Rule for the build: a number input of a Cogwork Tool must be a finite number in the schema
(`Schema.Finite`). The JSON Schema of `Schema.Number` has a string form, and the Claude agent then
sends a string.**

- **Before** — **[R]** `C5-number-as-string.log`. The input of `wait-seconds` was `Schema.Number`.
  The person asked for `{"seconds":1}`, and the `tool_use` part of the model had
  `{"seconds":"1"}`: a string. The Tool host refused it with the issue
  `Expected "Infinity" | "-Infinity" | "NaN"`. This was the same with tool search and with
  `alwaysLoad: true`.
- **[R]** (runs before the change; only `C5-number-as-string.log` is kept) 10 of 10 agent calls
  sent a string: for `0`, `1` and `10`, in the cases C5, C7 and `concurrent`. A sentence in the
  prompt ("Send each number as a JSON number, not as a string") and one run with `MODEL=sonnet` did
  not change it. The agent did not correct the call: the failure text names three strings only.
- **[R]** (by hand, in no log) `tools/list` gave this schema for `seconds`:
  `{"anyOf":[{"type":"number"},{"type":"string","enum":["Infinity","-Infinity","NaN"]}]}`.
- **After** — **[S]** `../endpoint/probe-tools.ts:154`. The input is `Schema.Finite` with a range
  check. The Tool list has `"seconds":{"type":"number","minimum":0,"maximum":900}`.
- **[R]** `C5.log`. The agent call arrives as `{"seconds":1}`, a JSON number, and the Tool runs,
  with tool search and with `alwaysLoad: true`. The check ran 3 times: 6 of 6 calls sent a number.
- **[R]** `C7.log`, `C9.log`, `C10.log`, `concurrent.log`. Each other agent call of `wait-seconds`
  sent a number also (`0`, `1`, `10`, `60`, `330`): 12 of 12 calls. With the case C5 that is 18 of 18.
- **[I]** The string member of the `anyOf` was the cause: the schema is the only thing that
  changed between the two results.

**Missing.** Nothing for one Harness.

## Case 6: a Tool failure

**Result: passed with an agent call.**

- **[R]** `C6.log`. The agent called `fail-with-retry` one time and received this tool result:

  ```json
  {
    "type": "tool_result",
    "is_error": true,
    "content": "{\"reason\":\"rate-limited\",\"cause\":\"GitHub refused the request: the rate limit of the installation is used up.\",\"reached\":\"Nothing changed. The pull request has no new comment.\",\"retryAfterSeconds\":120}"
  }
  ```

- **[R]** `C6.log`. The agent read the reason and the retry time from the JSON text. Its reply is
  `REASON=rate-limited RETRY=120`. It did not call the Tool a second time.
- **[R]** `C6.log`. The same result with a host call and `soft_error_result`:
  `{"content":[{"type":"text","text":"<the same JSON>"}],"isError":true}`, with no other member.

**Missing.** Nothing for one Harness.

## Case 8: the call id

**Result: passed with agent calls.**

- **[R]** `C8.log`. The `_meta` of the `tools/call` request of an agent call:

  ```json
  { "progressToken": 2, "claudecode/toolUseId": "toolu_011puQfcMtUAfgv1wxMDuuap" }
  ```

- **[R]** `C8.log`. `_meta["claudecode/toolUseId"]` is equal to the id of the `tool_use` part of the
  model for `mcp__cogwork__thread-start`. It is not the id of the `ToolSearch` call before it.
  The Tool host reads it as the call id (`../endpoint/tool-host.ts:79-87`).
- **[R]** Each of the 76 records of an agent call in the logs has this key. The 14 records with no
  key are host calls of the case C5 and of the case C6.
- **[R]** `C8.log`. A scripted client sent `thread-start` a second time with the token of the
  process and the same `_meta`. It got the first result: the text part has `"started":"thread-1"`.
  `state.started` did not grow. The Tool host recorded the second call with `"handling":"repeated"`.
- **[R]** `C8.log`. The next agent call of `thread-start` has a new call id
  (`toolu_01NnQQyUrRgeCu25VFLaqtnJ`) and started `thread-2`.
- **[R]** `C7.log`. The `toolUseID` of an approval request is the same id as the `tool_use` part.
- A host call is different: it has the key only with `check_permissions`, and the id is
  `toolu_mcp_call_…` (the runs before, in no log now). The adapter makes no host call.

**Missing.** Nothing for one Harness. Claude Code did not send a call a second time by itself in
any run, so the drop of a repeated call ran with the scripted client only.

## Case 9: time

**Result: passed with agent calls. With no `timeout` key the limit is 60 seconds, not 300.**

The long call is `wait-seconds`. A Claude thread gets no `ask-person`.

- **[R]** `C9.log`. An agent call of 10 seconds ran: the result is `{"waited":10}`, and the Tool
  host recorded `"millis":10001`.
- **[R]** `C9.log`. With no `timeout` key in the entry, Claude Code stopped the agent call of 330
  seconds after 60 seconds. The agent received this tool result:

  ```json
  { "type": "tool_result", "content": "The operation timed out.", "is_error": true }
  ```

  The debug line of the HTTP transport of that process has `"timeoutMs":60000`.

- **[R]** `C9.log`. After the limit, the agent called `wait-seconds` again with 1 second, as the
  prompt said. That call has a new call id (`toolu_013ihS…`, the first was `toolu_01FfSa…`) and it
  ran. The agent then told the person: the first call "failed. The error text was:
  `The operation timed out.` I did not retry it with 330."
- **[R]** `C9.log`. The Tool did not run to its end after the stop: 340 seconds after the start,
  the Tool host has no record of the call of 330 seconds. The endpoint interrupts the Tool when the
  HTTP request ends. **[S]** `../endpoint/tool-host.ts:170-172`: on that interrupt, the Tool host
  forgets the call id.
- **[D]** [MCP](https://code.claude.com/docs/en/mcp), "Time limits on MCP tool calls": "To give an
  HTTP, SSE, or claude.ai connector server more than the default 60 seconds to start responding to
  each request, set `MCP_TIMEOUT` or the server's `timeout` field above `60000`." The endpoint
  answers `tools/call` with one `application/json` response when the Tool ends (`C1.log`, the lines
  `TAP`), so it does not start a response before that.
- **[D]** The same section: an HTTP call "with no response or progress fails after … five minutes".
  This is the limit of 300 seconds that the ticket names. This endpoint does not get to it.
- **[R]** `C9.log`. With `"timeout":600000` in the entry (`"timeoutMs":600000` in the debug line),
  the agent call of 330 seconds ran. The tool result came 330 seconds after the `tool_use` part, in
  the same turn, and the Tool host recorded `"millis":330003`. The agent replied `DONE`.
- **[R]** `C9.log`. The call did not move to the background. In the 330 seconds the SDK sent one
  `tool_progress` frame each 30 seconds (`"heartbeat":true`, `"elapsed_time_seconds":30` to `330`),
  and no frame of the agent.
- **[D]** "Automatic backgrounding of long tool calls": "An MCP tool call in the main conversation
  that runs past two minutes moves to a background task." **[I]** This is not true for a process
  that the Claude Agent SDK starts, as the driver does.
- **[S]** `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts:3060-3061`.
  t3code sets `timeout` to 65 minutes: "request_secret can wait an hour; exceed Claude's default 60 s
  timeout."

**Missing.** A call of more than 600 seconds. What the agent does when a call with the `timeout`
key gets to that limit.

## The image result (PH-24)

**Result: passed. The agent named the two colours.**

- **[R]** `C11.log`. `thread-attachment` returns one text part and one image part (a PNG of 64 by
  64 pixels). The agent received a tool result with three parts, in this sequence:

  ```json
  [
    { "type": "text", "text": "{\"attachment\":\"a-1\",\"mimeType\":\"image/png\"}" },
    {
      "type": "image",
      "source": { "type": "base64", "media_type": "image/png", "data": "<184 base64 characters>" }
    },
    {
      "type": "text",
      "text": "[Image: source: <home>/.claude/projects/<project>/<session>/tool-results/mcp-cogwork-blob-<number>.png]"
    }
  ]
  ```

- **[R]** `C11.log`. Asked for the two colours, the left half first, the agent replied
  `Blue, then yellow.` No text of the result names a colour, so the agent read the image. The model
  is `haiku`.
- **[R]** `C11.log`. The data of the image part has 184 characters, as the PNG of the endpoint has
  (`../endpoint/probe-tools.ts:69-70`). Claude Code also writes the image to a file below
  `~/.claude/projects/` and names the path in a text part of its own.
- **[D]** [MCP](https://code.claude.com/docs/en/mcp), "Images in tool results": "Claude sees the
  image inline in the conversation", and "Claude Code also saves the original bytes to a file in
  the session's `tool-results` directory".
- **[R]** `C7.log`. `thread-attachment` runs in plan mode with no approval request.

**Missing.** A large image, and an image type that is not PNG.
