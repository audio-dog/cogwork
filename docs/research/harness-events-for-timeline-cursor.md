# The Harness events that the timeline needs: Cursor

Part of [the Harness events that the timeline needs](./harness-events-for-timeline.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

Date: 2026-12-16. This part has no **[D]** claim: the source answered each question, or the answer
is "not found".

**Terms.** A **Harness** is an external coding-agent CLI or SDK that Cogwork drives. A **thread** is
one conversation with the agent. A **turn** is one message to the agent and the work until the agent
stops. A **steer** is a message that the person sends while a turn runs. A **Subagent** is an agent
that the Harness starts for a part of the work. A **Cogwork Tool** is a tool that Cogwork gives the
agent. A **tool** is a tool of the Harness. On Cursor, a **run** is one `agent.send()` of the SDK: one
turn is one run. An **update** is one `InteractionUpdate` of the SDK. A **message** is one
`SDKMessage` of the SDK.

## The files of this part

- [Cursor, the translator question](./harness-events-for-timeline-cursor-translator.md)
- [Cursor, what the SDK sends](./harness-events-for-timeline-cursor-sdk-output.md)
- [Cursor, the table](./harness-events-for-timeline-cursor-table.md)
- [Cursor, detail for TL-1 to TL-8](./harness-events-for-timeline-cursor-detail-tl-1-to-tl-8.md)
- [Cursor, detail for TL-9 to PL-04](./harness-events-for-timeline-cursor-detail-tl-9-to-pl-04.md)
- [Cursor, detail for SA-01 to AQ-06](./harness-events-for-timeline-cursor-detail-sa-01-to-aq-06.md)

## Versions and sources

Short path names in this file:

- `SDK/` is `/Users/taylorsteele/sites/ai.worktrees/live-turn-cogwork-1519/packages/ai-acp/prototype-live-turn/cursor/node_modules/@cursor/sdk/dist/esm/`.
  The type files are in `SDK/` or in `SDK/vendor/cursor-sdk-shared/` (`delta-types.d.ts`,
  `tool-call-types.d.ts`, `message-schemas.d.ts`).
- `PROBE/` is `/Users/taylorsteele/sites/ai.worktrees/live-turn-cogwork-1519/packages/ai-acp/prototype-live-turn/cursor/`.
- `T3/` is `/Users/taylorsteele/sites/cogwork/.repos/t3code/packages/provider-cursor/src/server/`.
- `ACP/` is `/Users/taylorsteele/sites/cogwork/node_modules/.pnpm/@tanstack+ai-acp@1.2.1_3897b9aa4faa9d3096a74887b55f5def/node_modules/@tanstack/ai-acp/src/stream/`.

| Source                                                                               | Version                                                                                                                                                | Use                                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@cursor/sdk`, copy with no patch (`SDK/`)                                           | 1.5.5                                                                                                                                                  | The answer to "does the SDK give this". The types, and the compiled files `SDK/977.js` and `SDK/index.js`.                                                                                           |
| `@cursor/sdk`, copy with no patch (`PROBE/out/sdk-latest/node_modules/@cursor/sdk/`) | 1.6.0                                                                                                                                                  | A check. `messages.d.ts`, `delta-types.d.ts`, `tool-call-types.d.ts`, `usage-types.d.ts` and `errors.d.ts` are the same as in 1.5.5 (`diff` gives no line). `run.d.ts` adds `structuredOutput` only. |
| `@cursor/sdk` with the t3code patch                                                  | 1.5.5                                                                                                                                                  | `.repos/t3code/patches/@cursor__sdk@1.5.5.patch`                                                                                                                                                     |
| t3code                                                                               | commit `61ee644f16f3`                                                                                                                                  | The reference product.                                                                                                                                                                               |
| The probe                                                                            | branch `patch/live-turn-cogwork-1519`, commit `ec8424daee0b`                                                                                           | `cursor-probe-adapter.mjs`, `cursor-child-adapter.mjs`, `cursor-sdk-child.mjs`, and `out/*.log`.                                                                                                     |
| `@tanstack/ai-acp`                                                                   | 1.2.1                                                                                                                                                  | `ACP/translate.ts`, for reference.                                                                                                                                                                   |
| Upstream TanStack AI                                                                 | `/Users/taylorsteele/sites/ai` at `88f87d06b246`                                                                                                       | The search of part 1.                                                                                                                                                                                |
| Cogwork notes                                                                        | `origin/research/cursor-sdk-live-turn` at `6f0d93d89`, `origin/main` at `d027345dc`, `origin/research/tanstack-ai-capability-inventory` at `86d48cb95` | The claims that ran.                                                                                                                                                                                 |

**The compiled files.** `SDK/977.js` and `SDK/index.js` have very long lines, so a line number does
not help. A citation of them gives a text to search for.

**The logs.** `PROBE/out/*.log` are the reports that the driver of the probe wrote for real runs of
2026-12-15. Files with the name `sdk-latest-*` ran on 1.6.0. A report has the AG-UI chunks, the tool
calls, the steer answers and the end of each run. The line-by-line logs of the child process were in
temporary folders, and they are gone. So no log shows an update that the probe drops.

**What the t3code patch of the SDK changes** [S, the patch file]. It changes 5 compiled files
(`dist/bundled/index.js`, `dist/cjs/977.js`, `dist/cjs/index.js`, `dist/esm/977.js`,
`dist/esm/index.js`). It changes no `.d.ts` file. **It adds no message, no update type and no field
to the stream.** It makes five changes:

1. **A global hook for a background shell.** The SDK calls
   `globalThis[Symbol.for("@cursor/sdk.backgroundShell")]` when it starts or adopts a background
   shell, with `{ conversationId, toolCallId, command, description, shell }`. When the hook returns
   `true`, the SDK does not stop that shell at the end of the run. This is the only source of the
   background shell events of t3code (SA-06).
2. **A global hook for the start of a run.** `globalThis[Symbol.for("@cursor/sdk.startupPhase")]`
   gets `"plugins"`, `"mcp"`, `"hooks"`, `"skills"`, `"connecting"`.
3. Rule files in the folders above a workspace root (`allowParentRules`).
4. `resumeTurn()` continues a run that has a checkpoint and no resume record.
5. A fix for the cache of the model list.

Only change 1 gives data that a timeline feature needs. Each other row of this file is true for the
SDK with no patch.

## Not answered

**No log shows the updates that the probe drops.** The shapes below are from the types and from
t3code only. A real run with a log of each update proves them.

- `thinking-delta` and `thinking-completed`: that the default model sends them, and the size of a
  delta.
- `shell-tool-call-delta` and `shell-output-delta`: which one the service sends, and if the two can
  give the same output two times.
- `tool-call-delta`: the nested stream of a Subagent. No Subagent ran.
- `partial-tool-call`: how often it comes, and what `args` has before the arguments are complete.
- `summary-started`, `summary`, `summary-completed`: on `agent.summarize()` and on an automatic
  compaction.
- `createPlan` and `updateTodos`: no real run made a plan or a todo list. Not verified: if
  `args.todos` is the full list.
- `model-call-completed`, `step-started`, `step-completed`, `token-delta`, `tool-requests-listed`.

**Other points that only a real run proves.**

- The order of `complete_delivered` and `user-message-appended`.
- `revert_to_followup` and `{ outcome: "queued" }`: not seen in a real run.
- That `context.toolCallId` of a custom tool is equal to the `callId` of the update.
- Web search and web fetch: the source shows that the SDK drops the calls. No run confirms that the
  timeline sees nothing. Not searched: if a hook of Cursor (`preToolUse`) sees these calls.
- The result of `read` for an image file.
- What the update of a background shell command carries, and the end of a background Subagent.
- The value of `RunResult.model` for the model id `default`.
- A real usage limit error: its `code`, and if `RateLimitError.rateLimit` is set on a local run.
- The form of a file reference in the reply text.
- When the SDK sets `truncated` on a tool call.

**Not verified in source.**

- `SDKSystemMessage` and `SDKTaskMessage` in a local run: not found in the local run code. The
  claim "cloud only" is an inference.
- `tokenDetails` of a checkpoint and the `GetCurrentPeriodUsage` endpoint are not public contracts.
  They are what t3code reads at commit `61ee644f16f3`.
- The Cursor SDK docs were not read.
