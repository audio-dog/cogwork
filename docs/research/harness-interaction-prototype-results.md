# Harness interaction module: prototype results (#1735)

Prototype, not for `main`. Code: `packages/engine/prototype/harness-interaction/`. Runner: `node_modules/.bin/tsx run-case.ts <codex|claude> <n...>`. Raw logs and `results.jsonl` in `out/` (gitignored).

Labels: **[R]** ran against the real Harness, **[S]** read in source, **[I]** inference.

## Interface as it ran (PO-11)

`send`, `stop`, `answer`, `markItem`, `stopItem`, `request`, `release`, `archive`, `view`, `feed`, `boot`, `setContinueAfterRestart`, `liveThreads`. Test-only: `markArchived` (case 19).

Changes the cases forced:

| Change | Why | Where |
|---|---|---|
| `sessions.list({ withArchived: true })` at boot | Archived threads were not listed, so the continuation rule of PO-43 never saw them [R, case 19] | `harness-interaction.ts` |
| Boot starts each thread on its own; a failure is logged, not raised | One thread's failed resume stopped the whole daemon [R, case 18] | `harness-interaction.ts` |
| Codex: `thread/resume` → `no rollout found` starts a new thread | The first input never reached Codex, so no rollout exists [R, case 18] | `codex-driver.ts` |
| Claude: a `result` with `num_turns: 0` does not end the turn | On resume the CLI emits an empty `result` before it reads the input; it settled the continuation with no work [R, case 21] | `claude-driver.ts` |
| Daemon spawned as `node --import tsx/esm`, not `.bin/tsx` | The wrapper forks; SIGKILL of a case missed the daemon [R, case 21] | `client.ts` (test harness only) |
| One turn = one input with two runs and one settlement | The old check counted `harness.operation.resumed` only [R] | `cases-daemon.ts` |

## Results

Every case below ran against the real Harness. Claude runs from a logged-in terminal (see A1).

| Case | Codex | Claude | Label |
|---|---|---|---|
| 1 two turns, one process, true exit | passed | passed | R |
| 2 two threads run at once, own processes | passed | passed | R |
| 3 idle stop, next turn resumes Session | passed | passed | R |
| 4 (+7) background command keeps process; events between turns reach log | passed | passed | R |
| 5 release ends process and background command | passed | passed | R |
| 6 inputs that differ from live process | passed | passed | R |
| 8 request in a turn held by live Session | passed | passed | R |
| 9 request with no turn running (background Subagent) | passed | passed | R |
| 10 request from a Tool handler outside `chat()` | passed | passed | R |
| 11 Stop while request waits | passed | passed | R |
| 12 patch lines with no user | see F2 | see F2 | S |
| 13 (+14) SIGKILL during turn, background, open request; next message resumes | passed | passed | R |
| 15 "Always allow" survives restart (Claude) | n/a | passed | R |
| 16 (+17) SIGTERM daemon during turn; next start continues with continuation message | passed | passed | R |
| 18 daemon stops before Harness takes input; first input goes again | passed after F1 fix | passed | R |
| 19 archived thread does not continue | passed | passed | R |
| 20 three continuations in a row, then stop | passed | passed | R |
| 21 SIGKILL daemon with background command; no old process alive; new host takes log | passed | passed after F4 fix | R |
| 22 memory of live process and children | passed (293 MB process + 326 MB children at start; 195 + 166 after a 32 s turn; children include the user's MCP servers) | passed | R, I on attribution |

Regression after the driver fixes: Codex 16, 19, 21 and Claude 1, 3, 16, 18, 19 pass again [R].

## Findings

**F1. A first turn that never reached Codex (case 18).** The daemon stopped before Codex took the first input. Codex had a thread id but no rollout. At the next start `thread/resume` failed with `no rollout found`, and the boot raised, which stopped the daemon [R]. Fixed in two parts: a resume with no rollout starts a new thread and sends the first input (PO-44); the boot handles each thread on its own, so one failure stops no other thread [R].

**F2. PO-62 is not "the request part goes".** Prototype has no user of `liveTurn.request` / `onSteer` / `getLiveTurn` [S, grep of `prototype/`]. Production does: the `ai-claude-code` patch calls `liveTurn.request` at `patches/@tanstack__ai-claude-code*.patch` lines 124 and 173, and `packages/claude-code/src/harness.ts:438` uses it [S]. Dropping the request lines from `@tanstack/ai` and `@tanstack/ai-harness` (AI d.ts 13–22, 36–38; src 124–139, 150–156; harness `'adapter-request'` widening; branch at src 382–388) also needs a change to the `ai-claude-code` patch. Steer lines have one production user, a test [S]. `docs/agents/dependency-updates.md` says the four patches move together [S].

**F3. PO-41 orphans.** With the old runner, `sleep 120` and `sleep 30` started by Claude Code's Bash tool survived SIGKILL of the Harness process [R]. With the module's orphan stop and the boot's record (PO-35), no process of the old daemon is alive after the next start, on both Harnesses [R, case 21].

**F4. Claude Code emits an empty `result` on resume (case 21).** After the daemon was killed mid-turn, the resumed CLI sent `init`, then a `result` with `num_turns: 0` and `duration_api_ms: 0`, and only then ran the continuation input [R, wire log]. The driver ended the turn on that `result`, so the continuation settled `completed` with no work, and the real turn ran as events between turns. Fix: a `result` with `num_turns: 0` does not end a turn [R]. A firmer rule ties the end of a turn to the input it sent [I].

## Open

**A1. Claude Code login depends on the shell.** From the agent's sandboxed shell, Claude Code replied `Not logged in · Please run /login` [R]. From the maintainer's terminal it ran. A runner for #1531 must start Claude Code where its login is reachable.

**A2. Case 12 is a read, not a run.** Source read by a read-only subagent; see F2.

## Decisions that must change (for dated comments on #1698)

- **PO-62:** the request part has a production user (`ai-claude-code`). It goes only with an `ai-claude-code` change. [F2]
- **PO-43 / PO-44:** a resume with no Harness session starts a new one and sends the first input. The boot isolates each thread. [F1]
- **PO-16 / PO-44:** the adapter ends a turn on a frame of that turn only. A frame the Harness emits at resume is not a turn end. [F4]

## For the other tickets

- **#1696 (live turn PR):** F2.
- **#1531 (test set):** cases 1–22 above as the list; add F1 (no rollout at resume) and F4 (empty result at resume) as their own cases.
- **#1532 (target structure):** module files `harness-interaction*.ts`, `harness-process.ts`, `driver.ts`, `codex-driver.ts`, `claude-driver.ts`. `@tanstack/ai-sandbox` is not in the process path (PO-20, PO-21).
