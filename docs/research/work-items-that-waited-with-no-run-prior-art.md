# Work items that waited with no Run: prior art

Part of [Work items that waited with no Run](./work-items-that-waited-with-no-run.md).

Read date: 2026-12-14. These files record facts. They are not a design for Cogwork (technical
disposition: _Prior art is a fact, not a decision_).

## The parts

1. [Reconcile loops that read the current state on each pass](./work-items-that-waited-with-no-run-prior-art-reconcile-loops.md)
   (Kubernetes controllers)
2. [Durable execution](./work-items-that-waited-with-no-run-prior-art-durable-execution.md) (Temporal,
   Restate), and
   [how a person finds stuck work](./work-items-that-waited-with-no-run-prior-art-durable-execution-stuck-work.md)
3. [Dead-letter queues](./work-items-that-waited-with-no-run-prior-art-dead-letter-queues.md)
4. [A service level objective on wait time, with an alert](./work-items-that-waited-with-no-run-prior-art-wait-time-objective.md)
5. [Deterministic simulation tests with injected faults](./work-items-that-waited-with-no-run-prior-art-deterministic-simulation.md)
   (FoundationDB, TigerBeetle, Antithesis)
6. [TanStack Oracles](./work-items-that-waited-with-no-run-prior-art-tanstack-oracles.md) (alpha)
7. [Two related patterns](./work-items-that-waited-with-no-run-prior-art-related-patterns.md): the
   transactional outbox, and a lease with a fencing token

## How the facts were read

- A research agent read each source and wrote the label and the URL beside each claim: `read in docs`
  (the official documentation, a specification, or a paper by the authors), `read in source`, or
  `inference`.
- All sources are primary sources. The two pattern pages of microservices.io are by the author who
  named the patterns.
- Not read: the `tctl` documents and the documents of the Temporal SDK deadlock detector. For TanStack
  Oracles, the part lists each file that was read and each that was not. The package was not installed
  and not run.
- One claim was checked again for this note: the npm record of `@tanstack/oracles` gives version
  0.0.7, created 2026-12-03 and changed 2026-12-11. **[R]**

## The classes

The maps use the maintainer's list from the ticket, C1 to C9, and three classes that the data added.
The tickets added C13 to C15; they are not in the maps.
The column "Data" gives the classes of this note that belong to each.

| Class | In words                                                                                 | Data                 |
| ----- | ---------------------------------------------------------------------------------------- | -------------------- |
| C1    | A defect in new engine code                                                              | W-03 (9 Parks), W-19 |
| C2    | A change to one system that stopped admission in a different system                      | W-01, W-03, W-18     |
| C3    | A Park for an environment fault: the sandbox, a dependency install, a Harness stop       | W-02 to W-05, W-11   |
| C4    | An agent that reported an unmet precondition, or asked a person to act, and did no more  | W-10, W-14           |
| C5    | A branch that a different worktree used, or a worktree that diverged                     | W-06, W-07, W-08     |
| C6    | A pull request whose base changed                                                        | W-09                 |
| C7    | A Claim that no job held                                                                 | W-12                 |
| C8    | A Trigger revision that the engine recorded as processed while the condition stayed true | W-14, W-15           |
| C9    | A poll that was slow or stopped                                                          | W-13                 |
| C10   | A gate that drops the item before the engine observes it                                 | W-16                 |
| C11   | The daemon did not run                                                                   | W-17                 |
| C12   | A condition that the agent cannot clear starts a Run again and again                     | W-14                 |
| C13   | Scheduler slots or the daily budget used by work that cannot start                       | tickets only         |
| C14   | A Park that stayed after its cause was gone, or that had a wrong reason                  | W-11, tickets        |
| C15   | A Run record or the UI showed a state that was not true                                  | tickets only         |

## The map

Each cell is `inference`. "Prevents" means that the class cannot occur or is found before release.
"Finds" means that the class can occur, and a person learns of it. The reason for each cell of C1 to
C9 is in the part of that item.

| Class | Reconcile loop | Durable execution | Dead-letter queue | Objective on wait time | Deterministic simulation | TanStack Oracles |
| ----- | -------------- | ----------------- | ----------------- | ---------------------- | ------------------------ | ---------------- |
| C1    | finds          | finds             | finds             | finds                  | prevents                 | prevents         |
| C2    | finds          | cannot touch      | cannot touch      | finds                  | prevents                 | prevents         |
| C3    | finds          | finds             | finds             | finds                  | cannot touch             | cannot touch     |
| C4    | finds          | cannot touch      | cannot touch      | finds                  | cannot touch             | cannot touch     |
| C5    | finds          | cannot touch      | finds             | finds                  | prevents                 | prevents         |
| C6    | prevents       | cannot touch      | cannot touch      | finds                  | prevents                 | prevents         |
| C7    | prevents       | prevents          | prevents          | finds                  | prevents                 | cannot touch     |
| C8    | prevents       | cannot touch      | cannot touch      | finds                  | prevents                 | prevents         |
| C9    | finds          | finds             | cannot touch      | finds                  | cannot touch             | cannot touch     |
| C10   | finds          | cannot touch      | cannot touch      | finds                  | prevents                 | prevents         |
| C11   | finds          | cannot touch      | cannot touch      | finds                  | cannot touch             | cannot touch     |
| C12   | finds          | finds             | finds             | cannot touch           | prevents                 | prevents         |

Reasons for C10 to C12:

- **C10.** A controller writes its conditions the first time it visits a resource, so an object that
  the loop does not own can carry that fact. An execution, a message, or a Run that did not start has
  no record in a durable execution system or a queue. An objective finds the wait only if its
  indicator reads the provider and does not use the gate. A simulation or an oracle prevents it only
  if a property says "each open pull request of the account has a Run, a Park, or a reason".
- **C11.** A loop that reads the current state does the work on its next pass, and a lease `renewTime`
  shows a second process that the first stopped. The other server-side items must run to record
  anything. An objective finds it only if a process other than the daemon measures the wait. A test
  cannot keep the app of a person open.
- **C12.** A work queue with a backoff for each item limits the repeat, and its retry count shows it.
  A retry count (Temporal `attempt`, SQS `maxReceiveCount`) ends the repeat at a limit. An objective
  on wait time sees no wait, because Runs start. A simulation or an oracle prevents it if the model
  has a provider that reports a condition which no Run can clear.

## Three facts that apply to more than one class

- **A level and an edge.** Kubernetes: "level-based rather than edge-based", and a controller "must not
  rely on a change unless it also records the information it last made the decision on". Cogwork reads
  the level on each poll, and then compares a revision key with the processed key (ADR 0034). The
  second step is an edge test. `inference`
- **A lease that ends without its holder.** The Kubernetes Lease, the SQS visibility timeout, and the
  Temporal Start-To-Close and Heartbeat timeouts each return the work when the holder does not renew.
  None of them needs a second process to find the dead holder first.
- **The symptom and the cause.** An objective on wait time finds each class that makes a wait, also a
  class that no one named, but it gives no cause. A condition with a `reason` gives the cause, but only
  for the objects that a controller visited and wrote.
