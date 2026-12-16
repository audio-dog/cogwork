# The Harness events that the timeline needs: Cursor, detail for SA-01 to AQ-06

Part of [the Cursor part](./harness-events-for-timeline-cursor.md) of [the Harness events that the timeline needs](./harness-events-for-timeline.md). That part has the labels, the terms, the versions, and the short names of the sources that this file uses.

## Detail for each feature

### SA-01: Subagents

- **Start.** `tool-call-started` with `toolCall.type: "task"`. The id is the `callId` of the tool
  call. `args` (`tool-call-types.d.ts:540-550`): `description`, `prompt`, `subagentType?` (`kind`,
  `name?`), `model?`, `resume?`, `agentId?`, `attachments?`, `mode?`, `respondingToMessageIds?`.
- **The messages and tool calls of the Subagent** come as `tool-call-delta`: `callId` (the `task`
  call), `modelCallId`, and `taskUpdate` (`delta-types.d.ts:113-118`). `taskUpdate` is one of 9 types:
  `text-delta`, `thinking-delta`, `thinking-completed`, `tool-call-started`, `partial-tool-call`,
  `tool-call-completed`, `step-started`, `step-completed`, `tool-requests-listed` (`:102-112`).
  "One level only — deeper `tool-call-delta` nesting is dropped at convert time" (`:97-101`). So a
  Subagent of a Subagent has no stream.
- **End.** `tool-call-completed` with `result.value` (`tool-call-types.d.ts:557-565`):
  `conversationSteps?`, `agentId?`, `isBackground`, `durationMs?`, `resultSuffix?`,
  `backgroundReason`, `transcriptPath?`.
- **How t3code builds the child thread** (`T3/adapter.ts:2002-2323`, `:2363-2442`): the id of the
  child thread comes from `${runId}:task:${callId}`. The title is `args.description`. The first
  message is `args.prompt`. The nested updates become the text, the reasoning and the tool calls of
  the child. The result text is the assistant texts of `conversationSteps`, and `resultSuffix`.
  t3code does not read `subagentType`, `isBackground`, or the `agentId` of the result.
- A custom tool gets the session id of the Subagent that calls it: "`Task` children receive their own
  id" (`SDK/options.d.ts:124-129`).
- The limits of the main agent do not count a Subagent, and its tools are its own
  (`SDK/agent.d.ts:59`, `SDK/options.d.ts:698-699`).
- Not run: no case of the probe started a Subagent.

### SA-06: background work

- **The SDK with no patch has no event for a background shell** [S]. No `.d.ts` file declares a
  background shell event. A search for `background` in the type files gives the Subagent fields
  (`isBackground`, `backgroundReason`) and one comment about the file system. The SDK keeps
  the running shells in an internal registry and puts the end of each one in an internal queue
  [S, `SDK/977.js`, search for `enqueueShellCompletion(`]. The public API does not give that queue.
