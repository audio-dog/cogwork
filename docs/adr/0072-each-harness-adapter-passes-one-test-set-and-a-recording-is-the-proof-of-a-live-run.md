# 0072 — Each Harness adapter passes one test set, and a recording is the proof of a live run

- **Status:** accepted
- **Date:** 2026-12-18
- **Decided in:** [#1531](https://github.com/audio-dog/cogwork/issues/1531), with the maintainer. The
  resolution comment on that ticket has the table of decisions (TS-01 to TS-39) and each fact with
  its source.
- **Builds on:** ADRs
  [0058](./0058-the-daemon-serves-the-cogwork-tools-from-one-mcp-endpoint.md),
  [0061](./0061-the-harness-interaction-module-owns-the-harness-process-of-a-thread.md),
  [0068](./0068-a-portable-handoff-gives-a-session-the-part-of-the-conversation-that-it-did-not-see.md),
  [0069](./0069-a-harness-has-one-or-more-accounts-and-a-usage-limit-is-a-state-of-an-account.md)
  and
  [0070](./0070-the-harness-layer-is-a-package-and-one-table-of-imports-holds-the-modules-of-the-engine.md).
- **Amends:** ADR 0070 (one more package, `harness-testing`). It has a dated note.
- **Changes:** the glossary gets the terms **Harness test set**, **Case**, **Recording**, **Fake
  Harness CLI** and **Live run**.
- **Not verified:** no part of this decision ran. No recording exists, and no fake replays one.
  [#1693](https://github.com/audio-dog/cogwork/issues/1693) builds the command that records, and it
  runs the first cases before the build depends on them.

## Context

A **Harness** is an external coding-agent CLI that Cogwork drives: Claude Code, Codex, or Cursor.
Earlier decisions each said "the Harness test set gets a case for this" (ADRs 0068 and 0069, and the
decision HI-12 of [#1526](https://github.com/audio-dog/cogwork/issues/1526)). No such set existed.

On `main` (read in source):

- No test runs against more than one adapter.
- Each Harness package has one probe that runs the real CLI. It runs only when a person sets an
  environment variable, and CI never sets it. The probe of Claude Code failed on `main` before the
  CLI started, and no check showed it.
- A Scenario starts the built app with a fake CLI for each Harness. Each fake prints output that a
  person wrote. Only the fake `claude` reads a result that a Scenario scripts.

Nine prototype tickets each gave a list of cases: 202 cases, and many are in more than one list.
[The merged list](https://github.com/audio-dog/cogwork/blob/research/harness-test-set/docs/research/harness-test-set.md)
sorts them: 149 cases are in the set, 31 are tests of a module, and 4 are measurements. The list also
holds the 57 replay scenarios of t3code for the three Harnesses.

The reference is t3code (read in source at `61ee644f`). This is a **borrow** of one implementation.

- One format holds a recording for each provider: a message that the adapter must send, a message
  that the provider sends, and the end of the process.
- The replay is strict: the next message of the adapter must equal the next expected message.
- For Codex, the replay stands at the stdio of the process. For Claude and for Cursor, it stands in
  place of the SDK call.
- One list of scenarios serves all providers. A provider that cannot do a thing has no recording
  for that scenario. No table of capabilities controls the list.
- 161 recordings exist, and many were written by hand. Nothing keeps a recording true: no check of
  the CLI version, no run against a real CLI, and no CI job.

Facts about each adapter of the rework (read in source, and ran in the prototypes):

- **Claude Code.** The Claude Agent SDK starts the `claude` program of the person, through a spawn
  function that Cogwork gives it. The messages are lines of JSON on stdio, in the two directions.
- **Codex.** Cogwork starts `codex app-server`. The messages are lines of JSON on stdio, in the two
  directions.
- **Cursor.** No Harness process exists. The agent loop runs in the process that imports
  `@cursor/sdk`, and the SDK sends binary messages of a private format to the Cursor service.
  Cogwork starts a small program of its own that imports the SDK.
- Claude Code and Codex connect to the Tool endpoint of the daemon (ADR 0058) by themselves, on a
  second connection.

## Decision

Each decision is for the shared layer.

### The set

**The Harness test set is the list of cases that run one time for each Harness adapter.** One list
serves the three adapters.

- A case goes through the interface of the Harness interaction module, through one call of the
  adapter contract, or through a stop and a start of the daemon. **Test through the interface, never
  past it.**
- A test that needs no Harness is not in the set. It is a test of its module.
- Each capability that an adapter declares has one case or more. A check fails when a declared
  capability has no case. A Harness that does not have the capability runs the form of the case
  for that state: for example, a steer becomes a queued message. **Declared is not reachable.**
- **An adapter declares a capability only when its case passed on the real Harness.** Until then,
  the app acts as if the Harness cannot do the thing, and it does not show the control. The
  maintainer decided this.
- A check reads a fact of the Harness: an event, a process, a file, or a call. A case about what
  the agent knows asks for one word, and the check looks only for that word.
- A behaviour with a rate, such as "the agent loads a Skill in 3 of 5 runs", is a measurement. A
  live run reports it. It is not a case, and it cannot fail the set.
- Each case has an id, and it names the features that it serves.
  [The merged list](https://github.com/audio-dog/cogwork/blob/research/harness-test-set/docs/research/harness-test-set.md)
  is the first content of the set.

### A case runs in two ways

A **live run** runs a case on the real Harness, with a real sign-in and real model calls. A
**recording** is a file that holds each message between Cogwork and one Harness in a live run.

- **A case has one definition.** It runs on the real Harness, or on its recording. Only the thing
  below the adapter changes.
- **The command that records is the live run.** It runs the case on the real Harness, and it saves
  the messages when the case passes. So a recording is the proof that the case passed on the real
  Harness, on a date, with a version.
- The three live probes of `main` go. A test that runs only on request goes out of date, and the
  code of a case now runs on each pull request.
- A recording holds each message in the two directions with its time, and the messages between
  turns. Its first line names the Harness, the case, the date, the version of the thing that the
  replay replaces, and its origin: `recorded` or `written`.
- A recording also holds each call that the Harness made to the Tool endpoint. In a replay, the
  fake makes the same calls to the real endpoint. It does not check the answers: the case does.
- The command that records replaces the paths, the names and the ids of the machine with fixed
  values, and it removes each secret.
- **The replay is strict.** The next message of the adapter must equal the next expected message,
  after the removal of a named list of fields that change. So a change to what Cogwork sends fails
  on its pull request.
- A state that nobody can cause on request, such as a usage limit, has a recording that a person
  writes from the types. Its origin is `written`, and the table of capabilities says "not proven on
  the real Harness".

### Where the fake stands

- **Claude Code and Codex: at the stdio of the Harness process.** The **Fake Harness CLI** is a real
  program with the name `claude` or `codex`. It replays a recording. The real Claude Agent SDK
  stays in the test.
- **Cursor: between the program of Cogwork and `@cursor/sdk`.** The fake is the same program with
  a replay in place of the SDK. A recording of the messages to the Cursor service is not possible
  in practice: the format is binary and private.
- **One fake serves a test and a Scenario.** A Scenario names the recording that the fake replays.
  The result that a Scenario scripts becomes a value that the Scenario puts into one recording.
- A test of time uses the test clock. So a replay keeps the order of the messages and does not
  wait for their times, and a case can hold the replay at a marked message.

### How a recording stays true

- **No test suite, no Scenario and no CI job makes a real model call.** They replay recordings. A
  live run happens only when a feature is built or changed. The maintainer decided this.
- **An agent starts a live run by itself,** for the cases that its change needs. The live run uses
  the first Harness account of each Harness, which is the sign-in of the person. Until 2027-01-01,
  the live runs of Claude Code use Ramp Router, because the sign-in is at its limit. The maintainer
  decided this.
- A live run starts no MCP server and no hook of the person, and it uses the Model level `light`.
- When a strict replay fails because Cogwork sends a different message, a live run of that case
  makes a new recording. A change by hand makes the origin `written`.
- **A recording names the version of the thing that its replay replaces.** For Cursor, that thing
  is `@cursor/sdk`, and its version is in the repository: CI fails when the two differ, so a pull
  request that changes the version holds new recordings. For Claude Code and Codex, that thing is
  the program of the person, which changes outside the repository: no gate is possible, and the
  table shows the version of the last live run. The Claude Agent SDK is not replaced, so each
  replay tests it.
- A message or a field that an adapter does not know does not fail the turn. It becomes one
  diagnostic event. **Test what fails silently.**
- **Cogwork gets a diagnostic setting, off by default: "Save the messages of each Harness
  process".** The file is in the cache of the Data folder, in the format of a recording. One
  command makes it a recording. The file holds the prompts and the file content of the person, so
  it leaves the machine only by an act of the person. The maintainer decided this.
- One command makes the table of capability by Harness from the declarations, the cases and the
  first lines of the recordings. CI fails when the file is not current.

### The place of the code

- A new package, `harness-testing`, holds the cases, the replay, the command that records, and the
  fake programs. It imports `harness` and `contracts`. Each adapter package and `scenarios` use it
  for tests only.
- The recordings of a Harness are files in its adapter package.

### Terms

- **Harness test set**: the cases that each Harness adapter must pass.
- **Case**: one member of the Harness test set.
- **Recording**: a file that holds each message between Cogwork and one Harness in a live run.
- **Fake Harness CLI**: the program that replays a recording in place of a real Harness.
- **Live run**: a run of cases on the real Harness, with a real sign-in and real model calls.

"Replay" is a verb only. The **Replay runner** of the performance glossary is a different thing,
and it goes with the rework.

## Considered options

- **A replacement of the SDK call for Claude Code, as in t3code.** Rejected. The SDK would then be
  outside each test, and a Scenario needs a program on `PATH`. A fake program at the stdio keeps
  the real SDK in the test.
- **A fake Cursor service on the network,** as the fake GitHub of a Scenario. Not taken. The
  messages are binary and their format is private, and no prototype ran it.
- **A fake of the whole Cursor program of Cogwork.** Rejected. The code that calls the SDK would
  then run only in a live run.
- **CI fails when a recording is older than the installed version, for each Harness.** Not
  possible for Claude Code and Codex: the program is on the machine of the person.
- **New recordings for each update of the Claude Agent SDK.** Not taken. Each replay runs the real
  SDK, so a break shows on the pull request.
- **A live run in CI, or on a schedule.** Rejected by the maintainer, and out of scope on the map.
- **Live runs on a key that is paid for each token.** Rejected by the maintainer: the sign-in of
  the person pays.
- **A capability that an adapter declares from the first day, with "not proven" in the table.**
  Rejected by the maintainer.
- **Loose replay, which does not check what the adapter sends.** Rejected. t3code has it for
  development only, and a second mode is a second thing to keep true.
- **The test support as an entry of the package `harness`.** Rejected. A source file could then
  import test code, and `scenarios` is a second consumer.
- **A scripted adapter as the one double.** Not taken for the set. It tests the module, not an
  adapter. It stays as test support of `harness`.

## Consequences

- **A feature on a Harness is not done until its case has a recording.** The build ticket of a
  feature makes the live run.
- **A case that only a live run can prove still replays on each pull request.** The replay then
  proves what the adapter sends. The merged list says, for each case, what only the live run
  proves: what the real CLI reads or writes, the sign-in, what the agent knows, or a fact of an OS
  process.
- **Nothing reports that the program of the person is newer than the last live run,** except the
  table and the diagnostic event. A break shows first in the daily use of the maintainer.
- **The live runs use the usage limit of the person.** The prototype runs took the Claude Code
  sign-in to its limit.
- **A recording of Cursor is not a recording of a wire.** It holds the calls and the events of the
  SDK, so an update of `@cursor/sdk` is not tested until its live run.
- **A written recording can be wrong.** The table marks it, and the diagnostic setting gives a
  real one when the state occurs.
- **Deletion is part of the build:** the three live probes, and the fixed output of the fake CLIs
  of `main`.
