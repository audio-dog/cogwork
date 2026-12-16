/*
 * This oracle owns the promise of the engine code between "the provider reports a fact" and "a Run
 * starts", for the Trigger "a check of a pull request failed". It checks the promise after each
 * event, on what a person can read: the queue, the Runs, the Parks and the Claims. It owns
 * `checkFactsOf`, `sweepUnheldClaims`, the Scheduler and the verdict of Trigger observation.
 *
 *   provider: the check of pull request 1 fails     // → a Run starts, or the item has an owner and a reason
 *   agent: the Run ends as done, the check is red   // → no second Run for that input
 *   provider: the same job runs again and fails     // → a Run starts: it is a new input
 *   store: the release of the Claim fails           // → two heartbeats later the item has an owner again
 *
 * Why does an item with a red check get no Run? Each known answer was a sequence of events that no
 * test had: a job that failed again with the same name on the same commit looked like the input
 * that a Run had processed, and a Claim that no job held kept its item behind the gate with no end.
 *
 * Three parts make the behaviour. The input is what the provider reports for a pull request: its
 * head commit and the run of its check. The owner is who must act next: the agent while a Run is
 * active, Cogwork while the item is in the queue or waits for its retry time, the person when the
 * item is parked. The processed revision is the input that a Run ended as done on.
 *
 * The owner law. For every history, after each event, each pull request with a failed check has an
 * owner and a reason, with two exceptions that `main` states. ADR 0034: a Run that ended as done on
 * an input makes the item quiet until the provider reports a different input. Commit e8e73aa15: a
 * Claim that no job holds stays until the second heartbeat that finds it. An item in the queue while
 * the one slot is free breaks the law also, because its reason is not true.
 *
 * The Run law. For every history, a Run starts for one input one time, plus one time for each Run on
 * that input that ended as failed, and a Work item never has two active Runs (NW-60, ADR 0034).
 *
 * The model is the list of provider facts after each event, which the history alone gives. The
 * check reads the trace of the fake agent to know which Run an end event ended; it does not predict
 * which owner an item has, only that one exists. The driver starts the real pull request Trigger
 * source on a scripted GitHub client, the real Trigger observation, the real Scheduler with one
 * slot, and the real `sweepUnheldClaims`, on `TestClock`.
 *
 * Limits. The agent is a fake that copies the Coordination writes of `workflow-run-attempts.ts`.
 * The Coordination store is in memory with the real `fold`. One Workflow, one Trigger, two pull
 * requests. The law does not state which reason an item has, or how long it waits in the queue.
 */
import { oracleProperty } from "@tanstack/oracles";

import {
  constructed,
  driver,
  histories,
  laws,
  model,
  ownerCheck,
  reached,
  runCheck,
  states,
  withoutOwner,
  withSecondStart,
} from "./trigger-to-run-oracle-parts";

const generated = {
  arbitrary: histories,
  states: Object.values(states),
  runs: 25,
  fixedSeeds: [1694],
  constructed,
  bases: 2,
};

oracleProperty({
  id: "owner-by-processed-revision",
  law: {
    statement:
      "For every history, after each event, each pull request with a failed check has an owner and a reason, unless a Run ended as done on that input, or a Claim that no job holds waits for its second heartbeat.",
    authority:
      "ADR 0034 (the processed revision), commit e8e73aa15 (a Claim that no job holds), commit 62cb5a624 (a job that fails again is a new failure), NW-01 of issue 1681.",
    limits:
      "It does not state which reason an item has. The agent is a fake, and the Coordination store is in memory.",
  },
  owns: [
    "src/github/pull-request-read-plan.ts#checkFactsOf",
    "src/crash-recovery.ts#sweepUnheldClaims",
    "src/scheduler.ts",
    "src/trigger-observation-verdict.ts",
  ],
  histories: generated,
  model,
  reached,
  driver,
  check: ownerCheck("processed-revision"),
  calibrations: [
    {
      name: "a queued pull request with no owner",
      law: laws.owner,
      history: { constructed: "queued" },
      corrupt: withoutOwner(1, 2),
    },
  ],
});

oracleProperty({
  id: "one-run-for-one-input",
  law: {
    statement:
      "For every history, a Run starts for one input one time, plus one time for each Run on that input that ended as failed, and a Work item never has two active Runs.",
    authority: "ADR 0034, NW-03 and NW-60 of issue 1681.",
    limits: "An input is the admission that the engine made. The owner law judges that identity.",
  },
  owns: [
    "src/github/pull-request-read-plan.ts#checkFactsOf",
    "src/crash-recovery.ts#sweepUnheldClaims",
    "src/scheduler.ts",
    "src/trigger-observation-verdict.ts",
  ],
  histories: generated,
  model,
  reached,
  driver,
  check: runCheck,
  calibrations: [
    {
      name: "a second Run for the first input",
      law: laws.oneRun,
      history: { constructed: "queued" },
      corrupt: withSecondStart(0),
    },
  ],
});
