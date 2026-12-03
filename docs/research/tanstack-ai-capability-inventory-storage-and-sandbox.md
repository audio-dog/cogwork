# TanStack AI inventory, part 4: persistence, resumable streams, sandboxes

Date: 2026-12-03. Part of [`tanstack-ai-capability-inventory.md`](./tanstack-ai-capability-inventory.md).
The index gives the labels, the path prefixes (`D/`, `P/`, `E/`), the area codes, and the meaning of
the column "With a coding CLI". `CC/` = `P/ai-claude-code/src/`.

TanStack AI has two layers that share no code [D `D/persistence/internals.md`]:
**state persistence** (the conversation, keyed by `threadId`) and **delivery durability** (the
chunks of one run, keyed by `runId`). A sandbox adds a third: **where the agent runs**.

## 1. State persistence (`@tanstack/ai-persistence`)

| Capability | What it does | With a coding CLI | Cogwork today | Area |
|---|---|---|---|---|
| `withPersistence` | Middleware that loads the thread, merges the incoming messages by id, and saves at the start, at an interrupt, on each activity change, and at the end [D `D/persistence/chat-persistence.md`, `chat-persistence-advanced.md`]. | Part. Stored: text, tool calls, tool results, activity rows. Not stored: reasoning and `CUSTOM` events, thus not the `*.session-id` and not the file events. All the text of a CLI run is one final assistant message [D `D/sandbox/events.md` "What gets stored"]. | Used for the provider runner only: `E/provider-runner.ts:252`. Not on the external Harness runtime. | SS, CM |
| Store contracts | `messages` (full replace), `activities`, `runs` (idempotent `createOrResume`), `interrupts` (insert if absent, `commitBatch`), `metadata`; `defineAIPersistence`, `composePersistence` [D `D/persistence/store-reference.md`, `controls.md`]. | Yes. | `E/session-store.ts:168`: `messages` is a fold of the Run ledger and `saveThread` does nothing (`:148-159`); `runs` is `InMemoryRunStore`; `interrupts` is in memory (`E/interrupt-store.ts`). | SS |
| `reconstructChat` | Returns `{ messages, activeRun, … }` for a thread, with paging and run timings (`includeRuns`) [D `D/persistence/client-persistence.md` "What `reconstructChat` returns"]. | Yes. | Not used. Own read model: `E/read-model.ts`, `E/projector.ts`. | SS, UI |
| Subagent runs | The parent stores each child run (`parentRunId`, `subagentRunId`, `name`), its transcript and its interrupts; `listByParentRun` [D `D/persistence/build-your-own-chat-adapter.md` "Subagent fields"]. | Yes for a child that is its own `chat()`. | Not used. | SS, WM |
| Session stores | `LogStore`: one append-only log for a session tree, with an ownership epoch, an input lane, snapshots and truncate. `SessionIndexStore`: one entry for each thread for a list of sessions [D `D/persistence/store-reference.md` "Session stores"]. | Only `@tanstack/ai-harness` uses them (part 5). | Not used. | SS, CM |
| Shipped backends | Memory only: `memoryPersistence`, `memoryLogStore` [S `P/ai-persistence/src/memory.ts:1145,1341`]. Recipes exist as Agent Skills for Drizzle, Prisma, Cloudflare and a custom store [D `D/persistence/build-your-own-adapter.md`]. | | The recipe skills ship in the installed package; `@tanstack/intent` lists them (`AGENTS.md` "Skill Loading"). | SS |
| Conformance suite | `runPersistenceConformance` from `/testkit` [D same file]. | | Not run. | VT |
| Migrations | The adapter owns its schema [D `D/persistence/migrations.md`]. | | Boot converges the Control store (ADR 0015). | SS |
| Generation persistence, artifacts, blobs | Runs and bytes of media jobs: `generationRuns`, `artifacts`, `blobs` [D `D/persistence/generation-persistence.md`, `keep-generated-files.md`]. | Portable sandbox snapshots need `artifacts` and `blobs` [D `D/persistence/controls.md`]. | Not used. | SS |
| Ids | `threadId` is the stable key. `runId` names one execution [D `D/persistence/id-map.md`]. | Yes. | `threadId` = Session, `runId` = Run: `E/external-harness-runtime.ts:253`. | CM |
| Isolation | Stores take a bare `threadId`. The app must authorize [D `D/persistence/internals.md` "Isolation is yours to enforce"]. | | One user. | none |

## 2. Delivery durability: resumable streams (`@tanstack/ai`, `@tanstack/ai-durable-stream`)

