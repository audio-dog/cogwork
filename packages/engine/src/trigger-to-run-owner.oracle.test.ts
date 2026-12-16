/*
 * This oracle owns the rule that the rework must hold and that `main` does not hold: a pull request
 * with a failed check has an owner and a reason after each event, also after a Run that ended as
 * done. It owns the verdict of Trigger observation and the gate of Coordination.
 *
 *   agent: the Run ends as done, the check is red   // → the item goes to the person, or a Run starts
 *
 * On `main` the processed revision makes such an item quiet: the condition is true, no Run starts,
 * and nothing shows the item to a person. NW-03 and NW-31 of issue 1681 decide that the engine
 * reads the item again when a Run ends, and that an item whose condition is still true goes to the
 * person. This file is red on `main` for that reason, and it stays red until the rework.
 *
 * The owner law. For every history, after each event, each pull request with a failed check has an
 * owner and a reason, unless a Claim that no job holds waits for its second heartbeat.
 *
 * The model, the histories, the driver and the limits are those of `trigger-to-run.oracle.test.ts`.
 */
import { oracleProperty } from "@tanstack/oracles";

import {
  driver,
  histories,
  laws,
  model,
  ownerCheck,
  reached,
  states,
  withoutOwner,
} from "./trigger-to-run-oracle-parts";

oracleProperty({
  id: "owner-and-reason",
  law: {
    statement:
      "For every history, after each event, each pull request with a failed check has an owner and a reason, unless a Claim that no job holds waits for its second heartbeat.",
    authority: "NW-01, NW-03, NW-31 and NW-60 of issue 1681 (ADR 0059).",
    limits:
      "It does not state which reason an item has. The agent is a fake, and the Coordination store is in memory.",
  },
  owns: ["src/trigger-observation-verdict.ts", "src/coordination.ts#fold"],
  histories: {
    arbitrary: histories,
    measured: Object.values(states),
    runs: 25,
    fixedSeeds: [1694],
    fixed: [
      {
        name: "queued",
        history: [
          { kind: "fail", pull: 1 },
          { kind: "fail", pull: 2 },
        ],
      },
      {
        name: "a Run ends as done, and the check is still failed",
        history: [
          { kind: "fail", pull: 1 },
          { kind: "end", pull: 1, outcome: "done", releaseFails: false },
        ],
        enters: [states.quiet],
      },
    ],
  },
  model,
  reached,
  driver,
  check: ownerCheck("owner-and-reason"),
  calibrations: [
    {
      name: "a queued pull request with no owner",
      law: laws.owner,
      history: { fixed: "queued" },
      corrupt: withoutOwner(1, 2),
    },
  ],
});
