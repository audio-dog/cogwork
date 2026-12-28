import { WorkflowAvailability } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";

import { subscription } from "../github/trigger-source-fixtures";
import { triggerEntry } from "./provider-trigger-source";
import { combineTriggerSources, type TriggerHealthReport, type TriggerSource } from "./trigger-source";

const memberSource = (
  key: string,
  script: (report: TriggerHealthReport) => Effect.Effect<void>,
): TriggerSource => ({
  id: "github",
  entries: [triggerEntry(key, key, "github", "issue", "condition", [])],
  availability: () => Effect.succeed(WorkflowAvailability.cases.Available.make({})),
  observe: (_subscriptions, _readPort, reportHealth) =>
    reportHealth === undefined ? Stream.empty : Stream.fromEffect(script(reportHealth)).pipe(Stream.drain),
});

describe("combineTriggerSources", () => {
  it.effect("keeps one member's health failure when another member of the same source polls clean", () =>
    Effect.gen(function* () {
      const trackerFailed = yield* Deferred.make<void>();
      const pullsClean = yield* Deferred.make<void>();
      const tracker = memberSource("github.issue-has-label", (report) =>
        report("needs-triage: list failed").pipe(
          Effect.andThen(Deferred.succeed(trackerFailed, undefined)),
          Effect.andThen(Deferred.await(pullsClean)),
          Effect.andThen(report(null)),
        ),
      );
      const pulls = memberSource("github.pull-request-checks-failed", (report) =>
        Deferred.await(trackerFailed).pipe(
          Effect.andThen(report(null)),
          Effect.andThen(Deferred.succeed(pullsClean, undefined)),
        ),
      );
      const [combined] = combineTriggerSources([tracker, pulls]);
      const health = yield* Ref.make<ReadonlyArray<string | null>>([]);

      yield* Stream.runDrain(
        combined?.observe(
          [
            subscription("github.issue-has-label", "label"),
            subscription("github.pull-request-checks-failed", "checks"),
          ],
          undefined,
          (message) => Ref.update(health, (messages) => [...messages, message]),
        ) ?? Stream.empty,
      );

      assert.deepStrictEqual(yield* Ref.get(health), [
        "needs-triage: list failed",
        "needs-triage: list failed",
        null,
      ]);
    }),
  );
});
