import {
  BranchName,
  keyOf,
  type StartOverPreview,
  WorkItemId,
  WorkItemRef,
  WorkspaceId,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Ref from "effect/Ref";
import { TestConsole } from "effect/testing";

import { startOver } from "./start-over-command";

const issue = WorkItemRef.cases.Issue.make({
  workspace: WorkspaceId.make("cogwork"),
  id: WorkItemId.make("#1048"),
});

const noWorktree: StartOverPreview = { runs: 3, branch: null, unpushedCommits: 0, pullRequest: null };

const daemonOf = (sent: Ref.Ref<ReadonlyArray<WorkItemRef>>, preview = noWorktree) => ({
  preview: () => Exit.succeed(preview),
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

  it.effect.each([
    { unpushedCommits: 1, phrase: "1 commit not pushed", pullRequest: null, closes: "" },
    {
      unpushedCommits: 4,
      phrase: "4 commits not pushed",
      pullRequest: { number: 1050, url: "https://github.com/audio-dog/cogwork/pull/1050" },
      closes:
        " It also closes pull request #1050 (https://github.com/audio-dog/cogwork/pull/1050) and deletes its remote branch.",
    },
  ])(
    "names the branch, $phrase, and the pull request it closes in the question",
    ({ unpushedCommits, phrase, pullRequest, closes }) =>
      Effect.gen(function* () {
        const sent = yield* Ref.make<ReadonlyArray<WorkItemRef>>([]);
        const asked = yield* Ref.make<ReadonlyArray<string>>([]);

        yield* startOver(
          { workspace: "cogwork", item: "#1048", yes: false },
          (question) => Ref.modify(asked, (all) => [true, [...all, question]]),
          daemonOf(sent, {
            runs: 1,
            branch: BranchName.make("1048-start-over"),
            unpushedCommits,
            pullRequest,
          }),
        );

        assert.deepStrictEqual(yield* Ref.get(asked), [
          `Start over ${keyOf(issue)}? Cogwork stops an active Run, then deletes the item's coordination records, Workflow action plans, 1 Run, worktree, and local branch 1048-start-over (${phrase}).${closes}`,
        ]);
      }),
  );
});
