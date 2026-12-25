# The Harness adapters, their test set and the Thread store

This area has no feature. Its rows come from the first prototypes of the Harness adapters, from the
measurements of the Thread store, and from the tools that check the code. An agent needs them when it
builds an adapter, the thread stream, the Thread store or a check of the repository. The Recordings, the
replay and the live runs are in [the proof of the chat](verification-proof.md).
The cases and the capabilities of the Harness test set are in the area `harness-test-cases`.

| File                                   | Subject                                                                                               |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| This file                              | The rules of the Harness test set, the Harness interaction module, and a Recording that a person owes |
| [File 2](harness-test-recordings-2.md) | What each adapter gives for the timeline, and what no run proved                                      |
| [File 3](harness-test-recordings-3.md) | The Cursor program                                                                                    |
| [File 4](harness-test-recordings-4.md) | The patches of `@cursor/sdk` and of TanStack AI                                                       |
| [File 5](harness-test-recordings-5.md) | The events of the thread stream                                                                       |
| [File 6](harness-test-recordings-6.md) | The follow call, the projector and the fold                                                           |
| [File 7](harness-test-recordings-7.md) | The Thread store: its settings, its limits and its measurements                                       |
| [File 8](harness-test-recordings-8.md) | The checks of the code, the tool of the agent check, and the prototypes                               |

## The rules of the Harness test set

The Harness test set is one list of cases, and each Harness adapter runs it. These rows say what a case is,
what is not a case, and how a case and a capability depend on each other.

