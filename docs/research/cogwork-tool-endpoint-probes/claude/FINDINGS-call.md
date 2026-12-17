# Claude Code: the call (cases 5 to 9, and the image result)

This file is a part of [`FINDINGS.md`](FINDINGS.md). Read the terms and the state of the note there
first. Each **[R]** in this file is a host call. No agent call ran.

`sdk.d.ts` is `node_modules/@anthropic-ai/claude-agent-sdk/sdk.d.ts` of version 0.3.347.

- **[S]** `sdk.d.ts:5421`. For a host call, "Result content passes through the same processing as
  model-turn MCP calls". So the content of a host call is the content that Claude Code makes for the
  model. It is not proof of what the agent does with it.
- **[S]** `../endpoint/mcp-endpoint.ts:76-86`. The endpoint sends text only: a result is one text
  part with the JSON of the value or of the Tool failure, and one image part for each image. It has
  no `structuredContent`, and the Tool list has no `outputSchema`. The reason is in the other two
  Harnesses: `@cursor/sdk` replaces a Tool failure that has structured content with its own schema
  error, and Codex gives the model the structured content only, so an image is lost.

## Case 5: wrong input

**Result: the wire part passed. What the agent receives, and its corrected call, did not run.**

- **[R]** `out/C5.log`. Claude Code sent each of four wrong host calls to the endpoint. It did not
  check the input against the JSON Schema of the Tool. The Tool host recorded
  `"handling":"wrong-input"` for each one, and no call set a mark.
- **[R]** `out/C5.log`. The protocol version is `2025-11-25`. Wrong input comes back as a result
  with `isError: true`, not as a JSON-RPC error. For `thread-mark` with `{"mark":"later"}`, the
  full result that Claude Code got (with `soft_error_result`) is:

  ```json
  {
    "content": [
      {
        "type": "text",
        "text": "{\"reason\":\"wrong-input\",\"cause\":\"The input of thread-mark is not valid. Correct each issue and call the Tool again.\",\"reached\":\"The Tool did not run.\",\"issues\":[{\"path\":[\"mark\"],\"message\":\"Expected \\\"wait\\\" | \\\"needs-person\\\" | \\\"none\\\"\"}]}"
      }
    ],
    "isError": true
  }
  ```

- **[R]** `out/C5.log`. The other issues, in the JSON of the text part:
  - An excess property (`{"mark":"wait","extra":1}`):
    `{"path":["extra"],"message":"Expected no excess property"}`.
  - No `mark` (`{}`): `{"path":["mark"],"message":"Missing key"}`.
- **[R]** `out/C5.log`. With no `soft_error_result`, the host call fails, and the error text is the
  text part of the result.
- **[S]** `../endpoint/cogwork-tool.ts:82-91` and `:109-110`. The Tool host decodes the input and
  makes this result. `effect/ai` does not check the input, because the endpoint gives it a JSON
  Schema and no Effect schema (`../endpoint/mcp-endpoint.ts:63-74`).
- **[I]** The agent receives a tool result with `is_error: true` and this text.

**Missing.** The tool result that the agent receives. If Claude Code checks the input of an agent
call before it sends it. If the agent corrects the call in the same turn. The driver has the turn
for this (`cases-call.mjs:66-99`).

## Case 6: a Tool failure

**Result: the wire part passed. What the agent receives did not run.**

- **[R]** `out/C6.log`. `fail-with-retry` gives Claude Code a result with `isError: true` and one
  text part (with `soft_error_result`). The result has no other member. The text is:

  ```json
  {
    "reason": "rate-limited",
    "cause": "GitHub refused the request: the rate limit of the installation is used up.",
    "reached": "Nothing changed. The pull request has no new comment.",
    "retryAfterSeconds": 120
  }
  ```

- **[R]** `out/C6.log`. With no `soft_error_result`, the host call fails with that text. The Tool
  host recorded `"handling":"ran","ok":false` for each call.
- **[R]** `out/C1.log`. For a call that passes, the content of a host call is one text part with
  the JSON of the value:
  `{"content":[{"type":"text","text":"{\"thread\":\"t-1\",\"title\":\"The title of t-1\",\"calledBy\":\"c1-thread (claude)\"}"}]}`.
- **[I]** The agent receives a tool result with `is_error: true` and the text above. The reason and
  the retry time are in the text only, so the agent must read them from the JSON.

**Missing.** The tool result that the agent receives. If the agent reads the reason and the retry
time, and if it stops after one call.

## Case 7: the approval request in each mode

**Result: passed for host calls with `check_permissions` in the four Permission modes. Plan mode
refuses each Tool that does not only read. No agent call ran in a mode.**

- **[S]** `sdk.d.ts:5451`. With `check_permissions`, Claude Code decides a host call "as the model's
  own call to this tool is": the permission rules, the mode, and the hooks. "An ask reaches the host
  as a can_use_tool control request; where no host can answer, and in dontAsk or plan mode, it is
  refused."
