# The Harness test set: one merged list of cases

This file is an input for [Grill: the test set that each Harness must pass](https://github.com/audio-dog/cogwork/issues/1531).
It merges the case lists of nine prototype sources and the replay scenarios of t3code into one list with no double case.
A **Harness** is an external coding-agent CLI that Cogwork drives: Claude Code, Codex, or Cursor.
A case is **in the set** when it runs one time for each Harness adapter. A case that needs no Harness is in Appendix A.
A case whose result is a rate that depends on a choice of the model is in Appendix B.
Each in-set case has a **recording** and runs on it on each pull request. A **live run** uses the real Harness.
The list holds only cases from the sources. The exceptions are the "absent form" rows and the rows with the source `new:`.
The words "ran", "not run" and "failed" say what the prototypes did. They do not say what the build does.
A `?` marks a classification that is doubtful. The notes below each table give the reason.
The file is an index with parts, because a file of this repository must be smaller than 20,000 bytes.

## The parts

| File                                                                                                     | Content                                                                                   |
| -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| [harness-test-set-turn-steer-stop.md](./harness-test-set-turn-steer-stop.md)                             | 1. Turn and events; 2. Steer and queue; 3. Stop                                           |
| [harness-test-set-requests.md](./harness-test-set-requests.md)                                           | 4. Requests                                                                               |
| [harness-test-set-background-work.md](./harness-test-set-background-work.md)                             | 5. Background work and the wake turn                                                      |
| [harness-test-set-process.md](./harness-test-set-process.md)                                             | 6. The Harness process                                                                    |
| [harness-test-set-session.md](./harness-test-set-session.md)                                             | 7. Session                                                                                |
| [harness-test-set-cogwork-tools-call.md](./harness-test-set-cogwork-tools-call.md)                       | 8. Cogwork Tools on the Harness, HT-8-01 to HT-8-12                                       |
| [harness-test-set-cogwork-tools-mode-and-time.md](./harness-test-set-cogwork-tools-mode-and-time.md)     | 8. Cogwork Tools on the Harness, HT-8-13 to HT-8-25                                       |
| [harness-test-set-checkpoint-account-skills.md](./harness-test-set-checkpoint-account-skills.md)         | 9. Checkpoint, turn diff, `thread-move`; 10. Harness account; 11. Skills and instructions |
| [harness-test-set-plan-mode-and-one-harness.md](./harness-test-set-plan-mode-and-one-harness.md)         | 12. Plan mode; 13. Cases of one Harness only                                              |
| [harness-test-set-module-tests-and-measurements.md](./harness-test-set-module-tests-and-measurements.md) | Appendix A: tests of a module, not in the set; Appendix B: measurements                   |
| [harness-test-set-t3code-scenarios.md](./harness-test-set-t3code-scenarios.md)                           | Appendix C: the t3code scenarios                                                          |
| [harness-test-set-capabilities.md](./harness-test-set-capabilities.md)                                   | Appendix D: capabilities an adapter declares                                              |

## The rules of the set

1. **Where a case goes.** A case goes through the interface of the Harness interaction module (send a message or a steer, stop, answer a request, mark or stop background work, read the activity, the open requests, the background work, the capabilities and the events), through one call of the adapter contract (account check, sign-in, rewind, fork, handoff delivery, Skills), or through a stop and a start of the daemon.
2. **What is in the set.** Only a case that runs one time for each Harness adapter. A case that needs no Harness is a test of a module (Appendix A).
3. **Capabilities.** Each capability that an adapter declares has at least one case. A Harness without the capability runs the absent form where one exists.
4. **Recordings.** Each in-set case has a recording, and it runs on that recording on each pull request. A recording holds the messages of the two directions with their times, the messages between turns, and the calls that the Harness made to the Cogwork Tool endpoint. On a replay the fake makes those calls against the real endpoint.
5. **The live run.** The column `Only a live run proves` says what the recording cannot prove. On a recording, such a case still checks what the adapter sends.
6. **The check.** A check reads a fact of the Harness: an event, a process, a file, a call. Where the only evidence is the reply of the model, the check is a codeword check: the prompt asks for one word, and the check looks for that word only. Where a fact exists (Codex `thread/turns/list`), the check reads the fact.
7. **OS process facts.** The fake executable runs as a real process on each pull request. The live run proves only the behaviour of the real CLI under the signal.
8. **Measurements.** A rate that depends on a choice of the model, with no defect in Cogwork, is a measurement (Appendix B).
9. **The queue.** The tests of the queue are tests of `chat-queue`. One case stays in the set: a queued message runs when the turn ends (HT-2-06), because each Harness reports the end of a turn in its own way.
10. **Limits.** A limit case that cannot run live on request has a recording that is written by hand from the types. Its cell is `written`.
11. **A Run.** The end and the result of a Run are not in the set. The Workflows spec has them.
12. **t3code.** When t3code has a scenario for one of the three Harnesses and the feature decisions say In, the scenario is a case.

## The sources

| Short name in `Sources`   | Cases  | Source                                                                                                                                                                                                             |
| ------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `BW-nn`                   | 32     | [The cases of background work](https://github.com/audio-dog/cogwork/blob/research/background-work-wake-turn/docs/research/background-work-and-wake-turn-test-set.md)                                               |
| `CT-nn`                   | 40     | [The cases of the Cogwork Tool endpoint](https://github.com/audio-dog/cogwork/blob/research/cogwork-tool-endpoint/docs/research/cogwork-tool-endpoint-test-set.md)                                                 |
| `CR-n`, `CR-move`         | 34 + 1 | [The checkpoint and the rewind: the list of 34 checks, and `thread-move`](https://github.com/audio-dog/cogwork/blob/prototype/1741-checkpoint-and-rewind/docs/research/checkpoint-and-rewind-for-other-tickets.md) |
| `Handoff n`               | 12     | [The portable handoff: for the Harness test set](https://github.com/audio-dog/cogwork/blob/prototype/1744-portable-handoff/docs/research/portable-handoff-prototype-for-other-tickets.md)                          |
| `Codex n`                 | 19     | [The Codex adapter on `codex app-server`: what ran](https://github.com/audio-dog/cogwork/blob/research/codex-app-server-adapter/docs/research/codex-app-server-adapter-proof.md)                                   |
| `Limit n`                 | 23     | [The cases for the limit read and the limit signal](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7817512446)                                                                                      |
| `HI-mod n`                | 20     | [The cases of the Harness interaction module prototype](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7821004276)                                                                                  |
| `Account n`               | 10     | [The cases for a second Harness account](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7846273328)                                                                                                 |
| `Skill n`                 | 5      | [The cases for a Skill that Cogwork ships](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7822350404)                                                                                               |
| `WM-38`, `WM-06`, `WM-34` | 3      | [Input from the Workflow model grill](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7746844978)                                                                                                    |
| `BG-01`                   | 1      | [The case for the patch of `@cursor/sdk`](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7812860186)                                                                                                |
| `Claude-a`, `Claude-b`    | 2      | [Two cases of Claude Code that have no Codex form](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7568645949): "the CLI removes the steer", and a denial with a reason                              |
| `t3code <name>`           | 57     | `.repos/t3code/apps/server/src/orchestration-v2/testkit/fixtures/`: the scenarios that have a recording for Claude, Codex or Cursor                                                                                |
| `new: <decision id>`      | 4      | No source case. The row gives a case to a capability that had none                                                                                                                                                 |

The ids of decisions (`HI-01`, `PO-22`, `PH-02`, `GC-52`, `HA-13`, `SK-07`, `TE-02`) are in the columns `Case` and `Capability`. They are not source cases.

The feature ids (`TC-03`, `AQ-01`) are from [the feature decisions for the chat spec](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions.md).
The system of a row comes from the mark of its source or its decision, and then from [the list of what the two systems share](https://github.com/audio-dog/cogwork/issues/1526#issuecomment-7599454229) (41 rows).

## How to read a row

- **ID.** `HT-<group>-<nn>`. The id stays.
- **Case.** What is done, then what is checked.
- **System.** `shared`, `chat only` or `AFK`. `shared?`: the list of what the two systems share does not name it.
- **Capability.** The capability that the adapter declares and that the case proves. `—`: none.
- **Features.** The feature ids that the case serves. `—`: a requirement of the shared layer with no feature id.
- **Claude Code, Codex, Cursor.** `ran`: a prototype ran it and it passed. `ran*`: it ran only with the patched `@cursor/sdk`. `written`: it cannot run live on request, and its recording is written by hand from the types. `failed`: it ran and failed. `not run`. `absent form`: the Harness does not have the capability and runs the form that the case text names. `n/a`: the case does not apply.
- **Endpoint calls.** `yes`: the recording holds calls to the Cogwork Tool endpoint, and the fake makes them on a replay. On Cursor the calls go through the adapter (TE-02).
- **Only a live run proves.** `—`: the recording proves the case. `what the real CLI reads or writes`: files, settings. `the sign-in`. `what the agent knows`: a codeword check. `OS process facts`: the behaviour of the real CLI under a signal.
- **Sources.** Each original id of the case.

## Counts

**In-set cases: 149.** 120 rows hold a source case of the nine lists. 24 rows come from t3code scenarios only. 4 rows have the source `new:`. 1 row is an absent form with no source (HT-2-05).

| Group                                   | Rows |
| --------------------------------------- | ---- |
| 1. Turn and events                      | 5    |
| 2. Steer and queue                      | 8    |
| 3. Stop                                 | 5    |
| 4. Requests                             | 10   |
| 5. Background work and the wake turn    | 19   |
| 6. The Harness process                  | 11   |
| 7. Session                              | 20   |
| 8. Cogwork Tools on the Harness         | 25   |
| 9. Checkpoint, turn diff, `thread-move` | 2    |
| 10. Harness account                     | 15   |
| 11. Skills and instructions             | 5    |
| 12. Plan mode                           | 2    |
| 13. Cases of one Harness only           | 22   |

| Only a live run proves            | Rows |
| --------------------------------- | ---- |
| —                                 | 97   |
| what the agent knows              | 20   |
| OS process facts                  | 14   |
| what the real CLI reads or writes | 12   |
| the sign-in                       | 6    |

**Endpoint calls: `yes` in 35 rows.**

| Harness     | ran | ran\* | written | not run | failed | absent form | n/a |
| ----------- | --- | ----- | ------- | ------- | ------ | ----------- | --- |
| Claude Code | 90  | 0     | 4       | 44      | 1      | 2           | 8   |
| Codex       | 92  | 0     | 3       | 32      | 1      | 1           | 20  |
| Cursor      | 46  | 12    | 2       | 36      | 1      | 15          | 37  |

- **System:** 135 rows `shared`, 10 rows `chat only`, 2 rows `AFK`, 2 rows `shared?` (HT-7-16, HT-11-04).
- **Features:** 141 rows have a feature id. 8 rows have `—`.
- **Doubtful (`?`):** 29 in-set rows: HT-1-03, HT-1-04, HT-1-05, HT-4-05, HT-4-08, HT-4-09, HT-5-02, HT-5-06, HT-5-16, HT-5-17, HT-5-18, HT-5-19, HT-6-10, HT-6-11, HT-7-17, HT-7-18, HT-8-22, HT-8-25, HT-9-01, HT-10-04, HT-10-09, HT-10-11, HT-10-15, HT-11-01, HT-13-02, HT-13-03, HT-13-15, HT-13-20, HT-13-21. Also 13 rows of Appendix A and 1 row of Appendix B.
- **Appendix A:** 31 tests of a module.
- **Appendix B:** 4 measurements.
- **Appendix C:** 57 t3code scenarios. 54 are in 41 in-set rows. 3 are not a case.
- **Appendix D:** 36 capabilities. Each one has at least one row.
- **Source cases:** 202. 167 are in 120 in-set rows, so the merge removed 47 rows. 31 are in Appendix A. 4 are in Appendix B.

**The check.** A script made the list of the 202 expected source ids and the 57 scenario names. It read the column `Sources` of each in-set row, the first column of Appendix A and B, and the first table of Appendix C. Result: each of the 202 ids is in the files one time. Each of the 57 scenarios is in a `Sources` cell or in the first table of Appendix C, and never in the two. Each capability of Appendix D names at least one row that exists. The script also made each count of this section.
