# Engine glossary: Runs

Part of the [engine glossary](./GLOSSARY.md).

**Workflow runner**:
The unit that executes one admission: claim, prepare the Run, resolve and persist the Run Plan, dispatch the Harness, record events, decode the document-derived Operation result, freeze and execute the Action plan, then complete the Run and route a hand-off or Stop. It orchestrates; the decisions sit in **Run Plan resolution** and **Run completion**.
_Avoid_: Executor, fixed pipeline, stage runner

**Run preparation**:
The step between claim and dispatch that ensures the checkout, chooses the Session, provisions the instruction layers, runs Harness preflight, and gathers the facts Run Plan resolution decides over. It owns every side effect a Run needs before it starts; it makes no decision about the Plan's contents.
_Avoid_: Setup, bootstrap, Run Plan resolution (the decision this step feeds)

**Run completion**:
The decision, taken from a Run's result and the item's coordination view, of what follows: retry, exhaust, park stuck, fan out, complete, or hand off. One decision serves a fresh Run, a resumed Action plan, and a review-plan refresh, so the failure counters and park reasons are applied in one place. An accepted Run always settles. A typed failure or a defect after the Claim is an input to this decision. It records one failed attempt and settles the Run `failed` or `exhausted`. An interruption settles the Run `interrupted` and records no attempt (ADR 0016).
_Avoid_: Outcome handling, completion closure, failure policy (one input to it), disposition
_Note (2026-12-10)_: ADR [0053](../../docs/adr/0053-the-end-of-a-turn-is-not-the-end-of-the-work.md) changes the target: a Run does not end while the **activity** of its session is _working_ or _waiting for a person_. "Settles" in this entry is not the activity. This entry describes the code on `main` and changes with the build.

