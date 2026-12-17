# 0069 — A Harness has one or more accounts, and a usage limit is a state of an account

- **Status:** accepted
- **Date:** 2026-12-16
- **Decided in:** [#1711](https://github.com/audio-dog/cogwork/issues/1711), with the maintainer. The
  resolution comment on that ticket has the table of decisions (HA-01 to HA-33) and each fact with
  its source.
- **Builds on:** ADRs [0052](./0052-a-thread-has-one-permission-mode-and-each-harness-enforces-it.md),
  [0055](./0055-a-thread-is-the-conversation-and-a-run-is-a-record-of-unattended-work.md),
  [0057](./0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md),
  [0061](./0061-the-harness-interaction-module-owns-the-harness-process-of-a-thread.md) and
  [0062](./0062-a-setting-has-one-definition-and-a-file-for-each-scope-holds-its-values.md).
- **Amends:** ADR 0051 (the settings of the fallback model), ADR 0059 (a fifth case in which
  Cogwork holds a Run back), ADR 0064 (two fields of a Workflow document), ADR 0065 (one more cause
  of **Failed**) and ADR 0068 (the term, and which accounts share a native conversation). Each one
  has a dated note.
- **Changes:** the glossary gets the terms **Harness account**, **Usage state** and **Fallback
  model**. The entries **Harness-owned authentication**, **Harness sign-in** and **Host login** have
  a dated note. The mechanism stays on `main` until the build ticket that replaces it closes.
- **Not verified:** no part of this decision ran. Each call of a Harness was read in its types, in
  its source or in its documentation. [#1747](https://github.com/audio-dog/cogwork/issues/1747) and
  [#1748](https://github.com/audio-dog/cogwork/issues/1748) run them before the build depends on
  them.
- **Amended by:** ADRs
  [0070](./0070-the-harness-layer-is-a-package-and-one-table-of-imports-holds-the-modules-of-the-engine.md)
  and [0071](./0071-cogwork-gives-a-harness-four-things-and-reads-no-agent-file-of-the-person.md)
  (2026-12-16). The record of a Harness account and the checks of an account are in the engine
  module `harness-accounts`, and the check itself is a call of the adapter contract. The Harness
  runner `claude-ramp-router` goes: a Harness account with environment variables replaces it.

## Context

The chat feature set has many accounts for one Harness (PS-05) and a fallback model (PJ-17). The
limits of a subscription must be known for the fallback model (US-04). Three earlier decisions left
points to this ticket: the record of an account (ADR 0062), if a usage limit is a problem of a
shared thing (ADR 0059), and if a continuation of a Run can use the fallback model (ADR 0065).

On `main`, a Harness has one sign-in on the machine. A second way to run Claude Code is a second
Harness runner with its own name.

The reference is t3code (read in source at `61ee644f`). This is a **borrow** of one implementation.

- A "provider instance" is a named entry with a sign-in, a folder, a binary path, launch arguments
  and environment variables. A model selection is an instance and a model.
- A second Codex account gets a folder that holds only the sign-in, with a link to each other entry
  of the first folder. A second Claude account gets a separate folder that the person makes.
- It has one fallback model for the machine. A new thread uses it when the default has no usage
  left. It has no "Continue on the fallback model".
- A thread that stops at a limit shows "Resume at reset" and "Snooze until reset". Each has a
  setting that is off by default, and the settings do not depend on who started the thread.
- It does not hold automation back: a scheduled task starts and fails at the limit.

Facts about each Harness (read in types, source and documentation; not run):

- Claude Code and Codex keep the sign-in, the settings and the native conversations in one folder
  (`CLAUDE_CONFIG_DIR`, `CODEX_HOME`). On macOS, Claude Code keeps the sign-in in a Keychain entry
  whose name has a hash of the folder path.
- The Cursor SDK takes only an API key. A browser sign-in makes a key that expires after 90 days.
- Claude Code and Codex report the limit windows, the percent used and the reset time. The read of
  Claude Code is marked experimental. The Cursor SDK reports no limits; t3code reads an internal
  address of the Cursor dashboard.
- An account with an API key reports no limits on each of the three.
- A limit can apply to one model: Claude Code has a weekly window for one model family.

## Decision

Each decision is for the shared layer, unless its heading names the chat or the AFK system.

### The Harness account

**A Harness account is one sign-in of one Harness on this machine, with its label and its
settings.** A Harness has one or more. The glossary, the code, the settings keys and the UI use
this one word: "Add account", "Claude · Work". The maintainer rejected "Harness instance".

- The id is a short name that a person can read. The first account of each Harness has the name of
  the Harness as its id. It always exists: a person can turn it off, and cannot delete it.
- **A Model selection is the account, the model and the model options.** The account gives the
  Harness. A thread, the default model, the fallback model and a Workflow hold this form. In a
  Workflow document, the field `account` replaces the field `harness`.
- The record is in the Control store: the Harness, the label, the colour, the folder, the binary
  path, the launch arguments and the environment variables. A secret is in the Credential store.
  The on and off switch is a setting for the machine and for a Project (ADR 0062).
- The limits, the usage state and each turn row belong to an account.
- An agent in Full access adds and removes an account with the `harness-accounts` Tool. The sign-in
  is an act of the person.

### The folder and the sign-in

- The first account of Claude Code and of Codex uses the person's own folder. This is **Host
  login**, and it stays the default.
- **For each other account of these two, Cogwork makes a folder in the Data folder that holds only
  the sign-in.** Each other entry is a link to the folder of the first account. The two accounts
  then have the same settings, Skills, MCP servers and native conversations. A person can point an
  account at a folder of their own.
- Cogwork starts the sign-in of the CLI itself, with the folder of the account. It does not read,
  store or send a credential.
- A Cursor account is one API key, from a browser sign-in or from a paste. It is in the Credential
  store, and Cogwork gives it to the SDK explicitly. A pasted key has priority. **Explicit over
  ambient.**
- When a thread changes to an account that shares the native conversations, the same Session
  continues. If not, the thread gets a new Session with a portable handoff (ADR 0068).

### The state of an account, and the checks

- Cogwork checks an account at the start of the daemon, each 5 minutes, on a change of the account,
  on request, after a turn that ends with a sign-in error or a limit, and at a reset time. A check
  starts a short process and sends no prompt, so it spends no tokens.
- From 7 days before a sign-in expires, the account shows the date with "Sign in again". Cogwork
  sends one notification, only when a Workflow that is on selects the account. At the date, the
  account is "signed out".
- When an account is not installed or is signed out, and a Workflow that is on selects it, Cogwork
  sends one notification and makes one entry in "Needs you" for the account. After the correction,
  the Runs start with no action on each item (ADR 0059).

### The usage state

**The usage state is a value of one account and one model: has usage, no usage left until a time,
or not known.** One function gives it. **Name the authority; derive the rest.**

- "No usage left" starts when a window that applies to the model is at 100 % with a reset in the
  future, or when a turn stops with the limit signal of the Harness. A short rate limit that the
  Harness retries is not a usage limit.
- It ends at the reset time, when a check reads usage, or when a turn completes. With no reset
  time, Cogwork does not keep the state: the next turn tries.
- "Not known" counts as "has usage". This is the case of an account with an API key.
- The sources are: for Claude Code, an event during a turn and a read at each check; for Codex, a
  read and a notification of the app-server; for Cursor, the dashboard address that t3code reads.
  When a read fails, the limits are "not known", and nothing else stops.

### The fallback model

**There is one fallback model, as a setting for the machine only.** It is usable when its account
is on for the Project, is ready, and has usage. A thread that changes to it stays on it: nothing
changes the model back at the reset.

### The chat

- A new chat thread uses the fallback model when the default has no usage left and the person
  chose no model. The composer shows which model applies, with an action that selects the default.
- A thread that stops at a limit shows the banner of t3code, with "Resume at reset" and "Snooze
  until reset". The two settings are for the machine and are off by default.
- **"Continue on (model)" is more than t3code has.** It shows when the fallback model is usable. It
  changes the model of the thread and sends a continuation message.
- A turn that starts with no action of the person, such as a wake turn or the continuation after a
  restart, never changes the model. The thread shows the banner and waits.

### The AFK system

- **A usage limit is a problem of a shared thing, and the reset time is its end.** A Run does not
  start on an account that has no usage left. Its Work item waits with the reason and the reset
  time, and the Run starts at the reset. There is no Park, no entry in "Needs you" and no
  notification. This is a fifth case in which Cogwork holds a Run back, and it is not what t3code
  does.
- For a Run that stops at a limit in the middle, the setting "Resume after usage limits" decides.
  On: the Run waits and continues at the reset. The wait is not a continuation of ADR 0065, and it
  is not part of the time limit. Off, or with no reset time: the Run ends as **Failed** with the
  cause "usage limit", and its Park has "Try again".
- **One switch, "Runs use the fallback model", is off by default.** It is a setting for the machine
  and for a Project, and the Workflow field `fallback: on | off` has priority. A Workflow names no
  fallback model of its own.
- With the switch on, a Run that would wait starts on the fallback model, and a Run that stops in
  the middle continues on it immediately, in the same thread. The two rules above apply only when
  the fallback model is not usable. The next Run uses its own model again.
- A thread that an agent starts follows the system of its first thread.

### What the person sees

Each thread that changes model gets one line in the timeline, with the cause and the reset time.
When the Harness changes, the line of the portable handoff follows it. The row of a Run shows the
model that the Run used.

### Terms

- **Harness account**: see above. _Avoid_: Harness instance, provider, provider instance, profile
  (a Settings profile is a Scope), Connection (that is a system that a Cogwork Tool reaches).
- **Usage state**: see above. _Avoid_: budget (a Request budget and the daily budget are different
  things), quota, rate limit (a short limit that the Harness retries).
- **Fallback model**: the Model selection that a thread or a Run uses when its own has no usage
  left. _Avoid_: the `fallbackModel` setting of Claude Code, which is for a model that the API
  rejects. Cogwork does not set it.

## Considered options

- **The term "Harness instance".** Rejected by the maintainer. "Instance" already means a running
  copy of the app, and it does not say what is different between two entries.
- **A separate, empty folder for a second Claude Code account,** as t3code has. Not taken as the
  default: "continue on my second account" would then get only a selection of the conversation. It
  stays the fallback when the shared folder fails in the prototype.
- **A list of fallback models.** Rejected by the maintainer: copy t3code.
- **Start a Run on an account with no usage left, and let it fail,** as t3code does. Rejected. One
  cause would make a Park for each Run, which is the case that ADR 0059 removed.
- **A continuation at the reset with no setting, for a Run.** Rejected by the maintainer: the
  setting of t3code serves chat threads and Runs.
- **A fallback model that a Workflow names.** Not taken. **The ask bounds the design.**
- **No limits for Cursor,** because its dashboard address has no promise. Rejected by the
  maintainer: a feature is in for each Harness on which t3code has it.

## Consequences

- **A second way to run a Harness can be a Harness account.** On `main`, Ramp Router is a second
  Harness runner, `claude-ramp-router`. An account with environment variables can replace it. This
  is an inference: [#1532](https://github.com/audio-dog/cogwork/issues/1532) decides what goes.
- **The Workflow document changes two fields:** `account` replaces `harness`, and `fallback` is
  new.
- **The closed set of causes of Failed gets "usage limit".**
- **Cogwork starts a sign-in.** On `main` it only shows the command.
- **Two parts depend on a thing with no promise of the vendor:** the read of the limits of Claude
  Code, and the dashboard address of Cursor. Each one fails to "not known".
- **A Run can change its Harness in the middle,** with a portable handoff, when the switch is on.
- **The Harness test set gets cases** for the limit signal, the limit read and a second account.
