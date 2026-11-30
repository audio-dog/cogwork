import { keyOf, WorkItemId, type WorkItemRef, WorkspaceId } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import { TestConsole } from "effect/testing";

import { startOver } from "./start-over-command";

const issue: WorkItemRef = {
  _tag: "Issue",
  workspace: WorkspaceId.make("cogwork"),
  id: WorkItemId.make("#1048"),
};

const daemonOf = (sent: Ref.Ref<ReadonlyArray<WorkItemRef>>) => ({
  preview: () => Effect.succeed({ runs: 3 }),
  startOver: (item: WorkItemRef) => Ref.update(sent, (items) => [...items, item]),
});

describe("start-over command", () => {
  it.effect("sends nothing when the person declines", () =>
    Effect.gen(function* () {
      const sent = yield* Ref.make<ReadonlyArray<WorkItemRef>>([]);

      yield* startOver(
        { workspace: "cogwork", item: "#1048", yes: false },
        () => Effect.succeed(false),
        daemonOf(sent),
      );

      assert.deepStrictEqual(yield* Ref.get(sent), []);
      assert.deepStrictEqual(yield* TestConsole.logLines, ["Start over cancelled."]);
    }),
  );

  it.effect.each([
    {
      yes: false,
      questions: [
        `Start over ${keyOf(issue)}? Cogwork stops an active Run, then deletes the item's coordination records, Workflow action plans, and 3 Runs.`,
      ],
    },
    { yes: true, questions: [] },
  ])("asks $questions.length times with yes=$yes, then sends the item", ({ yes, questions }) =>
    Effect.gen(function* () {
      const sent = yield* Ref.make<ReadonlyArray<WorkItemRef>>([]);
      const asked = yield* Ref.make<ReadonlyArray<string>>([]);

      yield* startOver(
        { workspace: "cogwork", item: "#1048", yes },
        (question) => Ref.modify(asked, (all) => [true, [...all, question]]),
        daemonOf(sent),
      );

      assert.deepStrictEqual(yield* Ref.get(asked), questions);
      assert.deepStrictEqual(yield* Ref.get(sent), [issue]);
    }),
  );
});
