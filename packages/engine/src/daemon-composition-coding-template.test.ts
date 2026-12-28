import { WorkItemId, WorkItemRef } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { enableGithubCodingPipeline, Fixture, testLayer } from "./daemon-composition-fixtures";
import { Scheduler } from "./scheduler";
import { TriggerObservation } from "./triggers/trigger-observation";

const isLabelWrite = (request: Request) =>
  request.method === "POST" && request.url.endsWith("/issues/1/labels");

describe("daemon composition", () => {
  it.effect("creates, publishes, and enables the coding template before triaging through the daemon", () =>
    Effect.gen(function* () {
      const fixture = yield* Fixture;
      const { rpc, workflowsBefore, templates, workspace } = yield* enableGithubCodingPipeline();
      assert.deepStrictEqual(workflowsBefore, []);
      assert.includeMembers(
        templates.map(({ id }) => id),
        ["github-coding-pipeline", "linear-coding-pipeline"],
      );
      const eligible = yield* (yield* TriggerObservation).eligible;
      assert.deepStrictEqual(
        eligible.map(({ event }) => event.key),
        [WorkItemRef.cases.Issue.make({ workspace, id: WorkItemId.make("#1") })],
      );
      yield* rpc.SetScheduling({ desired: "running" });
      const scheduler = yield* Scheduler;
      assert.strictEqual(yield* scheduler.tick(), 1);
      yield* scheduler.awaitIdle;

      const labelWrite = fixture.fetchStub.mock.calls.some(([input, init]) =>
        isLabelWrite(new Request(input, init)),
      );
      assert.isTrue(labelWrite);
    }).pipe(Effect.provide(testLayer()), Effect.scoped),
  );
});