- **[R]** `out/C7.log`. Each process called `thread-read` (only reads), `thread-mark` (sets a state)
  and `outside-write` (destructive and open-world). The init frame of each process names its mode.

  | Mode of ADR 0052 (Claude Code)    | `allowedTools`              | Approval requests         | Tools that ran |
  | --------------------------------- | --------------------------- | ------------------------- | -------------- |
  | Supervised (`default`)            | `mcp__cogwork`              | 0                         | 3 of 3         |
  | Auto-accept edits (`acceptEdits`) | `mcp__cogwork`              | 0                         | 3 of 3         |
  | Auto (`auto`)                     | `mcp__cogwork`              | 0                         | 3 of 3         |
  | Full access (`bypassPermissions`) | `mcp__cogwork`              | 0                         | 3 of 3         |
  | Supervised, the answer "allow"    | none                        | 3, also for `thread-read` | 3 of 3         |
  | Supervised, the answer "deny"     | none                        | 3                         | 0              |
  | Supervised                        | `mcp__cogwork__*`           | 0                         | 3 of 3         |
  | Supervised                        | `mcp__cogwork__thread-read` | 2 (not for `thread-read`) | 1              |

- **[R]** `out/C7.log`. With no allow rule, Claude Code asks for a Tool with `readOnlyHint: true`
  also. The annotations do not stop the request in the mode `default`.
- **[R]** `out/C7.log`. A request comes to the `canUseTool` callback of the SDK with the name
  `mcp__cogwork__<tool>`, the input, and a `toolUseID`. After the answer "deny", the host call fails
  with `The tool did not run: ` and the message of the callback.
- **[R]** (on the standard error of the driver, in no log) The SDK prints this warning: "canUseTool will not be invoked for:
  mcp__cogwork. Bare allowedTools entries auto-approve the whole tool before the callback is
  consulted."
