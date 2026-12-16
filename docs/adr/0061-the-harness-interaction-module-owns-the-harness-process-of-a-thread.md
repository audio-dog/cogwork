# 0061 — The Harness interaction module owns the Harness process of a thread

- **Status:** accepted
- **Date:** 2026-12-15
- **Decided in:** [#1698](https://github.com/audio-dog/cogwork/issues/1698), with the maintainer. The
  resolution comment on that ticket has the table of decisions (PO-01 to PO-63) and each fact with
  its source.
- **Builds on:** ADRs [0052](./0052-a-thread-has-one-permission-mode-and-each-harness-enforces-it.md),
  [0053](./0053-the-end-of-a-turn-is-not-the-end-of-the-work.md),
  [0055](./0055-a-thread-is-the-conversation-and-a-run-is-a-record-of-unattended-work.md),
  [0056](./0056-the-thread-store-holds-the-conversation-and-a-client-follows-it-by-cursor.md) and
  [0058](./0058-the-daemon-serves-the-cogwork-tools-from-one-mcp-endpoint.md).
- **Amends:** ADR 0053: the owner of the Harness process sets no time limit on background work. ADR
  0058: the token lives as long as the Harness process.
- **Changes:** the glossary terms **External Harness runtime**, **Drain** and **Session**. Each
  entry has a dated note. The mechanism stays on `main` until the build ticket that replaces it
  closes.
- **Not verified:** the module did not run in the engine.
  [#1735](https://github.com/audio-dog/cogwork/issues/1735) runs it before the build depends on it.
- **Amended by:** ADR
  [0070](./0070-the-harness-layer-is-a-package-and-one-table-of-imports-holds-the-modules-of-the-engine.md)
  (2026-12-16). The Harness interaction module is in the package `harness`. Of the workspace
  packages, that package imports only `contracts`, so it cannot import the code of a Run, of a Claim
  or of the queue. The record of the processes that the module started is one file at the root of
  the Data folder.
- **Amended by:** ADR
  [0071](./0071-cogwork-gives-a-harness-four-things-and-reads-no-agent-file-of-the-person.md)
  (2026-12-16). `@tanstack/ai-sandbox` does not stay for another thing: it goes. The Engine gives an
  adapter the Permission mode, the MCP servers, the instructions and the Skills as data, and the
  adapter writes each one in the native form of its Harness.

## Context

Three things are state of a Harness process and end with it: the answer "Always allow this
session", a command that the agent leaves in the background, and a Subagent of the Harness (ran on
Codex in [#1520](https://github.com/audio-dog/cogwork/issues/1520); read in source for the others).
The chat keeps these features, so a Harness process must live longer than one turn.

On `main` the engine makes a new adapter and a new sandbox for each Run and destroys the sandbox at
the end, so no process lives longer than one Run. Earlier decisions left the owner open:

- A Harness adapter runs one turn on a connection that an owner gives it.
- One module holds the connection, the `@tanstack/ai-harness` session and the list of background
  work, and it computes the activity (ADR 0053).
- The owner of the Harness process makes and revokes the token of the Tool endpoint (ADR 0058).

Read in source, at `@tanstack/ai-harness` 0.8.0 with the Cogwork patch and `@tanstack/ai-sandbox`
1.7.2:

- The host and the session of the package own no process and no connection. A session calls `chat()`
  one time for each turn.
- `withSandbox` runs for each `chat()` call and always destroys the sandbox on an abort.
- A request of an adapter is a wait inside one `chat()` call. The package refuses a wait outside an
  operation, and a wait is in the memory of one host.
- After a stop with `recoverable: true`, the next host runs the same input again as a new operation.

The reference is t3code (read in source at `61ee644f`). Its `ProviderSessionManager` is separate
from its orchestrator, so the orchestrator must tell it when a turn starts and ends. A process with
no work stops after 2 minutes. Background work that ends with the process keeps the process with no
limit; the limit of 4 hours is only for a hold that the work would survive. A request that arrives
when no turn runs is declined. This is a **borrow**.

Ran on the machine of the maintainer: a Claude Code process with no prompt uses 148 MB, and four
MCP servers of the person below it use 387 MB more; a `codex app-server` process uses 44 MB. Claude
Code ends when its stdin ends, and its MCP servers end with it. 17 `cursor-agent` processes with
parent 1 were alive, the oldest for 11 days.

## Decision

### One module, and no second owner

The **Harness interaction** module owns the Harness process. A caller names a thread, never a
process: the interface has no `open`, `close` or `isLive`. It has: send a message, stop, answer a
request, mark or stop one item of background work, make a request, release the process, and read
the state of the thread. **Put the decision where the information is:** the lifetime of a process
depends on the turn, the requests and the background work, and this module has them.

- One Harness process serves one Session, and a thread has one **live Session** at most.
- One fiber for each live Session, in a `FiberMap` with the thread id as the key, owns one `Scope`:
  the token, the process, the connection, the reader, and one handle of the package session. It
  applies the commands of its thread in order.
- A turn runs in the scope of its live Session, not on the fiber of its caller. An interruption
  never means "cancel"; only the stop command cancels a turn.
- `@tanstack/ai-harness` gets one adapter object for all threads. For each turn it finds the live
  Session by `threadId`. It holds no process.
- The live Session is the one reader of its connection, at all times. So an event that arrives when
  no turn runs is not lost.

### The process and its inputs

- The scope of the live Session owns the process. `withSandbox` does not.
- The module starts the process through `ChildProcessSpawner`, with the working folder and the
  environment as explicit values. `@tanstack/ai-sandbox` is not in the path of a Harness process.
- The launch inputs of a process are data. Each adapter declares which inputs it can change in a
  live process. Before a turn, the module compares the inputs of the turn with the live process: it
  uses the process, or the adapter changes the input in the process, or a new process resumes the
  Session.

### When the process stops

- A process starts only for a turn. The module does not start one by itself.
- A process stays for what ends with it: a turn that runs, a request that waits, and each item of
  background work in the process, marked or not. The hold of a thread (the activity) and the hold
  of a process are two things: a dev server does not make a thread _working_, but it keeps the
  process.
- With none of these, the process stops after 2 minutes. The time is the same for each Harness. An
  "Always allow this session" answer ends with the process, and Cogwork shows nothing.
- Background work has no time limit from Cogwork.
- Settle, archive and delete stop the process immediately, with its background work. Snooze does
  not. "Restart the agent session", `/clear`, a change of the Harness and a force stop do the same
  through one release command.
- While background work runs, Cogwork refuses a change that needs a new process. The control is
  disabled and shows the cause.
- The stop order is: the close of the adapter, then SIGTERM, then SIGKILL, each with a time limit.
- The module records each process that it starts. At boot, the daemon stops each recorded process
  that is alive. **Test what fails silently.**

### When the process ends with no request

"The Harness process ended" is one event in the log, with its reason. Lost background work, a
request that cannot be answered, and an "Always allow this session" answer that is gone are derived
from it. **Name the authority; derive the rest.**

The turn that runs fails, each open request ends, and the background work is lost. If work that
held the thread was lost, a chat thread continues (ADR 0053). The module starts no new process by
itself: the next turn does.

### A daemon stop and the next start

- A daemon stop closes the host of the package with `recoverable: true`, then stops the processes.
  It does not wait for a turn, and it writes nothing.
- The boot writes the event above for each thread that had a process, after a clean stop and after
  a crash. It is one path for the two cases.
- The module then opens only the threads that continue: a chat thread with the setting on, and the
  thread of a Run (ADR 0055). A thread that is archived, settled or snoozed does not continue.
- The continuation message replaces the input only when the Harness took the input before the stop.
  If not, the first input goes again.
- After 3 continuations in a row, each less than 5 minutes after the one before, a chat thread
  stops with an error row, and a Run ends as failed.

### The token and the Tools

The token of ADR 0058 is made when the process starts and revoked when it ends. No process lives
longer than the daemon, so no process has an old address. An adapter gives no tool to `chat()`, so
the tool bridge of TanStack AI does not start.

### Requests

The live Session holds each open request of its thread. A request has three sources: the adapter
in a turn, the adapter when no turn runs, and a Tool that waits for a person. Each one is a request
like each other, and a thread with an open request is _waiting for a person_. A request is two
events in the log: it opens, and it ends with a reason. The known limit stays: a request lives in
the memory of one daemon, because the call that waits in the Harness process is not durable either.

### Terms

- **Harness interaction**: the module of the shared layer that owns the Harness process of a
  thread.
- **Harness process**: the process of one Harness that serves one Session.
- **live Session**: a Session that has a Harness process.

## Considered options

- **A separate owner below the module, as in t3code.** Rejected. The module must then report each
  start and end of a turn to the owner, and two modules hold one lifetime.
- **One process for each Harness that serves all threads,** as t3code has for Codex. Rejected. The
  working folder, the environment and the token belong to one thread, and a crash loses each
  thread.
- **The process in the adapter object,** as the Codex probe had. Rejected. Nothing stops it, and it
  dropped each event between turns.
- **A sandbox of `@tanstack/ai-sandbox` for the life of the process.** Rejected. Its handle reports
  exit code 0 for a process that a signal stopped (ran), and ADR 0052 leaves Cogwork no sandbox of
  its own.
- **`RcMap`.** Not taken. It fixes the idle time when the entry is made, and what keeps a process
  is a fact of the process, not a borrow of a caller.
- **A limit of 4 hours on background work.** Rejected by the maintainer. t3code has no such limit
  for work that ends with the process, and a limit stops a dev server that the person started.
- **A longer idle time for a process that holds an "Always allow this session" answer.** Rejected
  by the maintainer: one rule is simpler, and t3code has one rule.
- **A request as a wait of the package.** Rejected. The Tool host is not in a `chat()` call, and a
  request can arrive when no turn runs.
- **`host.resumePending` at boot.** Not taken. It takes each log with no owner, and the decision is
  for each thread.
- **A process that lives longer than the daemon.** Rejected. Each Harness ends when its stdin ends
  (ran).

## Consequences

- **"Always allow this session" holds until the thread has no work for 2 minutes.** t3code has the
  same behaviour.
- **A request from background work shows when no turn runs.** This is more than t3code has. If a
  Harness cannot keep such a request open, Cogwork declines it and shows a row that says so.
- **The limit of a Run is the only time limit on held background work.**
  [#1528](https://github.com/audio-dog/cogwork/issues/1528) decides it. The recommendation for that
  ticket: the end of a Run releases the processes of its threads.
- **The `request` part of the live turn patch has no user,** and it goes when #1735 passes. The
  steer part stays.
- **`@tanstack/ai-sandbox` leaves the path of a Harness process.**
  [#1532](https://github.com/audio-dog/cogwork/issues/1532) decides if it stays for another thing.
- **On Claude, the end of plan mode needs no new process** if `setPermissionMode` works as t3code
  uses it. It did not run.
- **On Cursor, a command of the agent can stay after a crash of the Cursor program.** The SDK
  starts the shell of the agent in its own process group (ran, in
  [#1705](https://github.com/audio-dog/cogwork/issues/1705)), and the record of processes does not
  name it.
- **Deletion is part of the build:** the sandbox for each Run in the External Harness runtime, and
  the grace window of the Drain for a turn.
