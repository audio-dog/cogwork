# Harness interaction module: prototype results (#1735)

Prototype, not for `main`. Code: `packages/engine/prototype/harness-interaction/`. Runner: `node_modules/.bin/tsx run-case.ts <codex|claude> <n...>`. Raw logs and `results.jsonl` in `out/` (gitignored).

Labels: **[R]** ran against the real Harness, **[S]** read in source, **[I]** inference.

## Interface as it ran (PO-11)

`send`, `stop`, `answer`, `markItem`, `stopItem`, `request`, `release`, `archive`, `view`, `feed`, `boot`, `setContinueAfterRestart`, `liveThreads`. Test-only: `markArchived` (case 19).

Changes the cases forced:

| Change | Why | Where |
|---|---|---|
| `sessions.list({ withArchived: true })` at boot | Archived threads were not listed, so the continuation rule of PO-43 never saw them [R, case 19] | `harness-interaction.ts` |
| Daemon spawned as `node --import tsx/esm`, not `.bin/tsx` | The wrapper forks; SIGKILL of a case missed the daemon [R, case 21] | `client.ts` (test harness only) |
| One turn = one input with two runs and one settlement | The old check counted `harness.operation.resumed` only [R] | `cases-daemon.ts` |
| Boot is all-or-nothing | One thread's failed resume stops the whole daemon [R, case 18] | not changed; see finding F1 |

## Results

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
| 16 (+17) SIGTERM daemon during turn; next start continues with continuation message | passed (6/6) | passed on offline recheck of 19:07 data; live rerun blocked (A1) | R |
| 18 daemon stops before Harness takes input; first input goes again | **FAILED** (F1) | passed (earlier run) | R |
| 19 archived thread does not continue | passed | not proven on Claude (A1) | R |
| 20 three continuations in a row, then stop | passed | passed (earlier run) | R |
| 21 SIGKILL daemon with background command; no old process alive; new host takes log | passed | not proven on Claude (A1) | R |
| 22 memory of live process and children | passed (293 MB process + 326 MB children at start; 195 + 166 after a 32 s turn; children include the user's MCP servers) | passed (earlier run) | R, I on attribution |

## Findings

**F1. Boot dies when a first turn never reached the Harness (case 18, Codex).** The daemon stopped before Codex took the first input. Codex had recorded its thread id but written no rollout. At the next start `thread/resume` failed with `no rollout found`, and the boot raised, which stopped the daemon [R]. Expected by PO-44: the first input goes again on a new thread. Needed:
- resume with no rollout → start a new thread, send the first input;
- boot isolates failures per thread, one thread cannot stop the others.

**F2. PO-62 is not "the request part goes".** Prototype has no user of `liveTurn.request` / `onSteer` / `getLiveTurn` [S, grep of `prototype/`]. Production does: the `ai-claude-code` patch calls `liveTurn.request` at `patches/@tanstack__ai-claude-code*.patch` lines 124 and 173, and `packages/claude-code/src/harness.ts:438` uses it [S]. Dropping the request lines from `@tanstack/ai` and `@tanstack/ai-harness` (AI d.ts 13–22, 36–38; src 124–139, 150–156; harness `'adapter-request'` widening; branch at src 382–388) also needs a change to the `ai-claude-code` patch. Steer lines have one production user, a test [S]. `docs/agents/dependency-updates.md` says the four patches move together [S].

**F3. PO-41 orphans on Claude.** Before the loader fix, `sleep 120` and `sleep 30` from Claude Bash survived SIGKILL of the Harness process [R, `claude-case-21` 19:11 run]. Codex after the fix: no old process alive [R]. Claude after the fix: not run (A1).

## Open

**A1. Claude Code could not authenticate in this session.** Reruns at 20:43–20:47 and 20:45 returned `Not logged in · Please run /login` as the Harness reply, for cases 16, 19 and 21 [R, `results.jsonl` DB text]. The 19:07–19:11 run had auth. Cases 19 and 21 on Claude need a rerun from a logged-in shell: 19 checks the `withArchived` fix (Codex 19 already passes with it); 21 checks the loader fix (Codex 21 already passes with it). Case 16 has an offline pass on the 19:07 data with the corrected predicate [R].

**A2. Case 12 is a read, not a run.** Source read by a read-only subagent; see F2.

## Decisions that must change (for dated comments on #1698)

- **PO-62:** the request part has a production user (`ai-claude-code`). Goes only with an `ai-claude-code` change. [F2]
- **PO-43 / PO-44:** resume without rollout starts a new thread and sends the first input. Boot isolates per-thread failure. [F1]
- **PO-41:** orphan stop is verified for Codex only. [F3, A1]

## Not in this note

Task-level decisions (ticket close, map update, comments on #1696, #1531, #1532) are left to the owner of #1735.
