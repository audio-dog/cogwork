# `@tanstack/ai-harness` for the chat and the Workflow rework

Date: 2026-12-03. Primary sources: `TanStack/ai` `main` of 2026-12-02 (on disk), the npm registry,
`gh` on `TanStack/ai`, Cogwork source, `.repos/t3code` (`cb0bdcc0`), and a scratch run with a fake
`claude` executable (no model call, no sign-in).

**Answer.** Choose option D on option C: build long-lived coding-agent adapters behind the TanStack
text-adapter interface, and keep the Session layer in Cogwork. Do not adopt `@tanstack/ai-harness`
now. A coding-agent adapter can be the `adapter` of `defineHarness` (ran). But steer, `permissions()`,
`question()`, `durableTool` and compaction then do not reach the CLI. The four gaps are in the adapters,
and `@tanstack/ai-harness` 0.6.2 closes none. Examine it again when the provider-direct chat starts.

Tests of the real CLIs came after this file: [`coding-cli-live-turn-tests.md`](./coding-cli-live-turn-tests.md).
They make the Claude Code adapter change small and show a live wait in `@tanstack/ai-harness`, so
they weaken reasons 1 and 3 for this answer.

Labels: **[S]** read in source, **[D]** read in docs, **[R]** ran, **[I]** inference. Paths in
`TanStack/ai`: `H/` = `packages/ai-harness/src/`, `SB/` = `packages/ai-sandbox/src/`, `CC/` =
`packages/ai-claude-code/src/`, `CX/` = `packages/ai-codex/src/`, `ACP/` = `packages/ai-acp/src/`,
`AI/` = `packages/ai/src/`, `G/` = `docs/harness/`. "Session" is the Cogwork term; "session" is the
object of `@tanstack/ai-harness`. "CLI" is Claude Code (CC), Codex (CX) or Cursor (CU).

## 1. What `@tanstack/ai-harness` is

| Part | Interface | What a caller must know |
|---|---|---|
| Definition | `defineHarness`: the `chat()` options plus `name`, `agents`, `plugins`, `routing`, `turn`, `durability`, `expose`, `models` (`H/define.ts:360`) | Data only. `adapter` is any text adapter. |
| Host | `createHarnessHost({ persistence, credentials, access, ownership, lifecycle })`; `open`, `observe`, `submit`, `resumePending`, `sessions.*`, `close` | Promise-based. One host owns one log at a time. |
| session | `send` (queue, `steer`, `followUp`), `resolve`, `answer`, `cancel`, `runTool`, `schedule`, `revert`, `agents.<name>.run/start`, `snapshot()`, `onEvent` | Each input returns an operation with a receipt. An `inputId` makes a retry safe [D `G/inputs.md`]. |
| session log | One append-only log for each session tree. `LogStore` has 15 methods: records, ownership, input lane, snapshots [D `docs/persistence/store-reference.md`] | Only `memoryLogStore()` ships. `runPersistenceConformance` tests a store. |
| plugins (not Cogwork Plugins) | `definePlugin({ name, lifetime, setup })`. `setup` returns tools, prompts, middleware, agents, commands, config, state. Lifetimes: `session`, `turn`, `host` | Extension points (`PermissionRules`) and capabilities (`requires`) connect plugins. |
| Waits | Kinds: `approval`, `question`, `sign-in`, `client-tool`, `human` | A wait ends the turn. Only an MCP elicitation waits in the process (`H/commands.ts:50`). |
| Server, client | `createHarnessHandler` (HTTP, AG-UI `POST run`), `handleHarnessSocket`, `createHarnessClient`; protocol v2 with cursors | `useChat` works on `POST run`. `applyInput` serves another transport. |
| View | `createSessionView(source)`: one TanStack Store state | `source` is structural (`H/view/index.ts:183`). Marked `@experimental` (`:517`). |
| Workers | `createHarnessWorker`, `host.resumePending` | They run threads that have work and no live host. |
| `@tanstack/ai-harness-cli` | `runCli`: line mode, `-p` (exit 3 on a wait), `--serve`, `--acp`, `--mcp` | Not necessary for a daemon. |

