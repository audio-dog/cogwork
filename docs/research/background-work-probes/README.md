# Probes for background work, the wake turn and the mark Tool

PROTOTYPE code for
[Prototype background work, the wake turn and the mark Tool on each Harness](https://github.com/audio-dog/cogwork/issues/1718).
It is on a research branch and it is never merged. The result note is
[`../background-work-and-wake-turn.md`](../background-work-and-wake-turn.md).

Each probe drives the real Harness through one `@tanstack/ai-harness` session, on the patched
packages that Cogwork installs. The Harness process lives in the adapter object for the life of the
thread, as the Codex probe of the transport ticket did with `PROCESS=session`.

## Layout

| Folder    | Content                                                                             |
| --------- | ----------------------------------------------------------------------------------- |
| `shared/` | The list of background work, the function that computes the activity, and its test. |
| `claude/` | The probe adapter on the Claude Agent SDK, the driver, and the output of each case. |
| `codex/`  | The probe adapter on `codex app-server`, the driver, and the output of each case.   |
| `cursor/` | The probe adapter on `@cursor/sdk` in a child process, the driver, and the output.  |

Each Harness folder has `out/<case>.log` (the full output of the last run of a case) and
`FINDINGS.md` (the tables and the labels).

## How to run

Use the Node.js of the repository: `<repository>/node_modules/.bin/node` (26.13).

```sh
cd docs/research/background-work-probes
../../../node_modules/.bin/node --test shared/          # the activity function
cd claude && npm install --ignore-scripts && ../../../../node_modules/.bin/node real-claude.mjs <case>
```

A driver loads the TanStack AI packages from `PACKAGES_FROM` (a list of folders that have
`node_modules/@tanstack/*`, with `:` between them). The default is the packages of this repository:
`packages/claude-code:packages/codex-cli:packages/cursor-acp:packages/engine`.

## Rules for each probe

1. **One session.** Each case goes through `createHarnessHost(...).open(defineHarness(...))` and
   `session.send`. A raw script with no session is permitted only to read a wire fact first; label
   that result "ran, with no session".
2. **Labels.** Each claim in `FINDINGS.md` has one label: **[R]** ran, **[S]** read in source,
   **[D]** read in docs, **[I]** inference. For [R], name the log file. For [S], give the file and
   the line.
3. **Facts.** The adapter reports what the Harness says about background work as the facts of
   `shared/background-work.mjs` (`background.started`, `background.marked`, `background.reported`,
   `background.ended`, `process.ended`). The driver records them with the facts of the session
   (`turn.started`, `turn.ended`, `request.opened`, `request.closed`) and prints the activity after
   each fact.
4. **No patch.** A probe must not change `node_modules` or a patch file. If a case cannot pass
   without a change to `@tanstack/ai` or `@tanstack/ai-harness`, stop that case and report the seam
   that failed.
5. **Small usage.** Use the smallest model of the Harness that passes the case. Use short commands
   (`sleep 20`, not a build).
6. **Language.** Write `FINDINGS.md` in ASD-STE100 Simplified Technical English with the terms of the
   glossaries. A **Harness** is the external CLI. Write `@tanstack/ai-harness` in full for the package.

## What the session layer gives (read in source, `@tanstack/ai-harness` 0.8.0 with the Cogwork patch)

These are the mechanisms that each probe must run. The paths are below
`packages/claude-code/node_modules/@tanstack/ai-harness/src/`.

- **A turn that no person started.** `PluginSessionApi.note(text, { wake: true })` writes a follow-up
  input with `wake: true`, and its user message gets `metadata.harness.wake: true`
  (`commands.ts` 86–95, `session/requests.ts` 1166–1176, `types.ts` 250–259). A client cannot set
  the mark (`protocol.ts` 247). A session plugin (`definePlugin`) gets this API.
- **A steer in delivery.** While `deliver` of `onSteer` waits, the id of the steer is in `joining`,
  and `cancelInput` and `cancel` of the steer answer `rejected` (`session/inputs.ts` 560–566,
  `session/requests.ts` 837–843). When `deliver` rejects, the steer stays in the queue with no
  mark. At the end of the turn, `requeueWaitingSteers` runs each steer with no abort request as the
  next turn (`session/requests.ts` 1344–1379).