| Capability | What it does | With a coding CLI | Cogwork today | Area |
|---|---|---|---|---|
| `StreamDurability` | Five methods: `resumeFrom`, `append`, `read`, `snapshot`, `close`. Core appends each batch before it sends it. The client reconnects with the last offset, and the model does not run again [D `D/resumable-streams/overview.md`, `custom-adapter.md`]. | Yes. | Not used. The daemon event bus is own code: `E/daemon-event-bus.ts`, `E/event-publisher.ts`. | SS |
| Adapters | `memoryStream` (one process), `durableStream` (Durable Streams protocol), third-party Upstash [D `D/resumable-streams/overview.md`, `advanced.md`]. | Yes. | Not used. | SS |
| `joinRun`, resume helpers | A second tab or a reload attaches to a run by id: `resumeServerSentEventsResponse`, `resumeHttpResponse`, `resumeJsonResponse`, `resumeWebSocketResponse` [D `D/resumable-streams/advanced.md`]. | Yes. | Own watch RPC. | SS |
| Producer outlives the socket | On SSE and NDJSON a durable run continues after the client leaves. On a WebSocket the producer stops with the socket [D `D/resumable-streams/advanced.md`, `websockets.md` "Producer vs. socket lifecycle"]. | Yes. | The daemon owns the Run; the app can close. | SS |
| `cancelUrl` | `stop()` also posts `{ runId, threadId }` so the server aborts a durable run [D `D/resumable-streams/advanced.md`]. | Yes. | Own `E/run-control.ts`. | SS |
| Not state | The log replays chunks. It is not the transcript [D `D/resumable-streams/advanced.md` "Delivery is not state"]. | | | SS |

## 3. Sandbox definition (`@tanstack/ai-sandbox`, provider packages)

Each coding-agent adapter requires `withSandbox` [S `CC/adapters/text.ts:254`]. All rows work with
a coding CLI: this layer exists for it.

| Capability | What it does | Cogwork today | Area |
|---|---|---|---|
| `defineSandbox`, `withSandbox` | Provider + workspace + policy + lifecycle + hooks, given to the adapter as a capability [D `D/sandbox/overview.md`]. | Used: `E/external-harness-runtime.ts:302,313`. | HI |
| Providers | local process, Docker, Docker Sandboxes, Daytona, Vercel, Sprites, Upstash Box, Blaxel, E2B, boxd, Railway, Cloudflare. Flags such as `writableStdin` and `killableProcesses` differ [D `D/sandbox/providers.md`, `providers-advanced.md`]. Local process: both `true`, provider `snapshots: false`, `fork: true` [S `P/ai-sandbox-local-process/src/handle.ts:115-136`]. | `localProcessSandbox` on a Worktree: `E/external-harness-runtime-local-process.ts:81`, `E/tools/sandbox.ts`. | HI |
| Workspace | `source` (git, GitHub, local, none), `packageManager`, `setup`, named `scripts` [D `D/sandbox/workspace.md`]. | `defineWorkspace` with Cogwork's own Worktree as the folder. | HI |
| Provisioning | `createSecrets` and `bearer` keep secret values out of logs and snapshots. `agentSkill`, `gitSkill`, `fileSkill`, `mcpSkill`, `plugins`, `instructions` become the native files of each CLI [D `D/sandbox/provisioning.md`]. | Used: `createSecrets`, `bearer`, `resolveAllSecrets`, `mcpSkill` in `E/external-harness-runtime-workspace.ts`. Instructions go as a system prompt or a file by Harness (`E/external-harness-runtime.ts:246`). | TO, HI |
| Harness auth | `authMode: 'host'` or `'api-key'`; `scrubEnv`, `passEnv` [D `D/sandbox/auth.md`]. | Used: host login, `E/external-harness-runtime-local-process.ts:81-85`. | HI |
| Policy | `defineSandboxPolicy`: `allow`, `ask`, `deny` for command globs and for `fileWrite` and `network`; deny wins. Each adapter maps it to native permissions [D `D/sandbox/policy.md`]. | Used: `E/run-access.ts`, `E/tools/policy.ts` (`evaluateCommand` for the owned tools), `E/external-harness-runtime.ts:307`. | HI, TO |
| `sandbox.approval` | For an `ask` action the adapter denies the action, sends a `sandbox.approval` activity row, and the run ends. `respondToSandboxApproval` starts the next run with the decision. Claude Code, OpenCode and ACP (`permissions: 'interactive'`) [D `D/sandbox/policy.md` "How `ask` reaches the user", `D/sandbox/events.md`; S `CC/adapters/text.ts:434-447`]. | Not used. Needs `@tanstack/ai` 1.10.0 and `@tanstack/ai-sandbox` 1.7.0 [S CHANGELOGs]. Not Codex. Bridged Tools are always allowed [D `D/adapters/acp-compatible.md`]. | HI, UI |
| Tool bridge | Server tools reach the agent over an MCP proxy on the host with a bearer token for each run [D `D/sandbox/tools.md`]. Limits: part 2, §1. | Used: `tools` in `E/external-harness-runtime.ts:252`. | TO |
| Events | `sandbox.status` row; `*.session-id`; `sandbox.file`; `sandbox.file.diff` with `fileEvents: { diff: true }`; `file.changed` (the full `git diff` after the run) [D `D/sandbox/events.md`]. | Reads session ids. `fileEvents: false` (`E/external-harness-runtime.ts:309`, with the reason). Own diff feed: `E/tools/file-diff-feed.ts`, `file-diff-batch.ts`, `file-diff-git.ts` (1,175 lines). | GIT, UI |
| File hooks | `hooks.onFile…` with lazy `before()`, `after()`, `diff()` against the commit at start; `watchWorkspace()` outside a run [D `D/sandbox/observability.md`]. | Not used. | GIT |

