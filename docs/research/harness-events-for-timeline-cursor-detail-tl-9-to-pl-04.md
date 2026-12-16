# The Harness events that the timeline needs: Cursor, detail for TL-9 to PL-04

Part of [the Cursor part](./harness-events-for-timeline-cursor.md) of [the Harness events that the timeline needs](./harness-events-for-timeline.md). That part has the labels, the terms, the versions, and the short names of the sources that this file uses.

## Detail for each feature

### TL-9: a sent message and a steer

- **The steer answer** is a `SteerAckOutcome` (`SDK/run.d.ts:9-28`). It has three forms:
  `"complete_delivered"`, `"revert_to_followup"`, and `{ outcome: "queued"; run?: Run }`.
  - `complete_delivered`: "the turn has it". Seen in each real steer, after 161 to 240 ms
    [R, `sdk-latest-steer.log:174-179`; the note `cursor-sdk-live-turn-child-process.md`].
  - `revert_to_followup`: the caller sends the text as the next turn. Not seen in a real run.
  - `{ outcome: "queued" }`: the service made a follow-up run of the text. Not seen in a real run.
  - The service has a fourth value, `confirm_steering`: "the server admitted the injection but the
    turn has not appended it yet". `run.steer()` does not give it. It stays pending until a final
    value comes.
- `Run.steer` is optional in the type (`SDK/run.d.ts:71`). It was there in each real run
  [R, `hasSteer` in the logs].
- **The event in the stream** is `user-message-appended` (see TL-1). Not verified: which comes first,
  the answer `complete_delivered` or the update.
- **"Steer - waiting to be read"** is the time between the send of the steer and one of these two
  signals. The receipt `{"inputId":"in-steer","status":"accepted"}` in the log
  (`sdk-latest-steer.log:4`) is from the session of `@tanstack/ai-harness`, not from Cursor.
- A steer is text only (`steer?(text: string)`). t3code declares
  `activeSteeringAcceptsAttachments: false` (`T3/adapter.ts:115`).

### TL-10: a Cogwork Tool in the stream

The two routes give the same update form: a `toolCall` of the type `mcp` [R].

- **A custom tool.** `tool-call-started` with
  `args: {"providerIdentifier":"custom-user-tools","toolName":"secret_word","args":{}}`
  [R, `PROBE/out/cogwork-tool-custom.log:203-206`]. The result:
  `{"status":"success","value":{"content":[{"text":{"text":"…"}}],"isError":false}}`
  [R, `PROBE/out/sdk-latest-tool-custom.log:4-5`]. The types say the same: custom tools are "the
  `custom-user-tools` MCP server" (`SDK/options.d.ts:311-321`).
- **A tool of an MCP server.** The same form, with `providerIdentifier` equal to the name of the
  server entry: `"tanstack"` [R, `PROBE/out/branch-tool-mcp.log:189`].
- **With the sandbox of the SDK on.** A call to an MCP server gives `tool-call-started`, then
  `tool-call-completed` with `status: "error"` and this `error.message`: "User rejected MCP:
  tanstack-secret_word - Local SDK runs cannot request interactive approval for this MCP tool
  call. …" [R, `PROBE/out/sdk-sandbox-tool-mcp.log:4-5`]. A custom tool runs [R, the note
  `cursor-sdk-live-turn-child-process-tools.md`, case 12].
- **The callback of a custom tool** runs in the child program before the result update. It gets
  `context.toolCallId` and `context.sessionId` (`SDK/options.d.ts:122-130`). The child sends the
  request `tool/call` to the adapter (`PROBE/cursor-sdk-child.mjs:94-105`). So the adapter knows the
  arguments of `send_to_user` at the call, before the stream gives the result. Not verified: that
  `context.toolCallId` is equal to the `callId` of the update.
- **What the probe gives:** `TOOL_CALL_START` with `toolCallName: "mcp"`, and the wrapped arguments.
  The timeline cannot find `send_to_user` by the tool name. The adapter must use `args.toolName` and
  `args.args`. t3code does this (`T3/adapter.ts:485-493`, `:1782-1789`).

### TL-11 and US-08: errors and the usage limit

