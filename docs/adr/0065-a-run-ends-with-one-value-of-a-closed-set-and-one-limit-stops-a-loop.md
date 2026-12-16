# 0065 — A Run ends with one value of a closed set, and one limit stops a loop

- **Status:** accepted
- **Date:** 2026-12-15
- **Decided in:** [#1528](https://github.com/audio-dog/cogwork/issues/1528), with the maintainer. The
  resolution comment on that ticket has the table of decisions (WM-01 to WM-70).
- **Amends:** ADR
  [0055](./0055-a-thread-is-the-conversation-and-a-run-is-a-record-of-unattended-work.md) (the ends
  of a Run, and the count of continuations) and ADR
  [0059](./0059-a-work-item-that-matches-has-an-owner-and-a-reason-and-a-park-has-one-meaning.md)
  (a Park has two actions, and the points that it left for #1528). Each one has a dated note.
- **Builds on:** ADRs [0052](./0052-a-thread-has-one-permission-mode-and-each-harness-enforces-it.md),
  [0053](./0053-the-end-of-a-turn-is-not-the-end-of-the-work.md),
  [0054](./0054-an-mcp-server-gives-all-its-tools-and-a-cogwork-tool-keeps-the-permission-mode.md),
  [0057](./0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md),
  [0061](./0061-the-harness-interaction-module-owns-the-harness-process-of-a-thread.md) and
  [0063](./0063-a-workflow-is-one-agent-and-a-chain-of-workflows-is-a-trigger.md).
- **Amended by:** ADR
  [0069](./0069-a-harness-has-one-or-more-accounts-and-a-usage-limit-is-a-state-of-an-account.md)
  (2026-12-16). The causes of **Failed** get one more value, "usage limit". A wait for the reset of
  a usage limit is not a continuation, and it is not part of the time limit.
- **Changes:** the glossary terms **Park**, **Park reason**, **Park notice**, **Handback record**,
  **Attempt record**, **Exhausted / stuck** and **Interrupted / crashed**. Each entry has a dated
  note.

## Context

ADR 0055 gave a Run three ends: completed, cancelled, and failed after three daemon restarts. ADR
0059 gave a Park one meaning and left five points open: the ends of a Run that make a Park, the
number of retries, how many Runs in a row a condition can start, the thread of "Try again", and the
time limit of a Run. ADR 0057 left one: what the engine does with a retry time that an agent gives.

On `main`, a failed attempt gets a retry after 1 minute and after 2 minutes, and a third failure
parks the item as `exhausted`. A hop cap of 25 bounds a chain. The time limit of a Run is 15
minutes or 2 hours, and the permission profile selects it (read in source). The permission profile
is gone (ADR 0052).

## Decision

### When the work is done

After a Run ends, the engine reads the Work item again (ADR 0059). **The work is done when the item
no longer matches the Trigger that started the Run:** its entry, its parameters and its filters.

- The Implement template thus has a filter "the issue has no open pull request". The label stays,
  and the open pull request makes the item not match.
- For an occurrence, a result with a value means done, and a failed result makes a Park.
- An author names no check for the end of a Run. An author who needs a checked end uses a condition.

### The end of a Run is one value of a closed set

| End       | Meaning                                                                   | What follows                   |
| --------- | ------------------------------------------------------------------------- | ------------------------------ |
| Done      | The agent gave a result with a value, and each thread of the Run is idle. | The engine reads the item.     |
| Not done  | The agent gave a failed result: "I did not do it, because…".              | A Park, or a retry time.       |
| Failed    | The Run could not finish. The cause is one value of the closed set below. | A Park.                        |
| Cancelled | A person stopped the Run, or the chat agent stopped it for the person.    | A Park that only a person ends |

The causes of **Failed**: the Harness stopped and the continuations are used; the agent gave no
result after 2 reminders (ADR 0057); the time limit; Cogwork could not make the worktree.

The values `declined`, `exhausted` and `stuck`, the **Attempt record**, and the outcomes
**Interrupted / crashed** go.

### A continuation is the retry

Cogwork tries again only after a failure outside the agent: the Harness process ended, the daemon
started again, or held background work was lost. The Run continues in its thread with a
continuation message (ADR 0061). It is the same Run.

- The count is the count of the shared layer: 3 continuations in a row, where "in a row" means that
  each one starts less than 5 minutes after the one before. The next failure ends the Run as
  Failed. This is one number for a chat thread and for a Run.
- After a Harness failure, Cogwork waits 1 minute before the first continuation and 2 minutes
  before each later one.
- Cogwork does not try again after a failed result, after the time limit, or after "no result".
- When Cogwork cannot make the worktree, it tries again with the same waits and the same count.

### A failed result with a retry time

An agent can give a failed result that carries a time, for example the time at which a rate limit
ends (ADR 0057). The item then waits in the queue with the reason "Retry at 14:05". Cogwork starts
one new Run at that time, in the same thread. If that Run also ends as not done, the item is a
Park.

### One time limit

A Run has one time limit. The default is 2 hours, a Workflow can set its own, and the default is a
setting. The limit counts the time in which the activity of the Run is _working_. The time in which
the Run waits for the person does not count. At the limit, Cogwork stops all work of the threads of
the Run, and the Run ends as Failed. This is also the only time limit on background work that holds
a Run (ADR 0061).

### One limit stops a loop

One Workflow gets at most 5 Runs for one Work item in 24 hours. For a chain that has no Work item,
one Workflow gets at most 5 Runs in the chain. A Workflow can set its own number. At the limit the
item goes to "Needs you" with that reason, and "Try again" permits one more Run. This limit stops a
test that fails again after each commit, a loop of chained Workflows, and an agent that starts its
own Workflow again with a comment.

The scheduler limits stay in the engine: the concurrency for the machine and for a Project, and the
daily budget of Runs. A Workflow has no concurrency limit of its own. A Work item keeps one Claim,
so one Run at a time works on an item.

### A Park is calculated, and it has two actions

A Park is not a record. The function of ADR 0059 calculates it: the last Run for this item and this
Workflow ended as not done, failed or cancelled, the item still matches, and no new input arrived.
Its reason is the end of that Run, with the cause.

- **"Try again"** starts a new Run in the thread of the Run that ended. That thread has the
  conversation in which the person and the agent found the cause.
- **"Dismiss"** tells Cogwork that the person does not want a Run for this input. A Run then starts
  only on new input. The Run record stores the dismiss.
- **After a Stop of the person,** new input starts no Run until the person uses one of the two.
- **"Needs you" puts the Parks with the same cause in one group,** with one "Try again" for the
  group.
- **The Park notice goes.** Cogwork writes nothing on the issue or the pull request for a Park (ADR
  0059).

The state of ADR 0059, for one Work item and one Workflow, has the name **Work item state**. Its
values are: Does not match, Waits in the queue, A Run is active, and Needs you.

A new Trigger event for an item starts a Run in a new thread. Its Work context lists the earlier
Runs for the item, so the agent can read their threads. While a Run is active for an item, a new
occurrence waits in the queue with the reason "a Run is active", and it starts a Run after that Run
ends.

### A plan goes to the one who started the thread

- A Workflow can start its agent in plan mode. The Run then waits, and "Needs you" shows "a plan is
  ready". The message of the person accepts or changes the plan, and the agent does the work in the
  same Run.
- A thread that an agent started in plan mode gives its plan to the parent agent in a wake turn.

### What stops a Run, and what its end releases

- A person stops a Run, and the chat agent can stop it for the person. The time limit stops it.
- A Workflow that goes off, a Workflow that changes, and an item that no longer matches do not stop
  an active Run (**Decline, don't unwind**).
- A daemon stop is not an end. The Run continues at the next start, and it takes its scheduler slot
  before a new Run starts. A Run gets no grace time at a daemon stop.
- The end of a Run releases the Claim, the Branch lease, the scheduler slot, and the Harness
  processes of its threads with their background work.

### Where the person takes part

The person answers an approval request or an agent question of a Run that waits, reads a plan,
sends a message to the thread of a Run, stops a Run, and acts on a Park. A Workflow has no setting
for "do not wait for the person": the instructions hold that. Cogwork notifies the person when an
item goes to "Needs you" and when the agent calls `tell-person`. It does not notify the person when
a Run ends as done.

## Considered options

- **A check of the end that the author names.** Not now. The match of the Trigger is the one rule,
  and a condition gives a checked end.
- **A count of retries for a Run, beside the count of continuations.** Rejected. Two counts for one
  event do not agree in each case. The shared layer has the count.
- **A second Run after a failed result.** Rejected by ADR 0059. The retry time is the one exception,
  because the agent named the moment at which the cause ends.
- **The hop cap.** Rejected. It needs the Lineage, and the limit of Runs for one item stops the same
  loops with the facts that the Run records have.
- **A setting "continue the thread of the last Run for this item".** Not now. A new thread keeps the
  context small, and the agent decides if it needs the old thread.
- **The plan is the result, and the Run ends.** Rejected. A chain with no person uses a first
  Workflow that is not in plan mode and gives a plan as its result.
- **A setting "fail and do not wait".** Rejected (ADR 0054). Symphony holds this rule in its prompt.

## Consequences

- **An agent that works for more than 2 hours** needs a Workflow with a longer time limit.
- **A Park after a Stop stays** until the person acts or the item no longer matches.
- **One broken install can still end many Runs.** The group in "Needs you" makes it one entry.
- **The numbers are defaults:** 3 continuations, 2 hours, 5 Runs. The check of ADR 0059 after 14
  days of use is the judge.
- **Not verified:** none of these rules ran. The generated test of ADR 0059 must include a Run that
  ends with each value of the table, a dismiss, and a retry time.
