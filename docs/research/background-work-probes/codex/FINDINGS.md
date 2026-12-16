# Codex: background work, the wake turn and the mark Tool

The Codex part of
[Prototype background work, the wake turn and the mark Tool on each Harness](https://github.com/audio-dog/cogwork/issues/1718).
PROTOTYPE code. It is on a research branch and it is never merged.

Labels: **[R]** ran (the log file is in `out/`), **[S]** read in source (file and line), **[D]** read
in docs, **[I]** inference.

The parts:

- [The native events of background work, and the mark Tool](./FINDINGS-events.md)
- [Stop with a steer in delivery, and the wake turn](./FINDINGS-stop-and-wake.md)
- [A call of a Cogwork Tool in each Permission mode, and `ask-person`](./FINDINGS-tools.md)
- [The owner of the Harness process](./FINDINGS-process.md)

## Versions and setup

- The CLI: `codex-cli 0.178.0` (`codex app-server`, JSON-RPC on stdio). The sign-in of the machine.
- The packages: `@tanstack/ai` 1.12.0, `@tanstack/ai-harness` 0.8.0, `@tanstack/ai-sandbox` 1.7.2,
  `@tanstack/ai-codex` 1.3.0, `@tanstack/ai-persistence` 1.2.0,
  `@tanstack/ai-sandbox-local-process` 1.0.1.
- Each case ran on the patched packages that Cogwork installs (`packages/claude-code` and
  `packages/codex-cli` of this repository): `out/<title>.log`. The cases that need no live turn also
  ran on the published packages with NO patch (`PACKAGES_FROM=/tmp/cw1718/published`):
  `out/no-patch-<title>.log`. Each log has one line `PACKAGES from …` and one line `LIVE TURN present`
  or `LIVE TURN ABSENT`.
- Node.js 26.13.0 (`node_modules/.bin/node` of the repository).
- The model: `gpt-6-luna`, reasoning effort `low`. It is the smallest model that was tried. Each case
  passed with it, so no larger model ran.
- Each case is one process, and one `@tanstack/ai-harness` session:
  `createHarnessHost(...).open(defineHarness(...))`, then `session.send`. The adapter has
  `process: 'session'`: the adapter object keeps the app-server of the thread across turns.
- The Permission mode is Full access (the default of a new thread, ADR 0052) unless the table names a
  different mode. The Codex values of each mode are those of ADR 0052 and of t3code
  (`.repos/t3code/apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts` 873–921 [S]).
- The Codex source is `.repos/codex` at commit `30c23de`. The clone has no tags, so an [S] claim
  about Codex is for that commit, not for the tag of 0.178.0.
- The method names and the shapes are from the schema of the installed CLI:
  `codex app-server generate-ts --experimental --out .schema/ts` [R]. The folder `.schema/` is not
  committed.
- Each case sends `features.default_mode_request_user_input: false` and
  `features.send_message_to_user_async: false` in the `config` of `thread/start`. Each log shows the
  line `-> request id=2 thread/start` with that config [R].
- The two `ask-person` logs of 330 s and of 300 s are from the code before the split into modules.
  Each other log is from the code as it is now.

```sh
cd docs/research/background-work-probes/codex
../../../../node_modules/.bin/node real-codex.mjs <case>     # one case
../../../../node_modules/.bin/node run-all.mjs               # each run, three at a time
../../../../node_modules/.bin/node run-all.mjs mark wake     # some runs, by the title of the log
```

## The probe

- `codex-probe-adapter.mjs`: the text adapter. Its parts are `codex-connection.mjs` (the process and
  JSON-RPC), `codex-background-observer.mjs` (the observer, the facts, the list and the stop of
  background work), `codex-turn-start.mjs`, `codex-turn-events.mjs`, `codex-turn-requests.mjs`, and
  `codex-turn-steers.mjs` (the steers and the Stop).
- `real-codex.mjs`: the entry of the driver. It runs one case.
- `codex-probe-setup.mjs`: the packages, the folders, the log, the facts, the assertions.
- `codex-probe-cogwork.mjs`: the layer of Cogwork above the session (the wake, the facts of the
  session, the Stop). `codex-probe-tools.mjs`: the Tools `mark` and `ask-person`.
  `codex-probe-report.mjs`: what a case prints at its end.
- `codex-cases-background.mjs`, `codex-cases-wake.mjs`, `codex-cases-stop.mjs`,
  `codex-cases-process.mjs`, `codex-cases-tools.mjs`: the cases.
- `run-all.mjs`: each run, with its environment, to `out/<title>.log`.
- `annotated-mcp-server.mjs`: the MCP server of case E. `raw-experimental-api.mjs`: the check of
  `experimentalApi`, with no session. `codex-logged.mjs`: the wrapper that records the start and the
  exit of the CLI.

A run of case P makes thread files in `~/.codex/sessions` (`ephemeral: false`, for `thread/resume`).
The other cases use `ephemeral: true`.

## The cases

Each case passed. No prompt changed because the agent did not follow an instruction. Each case
asserts the activity at each step, with the function of `../shared/background-work.mjs`. A log has
one line `FACT <type> <fields> -> <activity>` for each fact, and one line `ASSERT ok` or
`ASSERT FAILED` for each assertion.

| Case                                            | Result | What occurred                                                                                      | Log                                   |
| ----------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------- | ------------------------------------- |
| 7. A turn ends while a command runs             | passed | `item/completed` comes 17 s after `turn/completed`. The report starts a wake turn: `GOT 0 done-N`. | `background-wake.log`                 |
| 8. The mark Tool                                | passed | The id of the agent matches. The marked command holds the thread. `terminate` stops that one.      | `mark.log`                            |
| 8. The mark Tool in Supervised                  | passed | `item/started` has `processId: null`. The list of Codex gives the id, and it matches.              | `mark-supervised.log`                 |
| 9. A Subagent                                   | passed | It holds the thread with no mark. It ends 22 s after the turn. Codex does not wake the parent.     | `subagent.log`                        |
| 9, PO-05. A Subagent asks with no turn          | passed | The request has the thread id of the Subagent. Activity: _waiting for a person_. The host answers. | `subagent-approval.log`               |
| 9. With the feature `wake_on_agent_messages`    | passed | The same result as case 9. Codex starts no turn in the parent.                                     | `subagent-wake-flag.log`              |
| 10. `ask-person`, 330 s                         | passed | With `tool_timeout_sec: 600` the call waits 330 s. The answer reaches the agent.                   | `ask-person.log`                      |
| 10. The default time limit                      | passed | Codex ends the call after 300 s.                                                                   | `ask-person-default-timeout.log`      |
| 12. Stop with a steer: give up, cancel          | passed | The steer settles `aborted` and does not run. The window is 1 ms.                                  | `stop-with-steer.log`                 |
| 12. Stop with a steer: `turn/interrupt` first   | passed | The same result, with no window.                                                                   | `stop-with-steer-interrupt-first.log` |
| 12. The defect: only `session.cancel`           | passed | The session runs the steer as a new turn (`BRAVO`).                                                | `stop-with-steer-cancel-only.log`     |
| 12. The window, made 14 s long                  | passed | Codex takes the steer, and the agent replies `BRAVO`. The session has the steer as `aborted`.      | `stop-with-steer-window.log`          |
| 13. The wake turn (`note`), and a held queue    | passed | A wake turn releases no held queue. A wake during a turn is queued. A wake at a Stop is cancelled. | `wake.log`                            |
| 13. The wake turn (`session.send`)              | passed | The same. Each event of the input has the id that Cogwork made. The text is there one time.        | `wake-via-send.log`                   |
| 7. With the wake through `session.send`         | passed | The same result as case 7.                                                                         | `background-wake-via-send.log`        |
| 14. A message while only background work runs   | passed | The turn starts after 103 ms. The command continues, and ends 26 s later. Then a wake turn.        | `message-during-background.log`       |
| 15. Stop ends the turn and each item            | passed | `turn/interrupt` ends the turn only. `clean` ends the commands. No process stays. No wake turn.    | `stop-all.log`                        |
| P. SIGKILL (the process group)                  | passed | The commands STAY as OS processes with parent 1. `thread/resume`: the list is empty.               | `process-end-sigkill.log`             |
| P. SIGKILL (the app-server only)                | passed | The same result.                                                                                   | `process-end-sigkill-pid.log`         |
| P. SIGTERM                                      | passed | Codex ends each command, and exits with code 0. No OS process stays.                               | `process-end-sigterm.log`             |
| P. The end of stdin                             | passed | The same result as SIGTERM.                                                                        | `process-end-stdin.log`               |
| E1. Read-only Tool, Supervised                  | passed | No approval request. The Tool ran.                                                                 | `e1-supervised-read-only.log`         |
| E2. Open-world Tool, Supervised                 | passed | One `mcpServer/elicitation/request`. The person answers. The Tool does not run before the answer.  | `e2-supervised-open-world.log`        |
| E2. Open-world Tool, Auto-accept edits          | passed | The same result.                                                                                   | `e2-auto-accept-edits-open-world.log` |
| E3. Open-world Tool, Full access                | passed | NOT as the ticket expects: Codex sends one request, and the adapter accepts it.                    | `e3-full-access-open-world.log`       |
| E3. Full access with `approvalPolicy: "never"`  | passed | No request.                                                                                        | `e3-full-access-never-open-world.log` |
| E4. Open-world Tool, Auto                       | passed | No request to the client. The reviewer agent of Codex answers (`decisionSource: "agent"`).         | `e4-auto-open-world.log`              |
| `backgroundTerminals` with no `experimentalApi` | ran    | With no session. Each of the three calls answers `requires experimentalApi capability`.            | `raw-experimental-api.log`            |
| With no patch: 7, 8, 9, PO-05, 13, 14, 15, P    | passed | The same results. See the table of the patches.                                                    | `no-patch-*.log` (9 logs)             |
| With no patch: `ask-person`, a wait of 20 s     | passed | The answer reaches the agent.                                                                      | `no-patch-ask-person.log`             |

## The patches that each case needs

No case needs a new patch. No file of `node_modules` or of `patches/` changed. "With no patch" is a
run on the published packages: `@tanstack/ai/adapter-internals` there has no `getLiveTurn`, so the
adapter takes no steer and gives no request of a turn to the session [R, the line `LIVE TURN ABSENT`
of each `no-patch-*.log`].

| Case                                         | Needs the two patches                  | The run with no patch                                             |
| -------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------- |
| 7. A turn ends while a command runs          | no [R]                                 | `no-patch-background-wake.log`                                    |
| 8. The mark Tool, Full access                | no [R]                                 | `no-patch-mark.log`                                               |
| 9. A Subagent                                | no [R]                                 | `no-patch-subagent.log`                                           |
| 9, PO-05. A request with no turn             | no [R]                                 | `no-patch-subagent-approval.log`                                  |
| 10. `ask-person`                             | no [R] for 20 s; [I] for 330 s         | `no-patch-ask-person.log`                                         |
| 13. The wake turn, `note` and `session.send` | no [R]                                 | `no-patch-wake.log`, `no-patch-wake-via-send.log`                 |
| 14. A message during background work         | no [R]                                 | `no-patch-message-during-background.log`                          |
| 15. Stop ends each item                      | no [R]                                 | `no-patch-stop-all.log`                                           |
| P. The end of the process                    | no [R] for SIGKILL; [I] for the others | `no-patch-process-end-sigkill.log`                                |
| 12. A steer                                  | yes: `liveTurn.onSteer`                | Not run: with no live turn the adapter gets no steer [S].         |
| 8 in Supervised, E below Full access         | yes: `liveTurn.request`                | Not run: with no live turn the adapter declines each request [S]. |

- **Each label that was [I] is now [R]** for cases 7, 8 in Full access, 9, PO-05, 13, 14, 15, P
  (SIGKILL) and 10 (a wait of 20 s). Nothing failed on the packages with no patch.
- **Full access with no live turn.** Codex sends the elicitation for `mark` and for `ask-person`. The
  adapter accepts it itself: it is one JSON-RPC response, and it needs no session
  [R, `no-patch-mark.log`, `no-patch-ask-person.log`].
- **A request of a Subagent with no turn** goes to the owner of the process, not to the session, so
  it needs no live turn [R, `no-patch-subagent-approval.log`].
- **`ask-person` in a build.** The Tool waits in its `execute`. A build that shows the question as a
  wait of the session needs the two patches [I].

## Not run

- **With no patch:** the wait of 330 s of `ask-person`, and SIGTERM, the end of stdin, and SIGKILL of
  the app-server only (case P). The cases that need the live turn (12, 8 in Supervised, E).
- **A Subagent of `multi_agent_v2`.** That feature is off by default
  (`.repos/codex/codex-rs/features/src/lib.rs` 1799–1803 [S]). Only the default tools ran:
  `spawn_agent` of the feature `multi_agent`, which is `Deprecated` and on by default
  (`features/src/lib.rs` 1793–1797 [S]).
- **A request of a Subagent while a turn of the parent runs.** The adapter gives it to
  `liveTurn.request` of that turn [S, `codex-turn-requests.mjs`].
- **The Stop of one Subagent** with no Stop of the thread. The Stop of each item ran (case 15).
- **A command that the agent starts with `nohup` or `&`.** Codex then has no item that runs for it
  [I].
- **The mark `needs-person`, and the mark of a thread (TO-A5).**
- **A command with no `item/completed`** (`openai/codex#53488`, read in t3code).
- **A time limit above 330 s** for `ask-person`.
- **The Codex source at the tag of 0.178.0.** The clone has no tags.
- **One look at the agent.** A command that asked the agent to list its collaboration tools was
  blocked by the automatic review of this workspace. The tool names are from the source
  (`core/src/tools/handlers/multi_agents_spec.rs` 96–352 [S]).

## Surprises

Each one differs from the expectation in the ticket, or is not in it.

1. **`turn/interrupt` ends no command.** It does not end a background command, and it does not end
   the command that the turn waits for. The Stop needs `thread/backgroundTerminals/clean`
   [R, `stop-all.log`]. HI-30 says "then the adapter stops the background work": that step is also
   necessary for the command of the turn.
2. **In Full access, Codex asks for a Cogwork Tool.** With the granular policy of ADR 0052, each Tool
   that is not read-only makes one `mcpServer/elicitation/request`, and the adapter must accept it
   [R, `e3-full-access-open-world.log`, `mark.log`, `ask-person.log`].
3. **Below Full access, `item/started` of a command has no `processId`.** The mark Tool then needs
   the list of Codex to match the id of the agent [R, `mark-supervised.log`].
4. **The list of Codex has no OS process id, and it has the command that the turn waits for**
   [R, `stop-all.log`].
5. **The three `backgroundTerminals` calls need `experimentalApi`** [R, `raw-experimental-api.log`].
   Without it, only the end of the process ends a command [I].
6. **SIGKILL of the app-server leaves the commands as OS processes.** The end of stdin and SIGTERM
   end them [R]. After SIGKILL, the thread on disk has no item for the command [R].
7. **A Subagent thread has no `thread/started`.** Its events come on the same connection with no
   subscription. Its `turn.rootTurnId` is the turn of the parent [R, `subagent.log`].
8. **Codex does not start a turn in the parent when a Subagent ends,** also with the feature
   `wake_on_agent_messages` [R, `subagent.log`, `subagent-wake-flag.log`]. t3code says the same
   (`CodexAdapterV2.ts` 7862 [S]).
9. **A turn that Cogwork stopped ends with the event `RUN_FINISHED`.** The operation rejects with
   `Cancelled.`, and the log has `outcome: "aborted"`. The event does not show the stop
   [R, `stop-all.log`]. This comes from the probe adapter and the translator [I].
10. **The translator of `@tanstack/ai-codex` ends the tool call of a command that still runs with
    `{"status":"interrupted"}`** at the end of the turn [R, `background-wake.log`].
11. **`note` returns no input id, `waitingInputs` has no wake mark, and the event
    `harness.input.accepted` has no `wake` field.** With `note`, a Stop must read the log to cancel a
    wake that waits [R, `wake.log`]. The way `session.send` with an input id of Cogwork removes this
    [R, `wake-via-send.log`]. See [the wake turn](./FINDINGS-stop-and-wake.md).
12. **The tool bridge of a turn ends with the turn.** The probe keeps one bridge for the life of the
    process [R, `mark.log`]. ADR 0058 moves the Tools to one endpoint of the daemon.
13. **Each turn has about 30 900 prompt tokens,** also a turn that replies one word
    [R, `wake.log`]. About 14 300 of them are cached tokens.
