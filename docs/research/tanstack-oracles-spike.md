# Spike: TanStack Oracles on the engine code between a provider fact and the start of a Run

Ticket: [Spike TanStack Oracles on one engine module](https://github.com/audio-dog/cogwork/issues/1694).
Date: 2026-12-16. Base: `main` at `d027345dc`. Branch: `spike/1694-tanstack-oracles`, which is not for
merge. Two of its test files are red on `main` by design.

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

## The words of this note

- **Oracle testing** generates many sequences of events, runs the real code on each one, and compares
  what the code did with a small independent **model** of what it must do. TanStack Oracles
  (`@tanstack/oracles`) is a tool for this on Vitest. It calls one rule a **law** and one sequence a
  **history**.
- A **constructed history** is a sequence that a person wrote, with a random tail added.
- The **gap check** (`oracle-gaps`) is the mutation step of the tool. It makes one small change to a
  copy of the code (an **injected fault**, or mutant) and runs the oracle. A fault that no law notices
  is a **gap**.
- The **base line** is `it.effect.prop` of `@effect/vitest`: the same rules with no new tool.
- An **owner** is who must act next for a Work item: the agent, Cogwork, or the person (NW-01 of
  [the grill](https://github.com/audio-dog/cogwork/issues/1681#issuecomment-7744302926)).

## Answer

Oracle testing found each of the three old bugs, and the gap check found one test gap that the present
tests do not find. The value came from three parts: the two rules, the fake provider, and the
histories that a person wrote. The base line has the same three parts and found the same three bugs,
but it needed more runs for two of them. The part that only TanStack Oracles has is the gap check.

**Recommendation: permit, do not require.**

- **Require the generated test of NW-60, written with `it.effect.prop`.** It needs no new dependency,
  it runs in 4 seconds, and it found the three bugs. Add each known bad sequence as a fixed case:
  with 25 runs, random generation reached 3 of the 7 states that the rules need, and with 1,000 runs
  it did not reach the Park after three failed Runs.
- **Permit TanStack Oracles for one kind of code:** a module that holds state across a sequence of
  operations and guards an invariant of the retention bar (scheduling, claiming, recovery,
  idempotency). Use its gap check as a tool that an agent runs when it writes or changes such a test,
  to find what the test cannot see. Do not put it in the check of each pull request now.
- **Do not make it a requirement of a build ticket.** The package is at 0.0.7 and 13 days old, it
  released 5 versions in 8 days, its lint rules are for ESLint and this repository uses Oxlint, and
  the two laws of this spike killed fewer injected faults than the present tests.
- **The two specs:** a build ticket for the AFK system requires the generated test of NW-60 to pass.
  A build ticket for the chat requires only its Scenario, until the conversation model exists in
  code and has a state that such a test can drive.

## What was built

The harness runs the real code on `TestClock`, with no network [R]:

| Part                                                                                  | Real or fake                                                                   |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| GitHub                                                                                | A scripted `GitHubClient`: two pull requests, one check each.                  |
| Pull request Trigger source (`checkFactsOf`, the read plan, the poll each 60 seconds) | Real                                                                           |
| Trigger observation (condition state, verdict, queue)                                 | Real                                                                           |
| Scheduler, one slot                                                                   | Real                                                                           |
| `sweepUnheldClaims` (the heartbeat of crash recovery)                                 | Real                                                                           |
| Coordination                                                                          | The real `fold` and `makeCoordination` on a store in memory                    |
| Trigger observation store, Run ledger                                                 | The memory layers of `main`                                                    |
| Workflow Run                                                                          | A fake agent. It copies the Coordination writes of `workflow-run-attempts.ts`. |

A history is a list of six events: the check fails, the check passes, a new commit, a Run ends (as
done or as failed, and the release of its Claim can fail), a heartbeat, time passes.

The two rules, in `trigger-to-run-rules.ts`, which imports no engine code:

1. **Owner.** After each event, each pull request with a failed check has an owner and a reason. An
   item in the queue while the one slot is free also breaks the rule, because its reason is not true.
   The rule has two forms. The form of NW-03 has one exception: a Claim that no job holds can stay
   for two heartbeats. The form of `main` has a second exception: a Run ended as done on this input
   (ADR 0034).
2. **One Run for one input.** A Run starts for one input one time, plus one time for each Run on
   that input that ended as failed. A Work item never has two active Runs.

Files: `trigger-to-run-rules.ts` (243 lines), `trigger-to-run-harness.ts` (418),
`trigger-to-run-oracle-parts.ts` (239), two oracle files (199), two `it.effect.prop` files and the
schema (89). The harness and the rules serve the two tools.

## What the oracle found

**On `main` with no change [R].** The NW-03 form of the owner rule fails. The shortest history:

```text
1. The check of pull request 2 fails.          -> a Run starts
2. The agent ends the Run as done.             -> the check is still failed, the gate is Quiet,
                                                  and the item has no owner
```

This is the third bug of NW-61, and `main` does it by design. The `main` form of the owner rule and
the Run rule pass, also with 1,000 generated histories in each of 4 campaigns. The oracle found no
new defect in `main`.

**A test gap in the present tests [R].** Two injected faults in `scheduler.ts` make the Scheduler keep
the slot of a Workspace after a Run ends: `release` without `perWorkspace: workspaceLoad(...)`, and
`bumped` without `next.delete(key)`. With each one, the second Work item of a Workspace stays in the
queue with no end. The 20 present test files that depend on `scheduler.ts` pass with each fault. The
owner rule fails, because an item is in the queue while the slot is free. This is the class "a Run
that started late" (W-13) of [the research](https://github.com/audio-dog/cogwork/issues/1680).

## The outside judge

### 1. The three old bugs, put back one at a time [R]

| Bug                                                                   | Oracles, 25 runs, with constructed histories | Oracles, generated histories only                         | `it.effect.prop`, generated only                                        |
| --------------------------------------------------------------------- | -------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------- |
| The same check fails again on the same commit (`62cb5a624`)           | Fails                                        | 25 runs: fails with 1 of 2 random seeds. 100 runs: fails. | 100 runs: passes. 500 runs: fails.                                      |
| A Claim that no job holds (`e8e73aa15`)                               | Fails                                        | 25 and 100 runs: passes. 500 runs: fails.                 | 100 runs: passes. 500 runs: fails with 1 of 2 seeds. 2,000 runs: fails. |
| A Run ends as done with the condition still true (`Quiet`, on `main`) | Fails                                        | 25 runs: fails with 3 of 4 random seeds.                  | 100 runs: fails.                                                        |

Each failure names the owner rule and gives a history of 2 to 5 events. Two examples that no person
wrote:

```text
Bug 1:  the check of pull request 1 fails; the same job runs again and fails while the Run is
        active; the Run ends as done.          -> Quiet, but the second failure is a new input
Bug 2:  the check fails; the Run ends as done and the release of its Claim fails; a heartbeat;
        the check fails again; a heartbeat.    -> the Claim stays, and the item has no owner
```

Bug 2 was put back as a heartbeat that frees no Claim. The commit added the function, so a revert
removes what the harness calls.

### 2. Injected faults that the tests kill [R]

The gap check made 537 faults in four files. 432 are in code that the oracle owns: `checkFactsOf`,
`sweepUnheldClaims`, `scheduler.ts` and `trigger-observation-verdict.ts`. The present tests are each
present test file that depends on the changed file (`vitest related`, 12 to 57 files).

|                                                | Killed, of 432 |
| ---------------------------------------------- | -------------- |
| The present tests                              | 318 (74 %)     |
| The oracle, by a law                           | 157 (36 %)     |
| The oracle, by a law, a crash or a setup error | 195 (45 %)     |
| The oracle and not the present tests           | 2              |
| The present tests and not the oracle           | 125            |

The owner rule rejected all 157. The Run rule rejected no fault first. The gap check reports 275 gaps;
61 of them are code that no history reached, such as the limit settings and a failure of the Run ledger.

## Cost

|                                                                                                                                                         | Measured [R]                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| From the start of the session to the first run of the harness that passed. This includes the read of the tool's skills and docs and of the engine code. | 10 minutes (12:47 to 12:58); 661 lines |
| From there to the first run of the oracle file that passed                                                                                              | 3 minutes; 438 lines                   |
| The `it.effect.prop` files, with the same harness                                                                                                       | 2 minutes; 89 lines                    |
| The lint of the repository: 23 errors at the first run, 11 of them in the rules                                                                         | 6 minutes                              |
| One run of the oracle file (2 laws, 48 tests, 25 runs)                                                                                                  | 6.1 seconds                            |
| One run of the `it.effect.prop` file (2 rules, 100 runs each)                                                                                           | 3.9 seconds                            |
| One gap check (537 faults, 18 cores)                                                                                                                    | 3 minutes 57 seconds                   |
| The present tests on the 432 faults                                                                                                                     | 68 minutes of test time                |

## Facts about the tools

- `@tanstack/oracles` 0.0.7 installed through the release-age gate, with no exclusion in
  `pnpm-workspace.yaml` [R]. Its peers are `vitest ^4.1.0 || ^5.0.0` and `fast-check ^4.0.0` [S]. It
  runs on Vitest 5.1.0 [R]. `fast-check` is a new dev dependency: Effect 4.2.1 does not use it [S].
- Oracles does not take `it.effect`. `oracleProperty` registers its own tests, and its driver returns
  a Promise [S]. The driver runs the Effect program with `Effect.runPromise`, `Effect.scoped` and
  `TestClock.layer()`. `TestClock.adjust` works, and the gap check found no test that is not
  deterministic [R].
- The gap check ran on the Effect code and on TypeScript 7 with no change [R]. It uses its own copy
  of the TypeScript compiler [D].
- `it.effect.prop` uses `effect/Arbitrary`, not fast-check, and it takes a `Schema` [S]. It prints
  the shortest input and a replay token [R]. It gives one Scope and one `TestClock` to all runs of a
  property, so each history must get its own [R].
- `@tanstack/eslint-plugin-oracles` holds the lint rules of the tool [D]. It did not run here.
- pnpm prints "Agent skills awaiting approval: @tanstack/oracles" [R]. The skills were read from
  `node_modules` and were not approved.
- The lint of this repository rejects two shapes that the examples of the tool use: an `async`
  driver, and a value of an observation that is read with a type assertion [R].

## Limits

- The agent is a fake. A fault in `workflow-run.ts` is not in the path.
- The Coordination store is in memory. The Control store is not in the path.
- One Trigger, one Workflow, two pull requests, one slot. The events of
  [the Workflow model](https://github.com/audio-dog/cogwork/issues/1528#issuecomment-7746790474)
  (Stop, "Try again", "Dismiss", the limit of 5 Runs, a chain) are not in the histories, because
  `main` has no code for them.
- The model does not predict which owner an item has. A full model of the Scheduler can kill more
  faults; it is also a second Scheduler [I].
- The time to write is the time of one agent that had the grill record. It is not the time of a
  person.

## How to run

```sh
pnpm --filter @cogwork/engine exec vitest run src/trigger-to-run.oracle.test.ts src/trigger-to-run.prop.test.ts
pnpm --filter @cogwork/engine exec vitest run src/trigger-to-run-owner.oracle.test.ts src/trigger-to-run-owner.prop.test.ts
cd packages/engine && pnpm exec oracle-gaps --package . --config vitest.oracle.config.ts --seed 1694 \
  --source src/github/pull-request-read-plan.ts,src/crash-recovery.ts,src/scheduler.ts,src/trigger-observation-verdict.ts
```

The second command is red on `main`.
