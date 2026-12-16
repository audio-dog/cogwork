# Cursor: the owner of the process, the end of the process, and the question Tool

PROTOTYPE, not for a pull request. A part of [the Cursor findings](./FINDINGS.md). The labels are the
labels of that file. This part is about the SDK with the hook (choice 1 of
[the three choices](./FINDINGS-choices.md)), apart from the question Tool.

## What the owner of the Harness process must give the module that computes the activity

The events between turns come from the connection to the child program, not from a `chat()` call.
The owner keeps the read of that connection open for the life of the thread.

**Events (the process to the owner, at each time):**

- `background.started { id, pid, command, description, toolCallId, startedInRun }`
- `background.ended { id, stopped, exitCode, signal, outputPath, activeRun }`. `activeRun` is the
  run of the SDK at that time, or `null`.
- `process.ended { reason }`: the stdout of the process closed.
- The start and the end of a Subagent come only in the events of a run (in a `chat()` call). The
  end of the run ends each Subagent of the run.

**Calls (the owner to the process):**

- `open`: start the process, and create or resume the SDK agent (`Agent.resume(agentId)`).
- `listBackground()`: `{ activeRun, shells: [{ id, pid, command, startedInRun, isAlive }] }`.
- `stopBackground(id)`: stop one shell. `stopAllBackground()`: stop each shell.
- `mark(id, mark)`: the handler of the mark Tool. It finds the item by the shell id or the pid.
- `abandonSteers()`: Stop, step (a).
- `closeAll()`: stop each shell, then end the process.

The calls are in `cursor-background-list.mjs`, `cursor-steer-delivery.mjs` and
`cursor-child-connection.mjs`.

**What the owner must do itself:**

- **Stop each kept shell before the process ends.** The SDK does not do it: after the end of its
  run the SDK does not know a kept shell [R] `P-term-nostop.log`.
- **Stop each shell at a Stop.** `run.cancel()` does not end a kept shell [R] `15.log`. It needs one
  call for each shell (`stopAllBackground()`). It does not need the end of the process.
  `run.cancel()` ends a Subagent and its command [R] `12-real.log`.
- **Start no wake for a shell that reports `stopped: true`** [R] `15.log`. t3code does the same
  [S] `.repos/t3code/packages/provider-cursor/src/server/adapter.ts` 1288–1289.
- **Cancel each wake that waits when a Stop comes** [R] `13.log`, `13-via-send.log`. t3code drops
  such a wake with a generation number [S] `adapter.ts` 1180–1181, 1300–1307, 1329–1337.
- **Keep the pid of each shell outside the process.** After a SIGKILL the shell continues, and only
  its pid (it is also the id of its process group) lets the owner stop it or watch it [R]
  `P-kill.log`.
- **Know why a shell stopped.** At the end of stdin and at SIGTERM, the child program sends
  `background.ended { stopped: true }` and then the process ends. The list then has no lost item,
  but the item ended because the process ended [R] `P-stdin.log`. The owner must record the reason
  (a Stop of the person, or the end of the process) [I].

## What ends with the process (PO-31, PO-40)

The child program had one background shell (marked `wait`, 35 s) and no turn. The shell is the
leader of its own process group, so it is not in the group of the child program [R] `P-kill.log`
(`processesBelowTheChild`).

| How the child ended            | What the adapter got                               | The shell                    | The command completed |
| ------------------------------ | -------------------------------------------------- | ---------------------------- | --------------------- |
| The end of stdin               | `background.ended` (stopped), then `process.ended` | Stopped by the child program | No                    |
| SIGTERM                        | The same                                           | Stopped by the child program | No                    |
| SIGTERM, no stop of the shells | `process.ended` only                               | **It continued**             | **Yes**               |
| SIGKILL of the process         | `process.ended` only                               | **It continued**             | **Yes**               |
| SIGKILL of the process group   | `process.ended` only                               | **It continued**             | **Yes**               |

- The adapter saw the end of the process 204 ms to 205 ms after the end of stdin and after
  SIGTERM, and 52 ms to 53 ms after a SIGKILL [R] the five `P-*.log` (`sawEndMs`).
- `background.ended` of a shell that the child program stopped has `signal: "SIGTERM"`.
- **Work that ends with the process:** the turn (the run of the SDK) and each request of the turn
  [R in the probes of the transport ticket]. A Subagent is a tool call of the run, so it ends with
  the run [I for the end of the process; R for a Stop, `12-real.log`].
- **Work that does not end with the process:** a background shell, when the process ends with no
  stop of the shell (a crash, a SIGKILL). It is not lost: it completes, and its output is in the
  terminal file. But no exit event comes, and the terminal file says `status: running` after the
  command ended [R] `P-kill.log`. `threadState` puts the item in `lost` with `held: true`. That is
  not correct for this kind of work.
- **`Agent.resume` in a new child** [R] the five `P-*.log`: the next turn started a new child, and
  it resumed the same agent id. The list of the new child had no shell. The agent replied that it
  does not know the state of the shell. The SDK gave no report of the lost or completed work.
- One of these runs passed with no patch of a TanStack AI package [R] `no-patch-P-kill.log`.

## The question Tool `ask-person` (case Q)

- The Tool is a custom tool of the SDK with the name `ask-person` (a hyphen is accepted). Its
  handler (`cursor-child-tools.mjs`) calls `liveTurn.request({ kind: "question" })`. The session
  gave `harness.wait.opened { kind: "question" }`, and the activity was `waiting-for-person` [R]
  `Q.log`.
- The call waited 330 s. Then `session.answer` closed the wait, the result reached the agent, and
  the agent replied `BLUE` [R] `Q.log`.
- The Tool needs the live turn (the two patches). With no live turn, the handler answers "No person
  is available to answer" [S] `cursor-child-tools.mjs`. Not run.
- **The time limits of the SDK that apply:**
  - No limit stopped the callback of a custom tool in 330 s [R]. The types give no limit for a
    custom tool [S] `options.d.ts` 232–250.
  - After 211 s with no event, the SDK sent `tool-call-started` again with the same `callId` [R]
    `Q.log` (`toolEvents`). The callback ran one time only. The types say that a checkpoint resume
    can deliver an unfinished custom tool call again, and that the two deliveries share one result
    [S] `custom-tools.d.ts` 29–32. The retry of the transport is on by default
    (`enableAgentRetries`) [S] `options.d.ts` 430–435. An adapter must ignore a second
    `tool-call-started` with a known `callId`. The probe adapter does not: it sent
    `TOOL_CALL_START` two times.
  - The Shell tool of the agent has its own time limit (`timeout` in the arguments, for example
    15000). It does not apply to a custom tool.