## 4. Sandbox lifecycle and durable runs

| Capability | What it does | With a coding CLI | Cogwork today | Area |
|---|---|---|---|---|
| Lifecycle | `reuse: 'thread'`, provider snapshot after setup, `keepAlive`, `destroyOnComplete` [D `D/sandbox/lifecycle.md`]. | Yes. | `reuse: 'none'`, `snapshot: 'none'`, `destroyOnComplete: true` (`E/external-harness-runtime.ts:306`). The Worktree is the durable thing. | HI |
| Instance durability | `SandboxInstanceStore` + a lock let any process resume the sandbox of a thread [D `D/sandbox/durability.md`]. | Yes. | Not used. | SS |
| Portable snapshots and checkpoints | A checkpoint of the workspace files in your stores at the end of each run. `save` names one, `fork` copies one into a new thread, `readArtifact` serves a file. `captureSandboxCheckpoint` / `restoreSandboxCheckpoint` at any time. `createSnapshotTools` gives the agent `save_sandbox_snapshot` and `fork_sandbox_snapshot` [D `D/sandbox/portable-snapshots*.md`]. | Yes for files. The memory of the CLI session is not in a checkpoint [I]. | Not used. Git Worktrees do this work. | GIT, CM |
| Run journal | Claude Code, Codex and Grok Build (`streaming-json`) can write their output to `/tmp/tanstack-runs/<runId>.ndjson` in the sandbox. Any host can read it again [D `D/sandbox/journal.md`, `D/sandbox/harnesses.md`]. | Not ACP, not OpenCode [D `D/adapters/grok-build.md`, `opencode.md`]. Thus not Cursor. | Not used. | SS |
| Durable runs, takeover | With `runs` + `durability`, a disconnect detaches. A later request takes the run over and replays the journal against the delivery log, with a single-writer fence [D `D/sandbox/durable-runs.md`, `takeover.md`, `takeover-advanced.md`]. | Part: see the journal row. A journaled run takes no input on stdin [S the newer note `tanstack-ai-live-turn-prototype.md`]. | Not used. Own `E/crash-recovery.ts`, `E/resume-policy.ts`. | SS |
| Reaper | `reapDetachedRuns`, `probeRunExit`, `pruneJournals`, `reclaimSandbox` end runs that nobody returns to [D `D/sandbox/reaping.md`, `reaping-advanced.md`]. | Yes. | Own `E/worktree-maintenance.ts`. | SS |
| Detach or cancel | A Stop must send its intent on its own path. On a provider that cannot kill, a cancel destroys the sandbox [D `D/sandbox/takeover.md` "Detach vs cancel"]. | Yes. | `RUN_CANCEL_REASON`: `E/external-harness-runtime.ts:265`. | HI |
| Cloudflare edge | A Worker, a Durable Object run log and a container [D `D/sandbox/cloudflare*.md`]. | Not for a desktop app. | Not used. | none |

## 5. What this part gives the later tickets

- **Storage and streaming.** Three contracts can sit on the Control store: the chat stores, a
  `StreamDurability`, and (for `@tanstack/ai-harness`) a `LogStore`. Each has a conformance suite.
  Only memory backends ship.
- **A stored CLI transcript loses data** that the live stream has: reasoning, custom events, and the
  order of text between tool calls. The map must decide which copy is the authority.
- **Git in the chat.** TanStack AI gives file events, file diffs against the start commit, and
  workspace checkpoints with fork. It has no Tool for a commit, a branch or a pull request
  [R `rg -i "pull request|git commit|git push"` in `P/ai-harness/src/first-party` and
  `P/ai-sandbox/src`: no match].