<!-- decisions:rows TS-01, TS-02, TS-03, TS-09, TS-10, TS-04, TS-05, TS-07, TS-08, TS-11, TS-12, TS-35, TS-38, MA-101 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TS-01** (rule, for a ticket with a row of harness-case, shared, proof: structure-check) The Harness test set is the list of cases that run one time for each Harness adapter. One list serves the three adapters. · Reason: The ticket asks for one set. t3code has one list of scenarios (a **borrow**). · Sources: [1](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7849449607)
- **TS-02** (rule, for a ticket with a row of harness-case, shared, proof: structure-check) A case goes through the interface of the Harness interaction module, through one call of the adapter contract, or through a stop and a start of the daemon. · Reason: *Test through the interface, never past it.* · Sources: [1](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7849449607)
- **TS-03** (decision, shared, proof: structure-check) A test that needs no Harness is not in the set. It is a test of its module (31 tests). · Reason: No adapter passes it. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7849449607)
- **TS-09** (decision, shared, proof: structure-check) A t3code scenario for one of the three Harnesses is a case when the feature decisions say In. · Reason: The rule of the map: "When t3code has a feature on a Harness, Cogwork does not remove that feature for that Harness." · Sources: [1](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7849449607)
- **TS-10** (decision, shared, proof: module-test) Each case has an id (`HT-<group>-<nn>`), and it names the features that it serves. · Reason: A build ticket names its features by id. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7849449607)
- **TS-04** (rule, for a ticket with a row of harness-case, shared, proof: module-test) Each capability that an adapter declares has one case or more. A check fails when a declared capability has no case. A Harness that does not have the capability runs the form of the case for that state. · Reason: HI-12; *Declared is not reachable.* 6 capabilities had no case. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7849449607)
- **TS-05** (decision, shared, proof: scenario) An adapter declares a capability only when its case passed on the real Harness. Until then, the app does not show the control. A capability whose Recording a person owes (MD-02) is an exception: the adapter declares it, the app shows the control, and the table says "not proven on the real Harness", as t3code shows a feature with no recording. · Reason: Some capabilities come only from a read of the source of a Harness. A wrong one gives a control that fails. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7849449607)
- **TS-07** (rule, for a ticket with a row of harness-case, shared, proof: module-test) A check reads a fact of the Harness: an event, a process, a file, or a call. A case about what the agent knows asks for one word, and the check looks only for that word. · Reason: The model changed the result of two prototype cases. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7849449607)
- **TS-08** (decision, shared, proof: module-test) A behaviour with a rate is a measurement. A live run reports it, and it cannot fail the set (4 measurements). · Reason: "The agent loads a Skill in 3 of 5 runs" has no pass and no fail. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7849449607)
- **TS-11** (decision, shared, proof: harness-case) The tests of the queue are tests of the module `chat-queue`. One case stays in the set: a queued message runs when the turn ends. · Reason: Each Harness reports the end of a turn in its own way. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7849449607)
- **TS-12** (decision, shared, proof: none, out of the set; Workflows spec holds it) The end and the result of a Run are not in the set. · Reason: The Workflows spec has them. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7849449607)
- **TS-35** (decision, shared, proof: module-test) One command makes the table of capability by Harness from the declarations, the cases and the first lines of the recordings. CI fails when the file is not current. · Reason: The ticket: "made from tests and not from documents". · Sources: [1](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7849449607)
- **TS-38** (decision, shared, proof: document) "Replay" is a verb only. The terms are Harness test set, Case, Recording, Fake Harness CLI and Live run. · Reason: "Scenario" and "Replay runner" are other things. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7849449607)
- **MA-101** (finding, shared, proof: harness-case) Not verified: 29 cases of the Harness test set have a `?`: the sources do not say if the Harness has the behaviour, or the class of the case is in doubt. The cases: HT-1-03, HT-1-04, HT-1-05, HT-4-05, HT-4-08, HT-4-09, HT-5-02, HT-5-06, HT-5-16, HT-5-17, HT-5-18, HT-5-19, HT-6-10, HT-6-11, HT-7-17, HT-7-18, HT-8-22, HT-8-25, HT-9-01, HT-10-04, HT-10-09, HT-10-11, HT-10-15, HT-11-01, HT-13-02, HT-13-03, HT-13-15, HT-13-20, HT-13-21. The build ticket that builds one of these cases runs it on the real Harness. Then it records if the Harness has the behaviour, or runs the absent form of the case, or if the case does not apply. · Reason: Most of them are a form of a Subagent. The list was made from prototype results and from the scenarios of t3code, and no run settled these cells. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7849449607) [2](https://github.com/audio-dog/cogwork/blob/research/harness-test-set/docs/research/harness-test-set.md)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The Harness interaction module

The Harness interaction module holds the session of a thread and its process. These rows give its interface
as it ran, and what an adapter does with a message that it does not know.

<!-- decisions:rows MA-115, TS-32, AS-7802 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MA-115** (finding, shared, proof: module-test) The interface of the Harness interaction module as it ran in the prototype has more operations than PO-11 lists. `steer`: it answers when the Harness took the steer (added in #1782). `archive`: it archives the thread in `@tanstack/ai-harness`, then it releases the process (PO-03). `boot`: it stops the recorded processes, writes the event of PO-40, and starts the threads that continue (PO-35, PO-42, PO-43). `setContinueAfterRestart`: in the build this is the setting of HI-06. `view` and `changes`: the state of one thread and a stream of its changes. `feed`: the events. `request` fails with the reason `no-live-session` when the thread has no process. No operation names a process, as PO-11 decided. The prototype also had `liveThreads` and `markArchived` for its cases: the build does not need them. · Reason: The cases of the prototype needed these operations. PO-11 stays the decision on the interface. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1735#issuecomment-7820566301) [2](https://github.com/audio-dog/cogwork/blob/claude/cogwork-1735-harness-interaction-1f7738/docs/research/harness-interaction-prototype-results.md) [3](https://github.com/audio-dog/cogwork/issues/1782#issuecomment-7922457883)
- **TS-32** (decision, shared, proof: module-test) A message or a field that an adapter does not know does not fail the turn. It becomes one diagnostic event. · Reason: *Test what fails silently.* The real output has fields that the types do not declare. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1531#issuecomment-7849449607)
- **AS-7802** (assumption, open, shared, proof: module-test) TS-32 says that a message or a field that an adapter does not know becomes one diagnostic event, and no row says what that event holds and who reads it. The spec assumes one event of the thread stream: a `CUSTOM` event with the name `cogwork.diagnostic` (ES-18). It holds the Harness, its version, and the name of the message or of the field. It does not hold the value, because the value can be a text of the person. One live Session writes one event for each name. The timeline shows nothing. A test reads the event from the stream of the thread, and it reads that the turn continues. A tool call with a name that the timeline does not know is a different case, and it has a card (MA-429). The other choice: a warning in the log of the daemon, and no event. · Reason: TS-32 says "event", and a check reads an event, a process, a file or a call (TS-07). ES-18 and HE-02 give the form of a fact of an adapter, and the prototype showed none. The log of the thread keeps each record while the thread exists (SS-06), and TS-34 protects the content of the person: so the event has the name and not the value.
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A Recording that a person owes

This row is about a live run that a build agent cannot do. It is an exception to MA-102, which is with the
conditions of a live run in [file 8 of the proof of the chat](verification-proof-8.md).

<!-- decisions:rows MD-02 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MD-02** (decision, shared, proof: none, a rule of the build process: no build proves it) A build agent cannot make a live Recording of a Harness case when its shell has no sign-in (MA-114), or when the run needs a person, for example an approval in the browser or a second sign-in. The agent then marks the case as owed for that Harness (`recordingLater`), and it proves a sign-in flow with a test that uses a fake. Its pull request merges and closes its ticket with "Closes #n" (MA-802). No build ticket stays open, and no pull request stays an open draft, for a Recording that a person owes. One `ready-for-human` ticket for each Harness (Claude Code, Codex, Cursor) lists the Recordings that are owed, and a person makes them later. The adapter declares the capability of such a case at once, and the app shows its control (TS-05): the feature does not wait for the Recording. The maintainer decided this on 2026-12-24: do as t3code does. So that a later ticket can replay the case, the agent writes its Recording by hand from the types, with the origin `written` (TS-06). The live run of the person replaces that Recording with one of the origin `recorded`. · Reason: The maintainer decided (2026-12-24). This is as t3code does: a developer records by hand when the developer can. It is an exception to MA-102 and TS-06. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1537)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
