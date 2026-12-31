# 0059 — A Work item that matches has an owner and a reason, and a Park has one meaning

- **Status:** accepted
- **Date:** 2026-12-15
- **Decided in:** [#1681](https://github.com/audio-dog/cogwork/issues/1681), with the maintainer. The
  resolution comment on that ticket has the table of decisions (NW-01 to NW-64) and each fact with
  its source.
- **Amends:** ADR [0034](./0034-trigger-observation-is-level-triggered.md) (a processed revision no
  longer makes an item quiet), ADR
  [0043](./0043-trigger-observation-holds-condition-state-and-writes-only-decisions.md) (the values
  of a decision, and a regular pass of the Scheduler) and engine ADR
  [0008](../../packages/engine/docs/adr/0008-assignee-ownership-gate.md) (the gate gives its reason
  when a person asks). Each one has a dated note.
- **Builds on:** ADRs
  [0048](./0048-the-chat-is-the-main-interface-and-the-engine-gives-the-agent-tools.md),
  [0053](./0053-the-end-of-a-turn-is-not-the-end-of-the-work.md),
  [0055](./0055-a-thread-is-the-conversation-and-a-run-is-a-record-of-unattended-work.md) and
  [0057](./0057-an-agent-uses-a-general-tool-first-and-output-actions-go.md), and engine ADR
  [0013](../../packages/engine/docs/adr/0013-a-follow-up-trigger-must-be-a-condition-the-agent-can-clear.md).
- **Amended by:** ADR
  [0065](./0065-a-run-ends-with-one-value-of-a-closed-set-and-one-limit-stops-a-loop.md)
  (2026-12-15). It decides the points that this ADR left for #1528. A Park is calculated, and it has
  two actions: "Try again" and "Dismiss". The work is done when the item no longer matches the
  Trigger that started the Run. The name of the state is **Work item state**. The **Park notice**
  goes.
- **Amended by:** ADR
  [0069](./0069-a-harness-has-one-or-more-accounts-and-a-usage-limit-is-a-state-of-an-account.md)
  (2026-12-16). A Harness account that has no usage left is a problem of a shared thing, and the
  reset time is its end. This is a fifth case in which Cogwork holds a Run back. For an account
  that is not installed or is signed out, Cogwork sends one notification and makes one entry in
  "Needs you".
- **On `main` before the rework** (2026-12-28): "After each Run, the engine reads the item again" holds for
  the conditions of a pull request. When the condition is still true, or when Cogwork cannot read the
  pull request, the item is a Park with the reason `Stuck`. An issue is not read again, because
  its label stays after a good Run.
- **On `main` before the rework** (2026-12-28): the engine refuses the first `stuck` of a writable Run
  and continues the same session one time. A second `stuck` makes the Park. This is not a second Run
  on the same input in the sense of point 3 below: it is one more turn of the same work, and it has a
  limit of one.
- **Changes:** the glossary terms **Park**, **Park reason**, **Handback record**, **Claim**,
  **Condition / occurrence** and **Source revision**. Each entry has a dated note. Each mechanism stays on `main` until the
  build ticket that replaces it closes.

## Context

Almost each day the maintainer must ask "why does this pull request get no follow-up?" or "why does
this ticket get no implement Run?". The rework must end that question.

The research of [#1680](https://github.com/audio-dog/cogwork/issues/1680) read 37 days of the Control
store and 123 tickets. It found these facts:

- **A Run ended as `succeeded` with its work not done.** 18 of 41 Runs that a failed check started
  made no commit. The check stayed red, and Cogwork recorded nothing for a person. ADR 0034 makes
  this: when a Run ends, its source revision is processed, and the item is quiet.
- **An agent decided if a person learned of it.** For a failed check with a cause outside the pull
  request, the agent reported "stuck" 2 times and "not stuck" 14 times.
- **One cause parked many items.** One broken install parked 13 items, and one Workflow setting
  parked 170. A person handed back each item.
- **Some items had no record.** Two pull requests were in conflict for 11 days with no row in the
  store, because a gate dropped them before the engine recorded them.
- **The classes came back after a fix.** "A Claim that no job holds" came back 4 times.

On `main`, the state of one Work item is in six places: the verdict in memory, the Coordination gate,
the processed revision, the refusals in memory, the Scheduler queue, and the park reasons. Each stall
was a case where two of these places did not agree, or where one stayed after its cause was gone.

The rework adds a second problem. The agent now does each write during the Run (ADR 0057). So an
agent can decide not to follow an instruction, end the Run, and leave the Trigger condition true.

## Decision

### The rule

For each Work item and each Workflow that is on, Cogwork can say one of two things at each moment:

- The item does not match, and Cogwork names the part of the Trigger that fails.
- The item matches, and it has one owner and one reason.

The **owner** is who must act next: Cogwork, the agent, or the person. It is not the assignee of the
item on GitHub or Linear.

### One function calculates the state of an item

One function calculates the state of one Work item for one Workflow from the facts of this moment.
It replaces the verdict, the Coordination gate, the test on the processed revision, and the refusals
that are only in memory. A state that is calculated each time cannot stay after its cause is gone.

| Value              | Who must act next                                                 | Examples of the reason                                                          |
| ------------------ | ----------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Does not match     | No one                                                            | "Blocked by an open issue." "The Workflow is off." "No check is failed."        |
| Waits in the queue | Cogwork. For a shared problem: the person, who corrects the thing | "No free slot." "Retry at 14:05." "Claude is signed out."                       |
| A Run is active    | The agent                                                         |                                                                                 |
| Needs you          | The person                                                        | "The Run waits for your approval." "The Run ended, and the check is still red." |

- A reason is a value from a closed set, with its data. It is not free text.
- A Claim alone never means that a Run is active. Only an active Run does.
- A fact that Cogwork cannot read at this moment is "not known". It is not "false". The item waits in
  the queue with that reason.
- The values `Done` and `Quiet` of `main` go. They are the two values where a true condition has no
  owner.

The Workflows spec gives this state its final name.

### A Trigger is a condition or an occurrence

- A **condition** is a state of the item that a Run must make false, for example "a check is
  failed". It must be a state that a Run can make false (engine ADR 0013).
- An **occurrence** is a thing that occurred one time, for example a new comment. Its record stays
  until a Run acted on it or the engine refused it. A refusal is a record with its reason.

### After each Run, the engine reads the item again

The agent keeps its judgment, and code decides what "done" means.

1. "I did not do it, because…" is a normal end. The agent gives a failed result with its reason.
2. When the Run ends, the engine reads the condition again. If it is false, the work is done. If it
   is still true, the item goes to the person, with the reason of the agent or with "the agent
   reported done, and the condition is still true". This does not depend on what the agent reported.
3. Cogwork starts no second Run on the same input. The processed revision is now only this guard. It
   no longer makes the item quiet.

### What a Park is

Three things are different, and only the third is a Park.

1. **A problem with a thing that Runs share.** Examples: a Harness is signed out, a required MCP
   server is not ready, the folder of a Project is missing. It is a state of that thing, and it
   shows at that thing, one time. The Work items that need the thing wait in the queue with that
   reason. Nothing is parked. When the person corrects the thing, the Runs start, and the person
   hands back nothing. Cogwork tells the person when a Workflow that is on needs a thing that is not
   ready.
2. **A Run that waits for the person.** The Run is active, and the agent asked for an approval or
   asked a question (ADR 0052, ADR 0054). It keeps its Claim and its Branch lease, and it uses no
   scheduler slot.
3. **A Park: a Run ended, and work is left.** Cogwork starts no new Run for this item and this
   Workflow by itself.

Only a Run that started can make a Park. So each Park has a thread, and the person can open that
thread and talk to the agent (ADR 0055).

A Park ends in three ways:

- The person says "Try again". A new Run starts.
- New input arrives, for example a new commit or a new comment. A new Run starts.
- The work is no longer necessary, for example the check is green. The Park goes away, and the
  person does nothing. No code ends the Park: the function calculates that the item does not match.

One exception: after a Stop of the person, only the person starts the work again (ADR 0055).

### Cogwork holds a Run back only when no agent can do the step

A Run that is held back has no thread, so the person has nothing to open. Thus Cogwork holds a Run
back in four cases only: the Harness of the step is not installed or is signed out, a required MCP
server is not ready, the folder of the Project or its Repository is missing, or the Workflow is not
valid.

In each other case the Run starts:

- **Cogwork cannot make the worktree.** The thread of the Run shows the failure with Retry, and no
  turn starts. After the retries, the item is a Park.
- **Worktree setup fails, the branch diverged, or a Git operation is in progress.** The agent gets
  the fact, and it corrects the problem or gives a failed result.
- **A problem during the Run,** such as a push that fails. The agent sees it and decides.

A full queue, a used daily budget, a Branch lease that a different Run holds, and a Trigger filter
that fails are not problems. They are normal waits, and each one has its reason.

### Where the person asks "why not?"

- **A page for one Work item,** which the person finds by URL, number or title. It gives one
  sentence for each Workflow, the Runs and the Parks. For an item that has no row, Cogwork reads
  that one item and runs the same function. The Assignee allowlist gives its reason there.
- **The chat agent,** with the `work-items` Tool.
- **The "Needs you" tab.**

Cogwork writes nothing on GitHub or Linear for this. After a time in which Cogwork did not run, it
says so at the start, with the number of items that waited. A setting "Start Cogwork at login"
exists, and it is off by default.

### No timer watches for a late item

A wait that Cogwork owns has no time limit, and Cogwork has no watchdog. Only the Run keeps a time
limit. In place of a timer:

- The Scheduler makes a pass when a poll ends. On `main`, six signals wake the Scheduler, and a
  signal that is not sent is a stall with no end. With the pass, the same bug costs 60 seconds.
- Each call that can hang has a deadline at the call, and each loop is supervised. These are rules of
  this repository (`docs/agent-patterns/effect-time-bounds.md`, `effect-fiber-lifecycle.md`).

### The checks

- **One generated test is required** for the code between "the provider reports a fact" and "a Run
  starts". It makes thousands of random sequences of events: a check fails, a Run ends, the daemon
  starts again, the person presses Stop, time passes. After each event it checks two rules: each
  item that matches has an owner and a reason, and no two Runs start for the same input.
- **The test must fail on three bugs that `main` had and corrected.** An agent puts each one back in
  a copy and runs the test. A test that cannot fail proves nothing.
- **One Scenario for each reason that a person can see.**
- **After 14 days of use of the rework build,** an agent runs the queries of the research again. The
  target is 0 items with a true condition, no Run, and no entry for the person.

## Considered options

- **A time limit on each wait that Cogwork owns, with a watchdog and a "Cogwork is late" entry.**
  Rejected by the maintainer. Such a timer finds only a wait that Cogwork cannot explain. It gives
  false alarms after the laptop sleeps, and the person cannot act on the alarm. It does not see an
  item that the engine does not know of, which is the probable cause of the longest wait in the
  research.
- **Two kinds of Park,** one that ends when its cause ends and one that a person ends. Rejected. It
  kept one word for two things. A shared problem is now a state of the shared thing.
- **A Park for a Run that did not start.** Rejected. Such a Park has no thread.
- **A second Run when the condition is still true.** Rejected. A Run on the same input is a loop
  (engine ADR 0013).
- **Start a Run that needs a Harness that is signed out, and let it fail,** as t3code does for a
  scheduled task. Rejected. The Run is certain to fail, and each failure is one more entry for the
  person.
- **Write the state on the pull request or the issue.** Rejected. It costs requests, the team sees
  it, and the engine no longer writes after a Run (ADR 0048).
- **The `result` Tool checks a "done" claim and sends the agent back.** Not now. The read after the
  Run gives the guarantee, and it counts how often an agent reports "done" with the condition still
  true. Add this when that number is high.
- **A stored history of each reason that an item waited, and counts of the items that do not
  match.** Not now. The first only records, so it is safe to add later. The second needs reads that
  Cogwork does not make today.

## Consequences

- **The rule for a new part:** does it decide when a Run starts, or does it only record? Only a part
  that decides can stop an item. Keep those parts as few as possible.
- **Mechanisms that go with the build:** the verdict with its value `Done`, the Coordination gate
  with its value `Quiet`, the refusals in memory, and the park reasons for a problem of the
  environment. [#1528](https://github.com/audio-dog/cogwork/issues/1528) decides the park reasons
  that stay, and if the **Park notice** stays: it is a write on the provider.
- **#1528 also decides:** the number of retries before a Park, how many Runs in a row a condition
  can start on new input, if "Try again" continues the thread of the Run, the check at the end of a
  Run for an occurrence, and the time limit of a Run.
- **The instructions of a Workflow must not push the agent to report success.** On `main`, an
  instruction told the follow-up agent to "speak and ask for a re-run", and the Run then ended as
  `succeeded`.
- **One broken install can end many Runs,** because a failed Worktree setup does not hold a Run
  back. The suggestion for #1528: "Needs you" puts the Parks with the same cause in one group.
- **A Scenario cannot start a Run today.**
  [#1732](https://github.com/audio-dog/cogwork/issues/1732) gives a Scenario a scripted issue
  tracker and code host.
- **A slow poll is not solved.** A poll that does not report a fact is the probable cause of a wait
  of 58 minutes in the research. The metrics that measure it exist on `main`, and nothing reads
  them.
- **Not verified:** the property test function of `@effect/vitest` is in the installed version, and
  it did not run for this purpose. A small test must prove it before the build depends on it.