## 2. The lead agent question

**Yes: the dispatch works [R].** The turn takes `this.harness.adapter` (`H/session/turn.ts:872`) and calls
`chat({ adapter, tools, middleware })` (`:1213`) with `this.harness.middleware` in the list (`:1249`).
No code examines the adapter kind. `withSandbox` in `middleware` supplies the `SandboxCapability`
that the adapter requires (`CC/adapters/text.ts:254`). No example, test or guide in `TanStack/ai`
does this [S: search].

Run: `node experiment.mjs` (also `experiment2.mjs` to `experiment4.mjs`) in
`$TMPDIR/tsai-lead-experiment`; `@tanstack/ai-harness` 0.6.2, `@tanstack/ai` 1.11.0,
`@tanstack/ai-claude-code` 1.1.0. `claudeExecutable` is a script that writes stream-json and calls
the MCP tool bridge.

| Feature | Result with `claudeCodeText` as lead | Label |
|---|---|---|
| Turn, stream, usage | Works. `session.usage()` counts each CLI run and its cost. | [R] |
| Memory | Each turn starts a new CLI session. The prompt is `Previous conversation:\nUser: …`, text only (`CC/messages/prompt.ts:66`). A 20-line plugin (`onChunk` saves `claude-code.session-id`, `onConfig` sets `modelOptions.sessionId`) gives `--resume`. | [R] |
| Queue, cancel | Work. A cancel stops the process; the turn rejects with `Cancelled.` | [R] |
| Steer | Does not go into the turn. Steers join in `onConfig` at `beforeModel` (`H/session/turn-parts.ts:925`), and the CLI is one model call. The steer started a second CLI process after the first ended. | [R] |
| `permissions()` | No effect. A tool with an `ask` rule ran with no wait. The bridge calls `tool.execute()` directly (`SB/tool-bridge.ts:204`), thus `onGuardToolCall` (`H/first-party/permissions.ts:899`) does not run. Native CLI tools do not go through `chat()`. Open issue #2223 has the same cause. | [R] |
| `question()` | No wait opens. The CLI got `Tool execution failed: The user did not answer.` The wait opens only at `beforeTools` (`H/first-party/question.ts:183`). | [R] |
| `durableTool` | Fails: `A durable tool call needs a tool call id.` (`H/durable-tool.ts:365`). The bridge gives none. | [R] |
| Plan mode | The `plan` mode does not reach the CLI. A plugin must set the CLI flag, as `codingAgents` does (`SB/harness.ts:43`). | [S] |
| Undo, fork | `snapshots()` puts files back; the CLI memory stays. A fork starts from flattened text. | [D], [I] |
| Compaction | No effect with `--resume`: the adapter sends only the last message (`prompt.ts:45`). | [S] |
| Model and Harness for each thread | `models` (any adapter) plus the thread setting `model` (`H/session/turn.ts:855`). | [S] |
| Sandbox | Necessary. A session plugin can supply one for each thread. | [R], [I] |

A second form: `routing.router` as plain code sends each turn to a root agent that calls
`ctx.chat({ adapter })`. Steers have the same limit [D `G/subagents.md`]. Not run.

## 3. The delegate model (`codingAgents`)

- The lead model gets one tool for each agent. The input is one `task` string (`SB/harness.ts:48`).
- Stream: child events go to the parent stream with `parentRunId`. The view shows one card for each
  child [D `G/subagents.md`]. The diff is one `file.changed` event after the run
  (`CC/adapters/text.ts:762`).
- Control: the person can cancel the turn. A steer goes to the lead, not to the delegate [D
  `G/turn-control.md`]. No approval of delegate actions: `sandbox.approval` has no answer path in
  `packages/ai-harness/src` [S: no match].
- Persistence: plugin state keeps one native session id for each agent and thread (`SB/harness.ts:119`).
- Cost: each task adds two lead model calls or more (call the tool, read the result) and needs a
  provider key [I from the `chat()` tool loop].
