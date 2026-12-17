# Prototype: the portable handoff on each Harness

Date: 2026-12-17. Ticket: [Prototype the portable handoff on each Harness: the selection, the
delivery, the native fork, and `thread-read`](https://github.com/audio-dog/cogwork/issues/1744).

This note reports the test of the decisions PH-01 to PH-93 of
[the resolution of "Grill: portable handoff"](https://github.com/audio-dog/cogwork/issues/1712#issuecomment-7784523285)
(ADR 0068). The code is in `docs/research/portable-handoff-prototype/` on this branch. It is a
prototype: it does not go to `main`.

## The terms

- A **Harness** is an external coding-agent CLI that Cogwork drives: Claude Code, Codex, or Cursor.
- A **Session** is the conversation of one Harness inside a thread, with the native handle of that
  Harness.
- The **native conversation** is the copy of the conversation that the Harness keeps itself.
- A **portable handoff** gives a Session the part of the conversation that it did not see, as a
  selection within a token budget, when no call of the Harness can give it that part.
- An **item** is one row of the timeline of a thread: a message, a command, a file change.

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

## The answer

**On Codex and on Cursor: yes, each case passed.** The selection stays in its budget. An agent that
gets the handoff as text before the message knows the facts of the earlier part, and it does not do
a request that is only in the history. A return to an earlier Session, the recovery of a lost native
conversation, the native fork of Codex, the fork through a handoff on Cursor, a side chat, and
`thread-read` with an image all ran.

**On Claude Code: the cases that need a model call did not run.** The Claude account of this machine
is at its spend limit. Each turn ends with "You've hit your individual spend limit", for each model,
and the Harness reports the reset time 2027-01-01 00:00 UTC [R]. The parts that need no model call
ran: the native slash command, the error of a lost native conversation, and the copy that
`forkSession` makes. The scripts for the other parts are ready, and one command runs each
(see "How to run the Claude Code cases").

**Five decisions need a change or a correction** (see "Decisions that must change"). The largest is
PH-A3: `host.fork` copies only the messages, so the log of a fork does not hold the items of the
earlier part.

## What ran on

| Thing         | Version                                                                                         |
| ------------- | ----------------------------------------------------------------------------------------------- |
| Codex         | `codex app-server` of Codex CLI 0.178.0, model `gpt-6.3-astra` (the default of the person)      |
| Cursor        | `@cursor/sdk` 1.5.5, local runtime, model `default` (the default of the account)                |
| Claude Code   | `@anthropic-ai/claude-agent-sdk` 0.3.337, which starts Claude Code 2.1.337                      |
| `host.fork`   | `@tanstack/ai-harness` 0.8.0 with the Cogwork patch, and the scripted adapter of `@tanstack/ai` |
| The selection | Node 22.23.1                                                                                    |
| References    | t3code at `61ee644f`; the Codex source at `30c23de`                                             |

Each real run used a new working folder in the temporary folder, with a new git repository. Each
real case ran one time. One run is not a rate: a case that passed one time can fail a later time.

## The parts of this note

- [The interface of the selection function](portable-handoff-prototype-selection-interface.md)
- [The table of the cases](portable-handoff-prototype-cases.md)
- [Details of four cases](portable-handoff-prototype-details.md)
- [Decisions that must change](portable-handoff-prototype-decisions-that-must-change.md)
- [For the Harness test set and the code structure](portable-handoff-prototype-for-other-tickets.md)
- [How to run the Claude Code cases, and what is not verified](portable-handoff-prototype-not-verified.md)