- **The SDK stops the background shells at the end of the run** [S, `dispose()` in the same code;
  the comment in `T3/CursorAgentSdk.ts:533-534`: "The SDK kills an agent's background shells when its
  run ends and reports their exit to no one"].
- **t3code gets the events from its patch.** The hook gives `{ conversationId, command, shell }`.
  From `shell.id`, `shell.pid`, `shell.abort()` and `shell.onComplete(…)`, t3code makes two events
  (`T3/CursorAgentSdk.ts:136-152`, `:535-565`; `T3/CursorAgentSdkWorkerProtocol.ts:20-35`):
  - `started`: `id`, `pid`, `command`, and `stop`.
  - `ended`: `id`, `pid`, `command`, `stopped` (stopped by the agent or by `stop`), `exitCode`,
    `outputPath` (the file where Cursor writes the output).
- **How t3code implements `supportsBackgroundWait`** (`T3/adapter.ts:1164-1337`, `:3470-3479`,
  `:3653-3678`):
  1. The adapter keeps a map of the background shells, and it publishes them as
     `pendingBackgroundTasks` of the thread. This keeps the thread "Working"
     (`hasPendingBackgroundWork`).
  2. t3code gives the agent an MCP tool of its own, `t3_background_wait`, and an instruction to call
     it with the shell id or the process id (`T3/adapter.ts:1053-1054`). The call marks the shell as
     awaited.
  3. When a shell ends after its run, the adapter starts a new run with the text
     `Background command completed (exit N): <command>` and the output path.
  4. A stop by the person stops each background shell (`T3/adapter.ts:3679-3686`). `stopTask` stops
     one shell.
- **The shell tool call of a background command.** The SDK keeps only `command`,
  `workingDirectory` and `timeout` of the arguments. A result case that is not in its list gives no
  `result` [S, `function kO(`]. Not verified: what the update of a background command carries.
- **A background Subagent.** The `task` result has `isBackground` and `backgroundReason`
  (`unspecified`, `agentRequest`, `userRequest`, `queuedFollowUp`). No event for the end of a
  background Subagent was found. t3code notes that a steer can move a Subagent to the background
  (`T3/adapter.ts:112-114`).
- **For Cogwork:** the earlier decision says that the adapter needs no patch to `@cursor/sdk`. This
  feature is the exception. Without the hook of the patch, Cogwork cannot list a background shell,
  cannot keep it after the run, and cannot see its end.

### MO-10: the context window meter

- **No update gives the tokens in the context or the size of the window.**
- **Near values on the stream.** `model-call-completed.usage.inputTokens` is "the whole prompt, cache
  reads and writes included" of one model call (`delta-types.d.ts:68-83`). `turn-ended.usage` is the
  total of the turn. `RunResult.usage` is the total of the run (`SDK/run.d.ts:54-59`). `token-delta`
  has `tokens`, with no meaning in the types. No update has the window size.
- **What t3code does.** At the end of each turn it loads the latest checkpoint of the agent,
  `createAgentPlatform(…).checkpointStore.loadLatest(agentId)`, and reads
  `tokenDetails.usedTokens` and `tokenDetails.maxTokens`
  (`T3/CursorAgentSdk.ts:163-172`, `:1027-1036`; `T3/adapter.ts:2708-2744`). The public type of a
  checkpoint is `unknown` (`SDK/run-store-public-types.d.ts:173-180`), so the field is not a public
  contract. As a second source for the window size, t3code reads the option `contextWindow` of the
  model catalog (`T3/sdkModel.ts:43-60`).
- `agent.getUsage()` gives billed tokens and cost for each turn (`SDK/agent.d.ts:21-26`,
  `SDK/usage-types.d.ts:14-40`). It is not the context size.

### TC-11: goals

Confirmed [S]. The public API (`SDK/public-api.d.ts`) has no goal call and no goal event. The
service has goals: the SDK has an internal file `SDK/local-goal-continuation.d.ts`, which the public
API does not export, and the SDK drops `createGoalToolCall` and `updateGoalToolCall` from the stream.
A search for `goal` in `.repos/t3code/packages/provider-cursor/src` gives no match.

### TC-12: `/compact`

- t3code lists the command `compact` for Cursor (`T3/status.ts:66`; the definition is in
  `packages/provider-core/src/server/snapshotProbe.ts:61-64`).
- `compactThread` starts a turn with the text `/compress` (`T3/adapter.ts:3586-3590`). The adapter
  sees that text, sends no prompt, and sets `summarize: true` (`T3/adapter.ts:2991-2993`, `:3168`,
  `:3179`). The runner then calls `agent.summarize()` (`T3/CursorAgentSdk.ts:816`).
- **So it is a native call of the SDK.** `summarize()`: "Starts a run like `send()`: stream it for
  `summary` messages, and `wait()` for the summary text in `result`" (`SDK/agent.d.ts:27-34`). It
  throws while a run is active, and before the agent has a conversation.
- **Events:** `summary-started`, `summary` (the text), `summary-completed` (`failed?`, `fallback?`).
  `fallback`: "The model couldn't write the summary, so a trimmed copy of the transcript was saved
  instead" (`SDK/messages.d.ts:91-92`).
- **Token counts: none in the events.** The counts before and after are two reads of the checkpoint
  (MO-10) [I].
- On `summary-completed` with no failure, t3code sends its instructions again in the next turn
  (`T3/adapter.ts:2573-2590`). The same applies to an automatic compaction.
- The child program of the probe has no `summarize` method. Cogwork must add one.

### AQ-06: a question while the agent works

Not available as a native feature. The SDK has no question callback. It answers the tool
`askQuestion` with "AskQuestion is not available: no one can answer until this run ends", and in a
real run the agent did not have the tool [S][R, the note `cursor-sdk-live-turn-waits.md`, case 13]. A
custom tool gives the question [R, case 5]. The agent waits for the result of that tool call, so the
question stops the work of the agent until the answer comes [I].