- Meaning: the person talks to a provider model that writes tasks. That is not "talk to Claude
  Code". ADR 0038 deferred this shape; this file confirms its reasons.

## 4. The four gaps

`chatStream(options)` returns an `AsyncIterable` (`AI/activities/chat/adapter.ts:162`). `TextOptions`
has no input after the call: `messages`, `abortController`, `capabilities`, and a fixed `approvals`
map (`AI/types.ts:1488-1709`). One call for each turn can drive a process that stays open: a
capability holds the process (as it holds the sandbox), and the call yields until the turn ends.
Input during the turn needs a side channel through `options.capabilities` [I].

| Gap | Closed by `@tanstack/ai-harness`? | Smallest change | Owner |
|---|---|---|---|
| Steer into a turn | No, for all three | A `steer(message)` on a live-turn capability. CC: Agent SDK input stream. CX: `turn/steer`. CU: generic ACP has none (t3code refuses, `.repos/t3code/packages/provider-acp/src/server/adapter.ts:11984`); t3code steers Cursor through `@cursor/sdk` (`packages/provider-cursor/src/server/adapter.ts:111`). | Adapter and Session layer |
| Question from the agent | No, for all three | The adapter changes `AskUserQuestion`, `requestUserInput` or `cursor/ask_question` into a request that waits. The ACP client has only `requestPermission`, `sessionUpdate`, `extNotification` (`ACP/session/acp-client.ts:104-116`). | Adapter and Session layer |
| Approval, one run | No. The adapters decide: CC denies, then "re-run" (`CC/adapters/text.ts:446`). CU can wait now: `onPermissionRequest` can return a Promise (`ACP/adapters/compatible.ts:179`); Cogwork sets `headless` (`packages/cursor-acp/src/harness.ts:433`). | CC: `canUseTool`. CU: use the Promise. | Adapter; Cogwork for CU |
| Approval on Codex | No. `codex exec`, default policy `never` (`CX/adapters/text.ts:101,244`). | `codex app-server` `requestApproval`. | New adapter |