- **A failed run.** `RunResult.status: "error"` and `RunResult.error` with `message` and `code?`
  (`SDK/run.d.ts:40-50`). `agent.send()` and `run.wait()` can also throw.
- **The error classes of the SDK** (`SDK/errors.d.ts:33-180`): `CursorSdkError` with `isRetryable`,
  `code?`, `status?`, `requestId?`, `retryAfterMs?`; and `AuthenticationError`, `RateLimitError`,
  `ConfigurationError`, `AgentBusyError`, `NetworkError`, `UnknownAgentError`,
  `FeatureUnavailableError`, `RunLimitReachedError` (the code `run_limit_reached`),
  `AgentNotFoundError`.
- **The failure classes of t3code** (`T3/adapter.ts:3363-3411`): `usage_limit`, `provider_error`,
  `transport_error`.
  - `usage_limit`: the error name is `RateLimitError`, or `status` is 429, or `code` is one of
    `resource_exhausted`, `rate_limited`, `rate_limited_changeable`, `*_usage_limit`,
    `*_rate_limit`, `*_rate_limit_exceeded`, in upper or lower case
    (`T3/CursorAgentSdk.ts:54-67`). The comment names two codes of the service:
    `PRO_USER_USAGE_LIMIT`, `RATE_LIMITED`.
  - `transport_error`, first source: `run.wait()` throws and the error is not a usage limit.
  - `transport_error`, second source: the reply text. Cursor can write a transport error as the reply
    of the agent. `T3/transportFailure.ts:1-50` calls a reply a failure when each line of it is
    `Error: RetriableError: …`, `Error: ConnectError: [unavailable|aborted|deadline_exceeded] …`,
    the sentence "Something went wrong communicating with the server. Please try again.", or a stack
    line.
  - An error after the final reply is not a failure: the messages "Agent turn stopped after repeated
    resume attempts made no progress" and "Connection failed repeatedly", after `turn-ended`, give a
    completed turn (`T3/adapter.ts:981-984`, `:2815-2838`).
- **The usage limit window and the reset time do not come on the stream.**
  - `RateLimitError.rateLimit` has `limit`, `remaining` and `reset` (a Unix time in seconds), from
    the `X-RateLimit-*` headers of a 429 (`SDK/errors.d.ts:71-98`). This is a request rate window,
    and it is on a thrown error only. `RunResult.error` has no such field. Not verified in a run.
  - t3code reads the plan usage with a separate HTTP call:
    `POST {endpoint}/aiserver.v1.DashboardService/GetCurrentPeriodUsage`, with a bearer token that it
    gets for the API key at `/auth/exchange_user_api_key`
    (`T3/usageLimits.ts:65-114`, `T3/apiKey.ts`). The answer has `billingCycleStart`,
    `billingCycleEnd`, and `planUsage` with `totalPercentUsed`, `autoPercentUsed`, `apiPercentUsed`
    (`T3/usageLimits.ts:18-28`). t3code shows monthly windows that reset at `billingCycleEnd`. The
    endpoint is not a documented API.
- **Does t3code have the limit stop message for Cursor?** In part. A failed turn gets the class
  `usage_limit` and the title "Usage limit reached". But the Cursor adapter gives no `resetAt` to the
  failure (`T3/adapter.ts:3374-3381`), and the failure names no window. So the inventory is correct
  for the reset time on the stop message: Cursor does not have it in t3code. The windows are on the
  provider status, from the separate call.

### SH-04: the activity log

- **Start.** `tool-call-started` with `toolCall.type: "shell"` and `args.command`
  (`tool-call-types.d.ts:17-21`). In the real runs the arguments were
  `{"command":"…","timeout":30000}`, with no `workingDirectory`
  [R, `PROBE/out/no-patch-tool-custom.log`, the first `tool.start`]. So the working folder is the
  `cwd` of the agent, which the adapter knows [I].