**Refused result**:
The typed reason the engine does not accept an **Operation result**. Its kinds are: the agent's text holds no valid JSON value, the text is not valid JSON because JSON content, a stray closing bracket, or a second object follows the one object (the position where the object ends and the text that follows), the result does not match the schema (each issue's path and message), the action plan refuses it (the plan's message), pull request readiness declines it (the readiness reason), the agent did not publish the pull request: after a Run whose Operation names _Agent publishes the pull request_, the Work item has no open pull request for the Run's branch on the Workspace base branch (the branch, the base, and the head or base that was found; the agent text tells the next attempt to call the `publish-pull-request` tool), the Harness stream fails before it gives a result, and a writable Run reports `stuck` for the first time on one source revision. After that first `stuck`, the next attempt continues the same Session: the agent text says to correct the suspected cause and let CI prove it, or to run the failed CI jobs again. A second `stuck` parks the item. A `read-only` Run parks at its first `stuck`. Each kind has two renderings. The agent text tells the next attempt what to change, through the `previous-result-issues` Run Plan resource. The person text is plain language for the attempt record and the `Exhausted` park reason that Attention shows; it never holds an Effect `Cause` dump. A refused result is a failed attempt, so three in a row make the item _exhausted_.
_Avoid_: Refused claim (a claim coordination will not accept), decode issues (only one kind), error string
_Note (2026-12-14)_: ADR [0057](../../docs/adr/0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md) removes this term. The `result` Tool checks the value in the call and returns each issue as a Tool failure, so the agent corrects it in the same turn. A thread of a Run that is idle with no result gets 2 reminders, and then the Run ends as failed. This entry describes the code on `main` and changes with the build.

**Run recorder**:
The one seam a run's harness events cross between the harness runner and everything that reads them. Recording is one act with four parts: assign the event's sequence, encode it as a run event, append it to the run ledger (capturing an opaque session handle when one rides the event), and publish the same moment as run activity. Reads come back through the same seam — a settled run replays as run activity for the drill-in, and a session's events decode for the transcript fold — so live and replayed activity are identical by construction. The recorded-event codec is shared only with the replay harness, which needs the same decode boundary.
_Avoid_: Run ledger (the store it writes to), daemon event bus (the transport it publishes on), event log, persistence (the TanStack adapter the session store hands the provider runner)
_Note (2026-12-14)_: ADR [0056](../../docs/adr/0056-the-thread-store-holds-the-conversation-and-a-client-follows-it-by-cursor.md) removes this term. `@tanstack/ai-harness` writes the events of a turn to the session log in the **Thread store**, and a client reads them by cursor. Thread events do not go through the daemon event bus. This entry describes the code on `main` and changes with the build.

**Session store**:
The place sessions are minted and the read model a runner pulls a session's history from, given a `SessionId`. `mint` takes a harness name and the harness service's kind lookup, chooses the session kind from that runner's declaration, and inserts the row — owned-transcript for the provider runner (the run ledger holds the conversation), opaque-handle for a CLI harness (the harness holds its own history, with a null handle until one is captured). The Workflow runner asks for a session and never names a kind itself. It hands the provider runner a real `@tanstack/ai-persistence` adapter (`persistence`) that the runner runs under via `withPersistence`. Its **message store** is a ledger projection: `loadThread` folds the session's transcript out of the run ledger — every event across the runs that share the session (oldest run first), including terminal structured results, projected into ordered model messages — and `saveThread` is a no-op, because the run recorder already appends every event, so the event-sourced ledger stays the one source of truth. Beside the message store sit process-scoped **run** and **interrupt** stores that wire durable pause/resume ahead of the interactive phase; they live in memory, matching the run ledger's own durability, and a persistent ledger backend will carry them too. `resumeHandle` still hands back the session's opaque handle, the thing a CLI runner needs to resume its own history. An empty transcript is `[]` and an unhandled session is a null handle, never a failure. There is no second transcript store: the run ledger is the only place a conversation lives.
_Avoid_: Message store (that's the persistence library's term for the one piece of the adapter), transcript database, second store

**Session resume**:
A new Run and new native invocation that continue an existing Session. Cogwork sends the Session's `SessionId` as TanStack `threadId`; an opaque native handle, when present, goes only into the adapter's native `modelOptions.sessionId`. A resume never continues the old Run.
_Avoid_: Retry (why the new Run started), replacement Run (one recovery reason), Run takeover (continuation of the same invocation)

**Retry**:
The control plane starting another Run after a retryable failure. The new Run can resume the failed Run's Session, but retry describes failure policy, not conversation identity. A retry waits one minute after the first failed attempt and two minutes after the second.
_Avoid_: Session resume, replacement Run, Run takeover

**Replacement Run**:
The new Run started after an interrupted or crashed Run. It can resume the same Session, but it starts a new native invocation with a continuation Message that treats the prepared Worktree as ground truth.
_Avoid_: Retry (interruption and crash are not attempts), Run takeover
_Note (2026-12-10)_: ADR [0055](../../docs/adr/0055-a-thread-is-the-conversation-and-a-run-is-a-record-of-unattended-work.md) removes this term. A Run continues in its thread after a daemon restart, with a continuation message on the Session of the Harness. This entry describes the code on `main` and changes with the build.

**Run takeover**:
A successor driver adopting the same live native invocation and continuing the same Run after driver loss. It requires an exact delivery log, persistent native status, durable cancellation, distributed locking and fencing, and scheduled reaping. Cogwork does not enable it.
_Avoid_: Session resume, retry, replacement Run, human attach

**Harness switch**:
A run selecting a different harness from the branch's latest session. It begins a new session with the full operating instructions while preserving the worktree, branch, code progress, claim, and historical run records; only conversation continuity is discarded. Switching back never resurrects an older session from that harness.
_Avoid_: Session migration, session transfer, cross-harness resume
_Note (2026-12-10)_: ADR [0051](../../docs/adr/0051-a-thread-keeps-its-conversation-when-the-harness-changes.md) changes the target for a thread: the new Session gets a selection of the earlier conversation. This entry describes the code on `main` and changes with the build.
_Note (2026-12-16)_: ADR [0068](../../docs/adr/0068-a-portable-handoff-gives-a-session-the-part-of-the-conversation-that-it-did-not-see.md) names that selection a **portable handoff** and changes the last sentence for a thread: a thread that goes back to a Harness resumes the earlier Session of that Harness, and that Session gets only the later turns.

**Run Plan resolution**:
The decision that combines the published Operation, Default settings, Operating Instructions, Work Context, contributions, Sandbox Policy, and the tool needs its Action entries declare into one immutable Run Plan — or into a **Run Plan rejection** with its reason when the machine cannot satisfy the Operation. It decides over facts Run preparation gathered and performs no side effect.
_Avoid_: Fixed Operation resolution, stage resolution, prompt assembly, decline (the runner's act on a rejection)

**Resource reference**:
A typed pointer from frozen Work Context prose to one resource in an external system, such as a Figma frame, derived by the Engine at admission. Each one makes a ready MCP server that **reads** its system — a **reader** — a required need of that Run. A reader the person has switched off does not count, and a link that no installed server reads makes nothing required. A server only declares which systems it reads, so the requirement stays the Engine's and no Plugin marks itself required. A required MCP server — a reader, or a server the Operation requires — is ready only when it answers MCP `initialize` and `tools/list`. The Tool gate sends both straight to the server with the bearer it holds, before the Engine accepts the Run Plan, so the bearer never reaches a Harness. This proves the server works, not the resource.
_Avoid_: Link, attachment, design spec, conditional need

**Action entry**:
One registered output action: its catalog row, the target it freezes, the write it performs if it has one, its phase in the Action plan's fixed order (approval, write, notify, terminal), and the Cogwork Tools a Run needs to use it. Registered once under its full catalog key; the Trigger and action catalog's action rows derive from the registry, so a row cannot exist without its entry. An entry can bring a Tool and make no write on a shared system: _Agent publishes the pull request_ gives the Run the `publish-pull-request` and `stack-state` Tools: the agent reads the facts of the stack and publishes during the Run. The row also gives the entry's **Workspace source**: where its target's Workspace comes from — the item, else the agent's choice (`item-else-agent`), or the agent's choice only (`agent`). The target producer reads the Workspace through that field, and the Operation result asks the agent for a Workspace only when the field says the agent chooses it.
_Avoid_: Action executor (one field), catalog row (one field), handler, action definition
_Note (2026-12-14)_: ADR [0057](../../docs/adr/0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md) removes this term with the Output actions. This entry describes the code on `main` and changes with the build.