An upstream contribution must add: (1) `@tanstack/ai`: a live-turn contract (a capability with
`steer` and `request → Promise`). (2) Adapters on the Agent SDK and `app-server`; `TanStack/ai` has
neither [S: search]. (3) `@tanstack/ai-harness`: send a steer to a live adapter; let an adapter open
a live wait. Today the type permits only `'mcp-elicitation'`, and `ask` rejects all else with "no
process waits for a user" (`H/session/state.ts:2220,2346`). This changes a design rule of
`@tanstack/ai-harness`. (4) The bridge: a tool call id and the middleware hooks (#2223).

## 5. Fit with Cogwork

| Item | Cogwork module | Relation | Note |
|---|---|---|---|
| Session, Run, Run ledger / session log | `session-store.ts`, `run-ledger.ts`, `run-recorder.ts` | Conflict | Two authorities for one transcript. By "Name the authority; derive the rest", the log is the authority and Runs are a fold of `harness.run.node`. Today the ledger feeds `loadThread`. |
| Control store / `LogStore` | `control-store-schema.ts`, ADR 0015 | Beside | 15 methods in a new region. Ownership and the input lane are for many hosts. The snapshot version is 7; an unknown `harness.*` record stops writes (`LogVersionError`). |
| Effect | engine layers | Beside | `@tanstack/ai-effect` 0.1.2 wraps `chat()` only; its source has no match for `harness` [S]. Host: `acquireRelease`. Hooks: `runPromise`. Interruption: `operation.cancel`. Errors: rejections to map [I]. |
| IPC seam / client, view, `useChat` | `apps/desktop/src/main/ipc.ts` | Beside | An RPC client can be a `SessionViewSource`. `useChat` needs HTTP. A second event vocabulary beside Run activity. |
| Crash recovery | `crash-recovery.ts` | Replaces, for sessions only | The next owner runs the input again, 10 attempts [D `G/durable-sessions.md`]. |
| Unattended Workflow Runs | `workflow-run.ts` | Beside | `host.submit`, `schedule`, `runTool` and workers fit. A wait with nobody present stays in the log. `goal()` needs a judge model. |
| Outcome as a Tool / `durableTool` | `workflow-action-plan.ts`, ADR 0035 | Conflict | Fails through the bridge [R]. Keep the frozen Action plan. |
| Agents that direct agents | `subagent-runner.ts` | Beside | `agents.start`, `send({ to })`, handoffs, one log for a session tree. A `harnessAgent` child waits in memory only [D `G/deploy.md`]. |
| Connections, Credential store | `connection.ts`, `credential-store.ts` | Conflict | `oauthConnector` and `providerKeys` keep credentials for each user. Connections are machine-level (ADR 0017). Plan sign-in repeats Harness-owned authentication. |
| Cogwork as MCP server | none found [I] | Beside | `createHarnessMcpServer` and `serveAcp` (`ACP/agent/index.ts`) show a session, not Workflows. |
| Provider runner | `provider-runner.ts` | Replaces | With a provider adapter, each `@tanstack/ai-harness` feature works. This is its strongest use. |

## 6. Maturity and direction

- Versions [R `npm view @tanstack/ai-harness time --json`]: 0.1.0 on 2026-10-22, then 0.1.1, 0.2.0,
  0.3.0, 0.4.0, 0.6.1, and 0.6.2 on 2026-12-01. The CHANGELOG also has 0.5.0 and 0.6.0; npm does
  not. `@tanstack/ai-harness-cli`: 0.1.0 to 0.1.5, patches only.
- Breaking changes [D CHANGELOG]: 2 of 8 releases after 0.1.0. 0.5.0 changed the default
  `routing.history`. 0.6.0 added required fields (`SessionViewState.activities`,
  `ChatMiddlewareContext.emitActivity`) and deprecated four events. No release removed a function.
- Tests [R `rg -c`]: 2,138 `it(`/`test(` matches in 176 files.
- Maintainers [R `gh`]: PR #1755 by AlemTuzlak, +187,033 lines, merged 2026-10-22. 32 commits on
  `packages/ai-harness` since then, from 6 people. Issues with `ai-harness` in the title: 6 open, 7 closed.
- Open issues that affect Cogwork: #2223 (bridge skips hooks), #2235 (operations do not run in
  their span), #2237 (no public redactor input). #2173 does not (`moduleResolution: bundler`).
- Known limits [D `G/deploy.md`]: a `harnessAgent` child waits in memory only; plugin tools do not
  reach background agents; `question` works only in the lead turn; snapshots grow with the thread.
- Direction: no roadmap text found. No issue or pull request about a long-lived CLI process, a
  steer into a CLI, `app-server` or the Agent SDK [R: 10 `gh search` queries].

## 7. The options

A: `@tanstack/ai-harness`, provider lead, CLI delegates. B: `@tanstack/ai-harness`, CLI lead. C:
Cogwork Session layer, adapters of today. D: long-lived adapters, on C or B. E: the session-runtime
seam of t3code, no TanStack adapter.

| | A | B | C | D | E |
|---|---|---|---|---|---|
| Person talks to | provider model | CLI | CLI | CLI | CLI |
| Threads, queue, interrupt, usage, model choice | yes | yes [R] | yes, after an inbox | yes | yes |
| Steer | lead only | no | no | CC, CX yes; CU with `@cursor/sdk` only | as D |
| Approvals | lead tools | CU if connected | CC by a second run; CU if connected | all three | all three |
| Questions | lead only | no | no | CC, CX yes; CU by vendor method | as D |
| Plan mode | lead; CLI by flag | CLI flag, by plugin | CLI flag | native | native |
| Fork, undo, compaction | lead only | text fork, file undo | must build | native, must connect | native |
| Deletes | nothing | nothing | nothing | script-mode descriptors | TanStack adapters in chat |
| Cogwork builds | `LogStore`, IPC source, Effect seam | A plus session, sandbox, plan plugins | inbox, waits, thread read model | adapters, live-turn capability | adapters; `effect-codex-app-server` (MIT) helps |
| Upstream | none | §4 items 1 to 4 | none | optional | none |
| Workflow Runs | provider key | bridge: no `permissions`, no `durableTool` | as today | as today | as today |
| Provider-direct chat, first-party provider later | possible | possible | possible (provider runner) | possible | needs a second seam |
| Main risk | wrong product | cost, no gap closed, two authorities | Cogwork rebuilds queue and waits | size: t3code adapters are 16,526 (CC) and 10,195 (CX) lines | leaves ADR 0004 |