- **Output while the command runs.** Two update types [S]:
  - `shell-tool-call-delta`: `callId`, `modelCallId`, `stream` (`stdout` or `stderr`), `content`
    (`delta-types.d.ts:119-125`).
  - `shell-output-delta`: `event`, a record (`:54-57`). The SDK makes it `{ case, value }`
    [S, `SDK/977.js`, search for `case"shellOutputDelta"`]. t3code reads `event.case` (`stdout` or
    `stderr`), `event.value.data`, and `event.toolCallId` (`T3/adapter.ts:2497-2503`, `:2591-2625`).
  - t3code handles the two types in one branch and sends `command_output.delta`. This is its
    `streamsToolOutput`. Not verified: which type the service sends, and if the two can carry the
    same output.
- **End.** `tool-call-completed` with `result.value`: `exitCode`, `signal`, `stdout`, `stderr`,
  `executionTime` (`tool-call-types.d.ts:22-28`)
  [R, `{"exitCode":0,"signal":"","stdout":"","stderr":"","executionTime":1717}`,
  `sdk-latest-tool-custom.log:3`].
- **A command that fails is a success for the SDK.** The SDK maps the results `success` and
  `failure` of the service to `status: "success"`. Only a timeout, a rejection and a spawn error are
  `status: "error"`, with `error.message`, `error.command`, `error.workingDirectory`
  [S, `SDK/977.js`, search for `function kO(`]. So the adapter must read `exitCode`.
- **A steer stops the command that runs, and the SDK reports a success** [R]. The command
  `sleep 12; echo slept > slept.txt` got a steer after 3.0 s. Its result was `exitCode: 0`, empty
  output, `executionTime: 3170` [R, `sdk-latest-steer.log:2-5`, `:185-190`]. The file was not written
  [R, the note `cursor-sdk-live-turn-proof.md`, case 2]. The adapter knows the time of each steer.
  The rule for the mark is Cogwork work.
- **Edit.** `edit` has `args.path` and `result.value.diffString`, `linesAdded`, `linesRemoved`
  (`tool-call-types.d.ts:203-210`). `write` has `args.fileText` (`:39-43`). A write that a shell
  command makes gives no file event [S, the note `cursor-acp-versus-cursor-sdk-run-behaviour.md`].
- **For the Git features.** The command text is `args.command`. The full output is `stdout` and
  `stderr` of the result. `SDKToolUseMessage` has `truncated?: { args?, result? }`
  (`SDK/messages.d.ts:52-55`). Not verified: when the SDK truncates an output.

### SH-06: reasoning

- `thinking-delta` with `text`, in deltas (`delta-types.d.ts:20-23`). `thinking-completed` with
  `thinkingDurationMs` (`:24-27`). t3code streams the text and closes the block
  (`T3/adapter.ts:2545-2557`). It does not read the duration.
- The probe drops the two. No log of a real run shows them.

### PL-02: the plan card

- **The plan is a tool call:** `toolCall.type: "createPlan"`, with `args.plan`, a string. The result
  is an empty object (`tool-call-types.d.ts:370-379`).
- **How t3code finds the plan text:** it reads `toolCall.args.plan` as Markdown on
  `tool-call-started`, `partial-tool-call` and `tool-call-completed`, and it marks the plan as
  streaming until the call ends (`T3/adapter.ts:2456-2464`, `:1831-1915`). This is its
  `streamsPlanText` and `emitsProposedPlan`.
- **Plan mode** is an option of the send: `mode: "plan"` (`SDK/options.d.ts:5`,
  `SDK/agent.d.ts:67-68`). t3code sets it from its interaction mode (`T3/adapter.ts:3187`).
- Not run: no case of the probe made a plan.

### PL-04: the task list

- `toolCall.type: "updateTodos"`. `args.todos` is an array of `{ content, status }`. `status` is
  `pending`, `inProgress`, `completed`, or `cancelled`. The result has `todos` and `totalCount`
  (`tool-call-types.d.ts:511-528`).
- t3code takes `result.value.todos` when the call passed, and `args.todos` before that. It drops the
  `cancelled` items and replaces the list (`T3/adapter.ts:607-624`, `:1917-2000`). This is its
  `emitsTodoList`.
- **Full list or change:** the result is the list after the update [I, from `totalCount` and from
  the order that t3code reads]. The arguments can be a part of the list [I]. Not run.
- The tool `readTodos` exists, and the SDK makes no update for it.