- **[D]** [Permissions](https://code.claude.com/docs/en/permissions): "`mcp__puppeteer` matches any
  tool provided by the `puppeteer` server", and `mcp__puppeteer__*` "also matches all tools".
- **[D]** [Permission modes](https://code.claude.com/docs/en/permission-modes), "How the classifier
  evaluates actions": in the mode `auto`, "Actions matching your allow, ask, or deny rules resolve
  immediately", before the classifier.

### Plan mode

Plan mode is not one of the four Permission modes of ADR 0052. The driver tested it because Claude
Code can be in it.

- **[R]** `out/C7.log`. In plan mode with the rule `mcp__cogwork`, no approval request came. Each
  Tool with `readOnlyHint: true` ran (`thread-read`, `thread-attachment`, `wait-seconds`,
  `fail-with-retry`). Claude Code refused each Tool with `readOnlyHint: false` (`thread-mark`,
  `thread-start`, `outside-write`), and the call did not get to the endpoint. The text is:

  ```text
  The tool did not run: Permission for this tool use was denied: it requires interactive approval, and permission prompts are not available in this session. The action was NOT performed. Do not claim it succeeded, and do not retry it in this session — report the limitation to the user, or suggest an alternative. What was requested: Cannot call mcp__cogwork__thread-mark while in plan mode.
  ```

- **[R]** `out/C7.log`. Three more ways did not change this: one allow rule for each Tool;
  `tools: [{ name, permission_policy: "always_allow" }]` in the entry; and a `PreToolUse` hook that
  answers "allow" (Claude Code called the hook for each of the seven Tools).
- **[D]** [Permissions](https://code.claude.com/docs/en/permissions), "Hook approvals in plan mode":
  the "allow" of a hook "has no effect on a file edit or another call that isn't read-only".
- **[I]** In plan mode an allow rule does not permit a Tool that is not read-only, so Claude Code
  must ask. A host call cannot ask in plan mode (`sdk.d.ts:5451`), so it is refused. An agent call
  can get an approval request in the place of the refusal. That did not run.

**Missing.** An agent call in each mode. The classifier of the mode `auto` for an agent call. What
an agent call of `thread-mark` does in plan mode: a refusal, or an approval request.

## Case 8: the call id

**Result: the key is in a host call with `check_permissions`, and the Tool host dropped a repeated
call. The `_meta` of an agent call was not captured.**

- **[R]** `out/C8.log`. The `_meta` of the `tools/call` request of a host call with
  `check_permissions`:

  ```json
  { "progressToken": 2, "claudecode/toolUseId": "toolu_mcp_call_9218d889476e4a7989f2a388fe320e9e" }
  ```

  The Tool host read `claudecode/toolUseId` as the call id (`../endpoint/tool-host.ts:79-87`).

- **[R]** `out/C8.log`. A host call with no `check_permissions` has `{"progressToken":3}` only: no
  call id. Then the Tool host does not drop a repeated call (`../endpoint/tool-host.ts:180`).
- **[R]** `out/C7.log`. The `toolUseID` of an approval request is the same kind of id
  (`toolu_mcp_call_…`).
- **[R]** `out/C8.log`. A scripted client sent `thread-start` a second time with the token of the
  process and the same `_meta`. It got the first result: the text part has `"started":"thread-1"`. `state.started`
  did not grow. The Tool host recorded the second call with `"handling":"repeated"`.
- **[R]** `out/C8.log`. The next host call of `thread-start` has a new call id
  (`toolu_mcp_call_d277…`) and started `thread-2`.
- **[S]** The binary of Claude Code 2.1.351 has the string `claudecode/toolUseId`. The code is
  compiled, so the line that sets it for an agent call cannot be read.
- **[I]** For an agent call, the value is the id of the `tool_use` part of the model. The driver has
  the check for this (`cases-call.mjs:170-175`).

**Missing.** The `_meta` of an agent call, and that its id is the id of the `tool_use` part.

## Case 9: time

**Result: 10 seconds passed. With no `timeout` key, Claude Code stops a host call after 60 seconds
on this endpoint. With `timeout: 600000`, a host call of 330 seconds passed. No agent call ran.**

- **[R]** `out/C9.log`. A host call of `wait-seconds` with 10 seconds ran (`"millis":10008`).
- **[R]** `out/C9.log`. With no `timeout` key in the entry, two host calls of 330 seconds each
  stopped after 60 seconds, with this text:

  ```text
  The operation timed out.
  ```

  The debug line of the HTTP transport of that process has `"timeoutMs":60000`. The line of the
  process with `"timeout":600000` in its entry has `"timeoutMs":600000`.

- **[D]** [MCP](https://code.claude.com/docs/en/mcp), "Time limits on MCP tool calls": "To give an
  HTTP, SSE, or claude.ai connector server more than the default 60 seconds to start responding to
  each request, set `MCP_TIMEOUT` or the server's `timeout` field above `60000`."
- **[R]** `out/C1.log`, the lines `TAP`. The endpoint answers `tools/call` with one
  `application/json` response when the Tool ends. It sends no byte before that. So each Cogwork
  Tool call of more than 60 seconds stops when the entry has no `timeout` key.
- **[D]** The same section: an HTTP server call "with no response or progress fails after … five
  minutes", and "If you set a longer `timeout` on a server, its calls can stay idle that long." This
  is the limit of 300 seconds that the ticket names. This endpoint does not get to it: the limit of
  60 seconds comes first.
- **[R]** `out/C9.log`. With `"timeout":600000` in the entry, the host call of 330 seconds ran:
  the answer came after 330 seconds with `{"waited":330}`.
- **[S]** `.repos/t3code/apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts:3060-3061`.
  t3code sets `timeout` to 65 minutes: "request_secret can wait an hour; exceed Claude's default 60 s
  timeout."
- **[R]** `out/C9.log`. After Claude Code stopped the call, the Tool did not run to its end: 340
  seconds after the start, the Tool host has no record of the call of 330 seconds. The endpoint
  interrupts the Tool when the HTTP request ends.
- **[S]** `../endpoint/tool-host.ts:170-172`. On that interrupt, the Tool host forgets the call id.
  A later call with the same id runs the Tool again.
- **[R]** `out/C9.log`. After the stop, the next host call of each process ran (1 second). The call
  that stopped left no record, so its call id is not known, and the two ids cannot be compared.
- **[D]** [MCP](https://code.claude.com/docs/en/mcp), "Automatic backgrounding of long tool calls":
  "An MCP tool call in the main conversation that runs past two minutes moves to a background task.
  Claude keeps working and gets the result when the call ends." A host call does not do this. It did
  not run for an agent call.

**Missing.** An agent call of 330 seconds, with and with no `timeout` key. What the agent does when
the call moves to the background after two minutes. What the agent does after a limit, and if its
next call has a new id. The driver has the turn for this (`cases-time.mjs:11-39`).

## The image result (PH-24)

**Result: Claude Code makes an image part for the model from the result of the Tool. The agent did
not see it.**

- **[R]** `out/C11.log`. `thread-attachment` returns one text part and one image part (a PNG of 64
  by 64 pixels). The content of the host call has three parts, in this sequence:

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

- **[R]** `out/C11.log`. The image part has the shape of the Messages API. Its data has 184
  characters, as the PNG of the endpoint has (`../endpoint/probe-tools.ts:69-70`). Claude Code also
  writes the image to a file below `~/.claude/projects/` and names the path in a text part of its
  own.
- **[R]** `out/C11.log`. With the text-only result of the endpoint, the image part is there. The
  result with structured content gave the same three parts in a different sequence (the image
  first).
- **[D]** [MCP](https://code.claude.com/docs/en/mcp), "Images in tool results": "When an MCP tool
  returns a PNG, JPEG, GIF, or WebP image, Claude sees the image inline in the conversation", and
  "Claude Code also saves the original bytes to a file in the session's `tool-results` directory".
- **[R]** `out/C7.log`. `thread-attachment` runs in plan mode: it has `readOnlyHint: true`.

**Missing.** The agent names the two colours of the image (blue on the left, yellow on the right).
The model `haiku` must be able to read an image for this; if it cannot, use a larger model.