## 8. Recommendation

**D on C.** Build the long-lived adapters first, with a Cogwork live-turn capability. Keep one
Session layer in Cogwork and add an inbox and waits to it.

For:

1. The gaps are adapter gaps (§4). Each option needs D. "Prior art is a fact": t3code gets the four
   features only from processes that stay open (`startTurn`, `steerTurn`, `interruptTurn`,
   `respondToRuntimeRequest` in `.repos/t3code/packages/provider-core/src/server/ProviderAdapter.ts`).
2. "Declared is not reachable": with a CLI lead, the features that only `@tanstack/ai-harness` has
   do not reach the CLI [R §2]. B gives the same features as C until D exists ("Enumerate before you
   model", §7).
3. "Complexity is earned by depth": B deletes no Cogwork module. It adds a store, a seam and a
   second authority (§5).

Against:

1. Cogwork builds an inbox, waits, fork and undo. `@tanstack/ai-harness` has them, with 2,138 tests.
2. A provider-direct chat can make `@tanstack/ai-harness` necessary later: a second migration.
   Nothing is released, so it costs no installs ("Take the shape that survives the turn you can see coming").
3. The adapters are large and follow three vendor protocols. Upstream gives no help until someone
   contributes them. Not choosing B also delays feedback from the TanStack team.

Trade-off: B buys the provider-direct features now and pays with a second authority. D on C buys
the four features now and pays with Session code that Cogwork owns.

Strength of each borrow: a process that stays open, commands in, one event stream out:
**convergence** (Agent SDK, `app-server`, ACP, t3code). AG-UI, ACP, MCP elicitation: **standard**.
The session model of `@tanstack/ai-harness`, the TanStack text-adapter interface (ADR 0004) and the
method set of t3code: **one vendor's choice**.

## 9. What would show the result is right

1. CC: an Agent SDK adapter against the real `claude`. Proof: one process for a turn; the steer text
   is in that turn; `canUseTool` waits for an RPC answer; `AskUserQuestion` gets the answer.
2. CX: `app-server` with `turn/start`, `turn/steer`, `requestApproval`. Same proof.
3. CU: `onPermissionRequest` returns a Promise. Proof: one `session/prompt`, one approval.
4. To refute: write `LogStore` on the Control store, run `runPersistenceConformance`, count the
   days. Open a `TanStack/ai` issue for the live-turn contract. If the store is small and upstream
   accepts live waits, D on B becomes the better choice.

Earlier research: this confirms `tanstack-ai-audit.md` §1 (steer is the `onConfig` splice) and
`tanstack-ai-harness-structured-outputs.md` (`needsApproval` fails in the bridge,
`SB/tool-bridge.ts:162`). It adds to `cursor-acp-versus-cursor-sdk.md`: ACP can block on a
permission request, and steer for Cursor is one more reason for the SDK.

## Not verified

- No real CLI ran. The fake script proves the dispatch, not the CLI behaviour.
- Agent SDK input stream, `turn/steer`, `requestUserInput`: from t3code source, not vendor docs.
- Whether Cursor sends `session/request_permission` under `agent acp`. Questions through `@cursor/sdk`.
- The routed root-agent form, undo and fork with a CLI lead.
- Of the 46 guides, 14 were read in full or almost; the others by section or heading
  (`media`, `computer-use`, `code-mode`, `skills`, `access`, `shared-threads`, `coding-*`).
- The lead model cost in A. The reason that 0.5.0 and 0.6.0 are not on npm.
- The size of the Cogwork inbox work against the `LogStore` work. No estimate exists.
- Whether the maintainers accept a live wait from an adapter.
