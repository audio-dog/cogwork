import { assert, describe, it } from "@effect/vitest";
import * as Option from "effect/Option";

import { type StackPullRequest, StackSelection, selectStack } from "./stack-selection";

const pull = (
  number: number,
  headRef: string,
  fields: Partial<StackPullRequest & { readonly draft: boolean }> = {},
) => ({
  number,
  headRef,
  closingIssueNumbers: [],
  sameRepository: true,
  trustedAuthor: true,
  draft: false,
  stack: null,
  ...fields,
});

const inStack = (number: number, position: number) => ({ stack: { number, position } });

interface StackCase {
  readonly name: string;
  readonly openBlockers: Option.Option<ReadonlyArray<string>>;
  readonly pullRequests: ReadonlyArray<StackPullRequest>;
  readonly linearHistory?: boolean;
  readonly expected: StackSelection;
}

const cases: ReadonlyArray<StackCase> = [
  {
    name: "no open blocker starts from the base branch",
    openBlockers: Option.some([]),
    pullRequests: [pull(101, "12-first", inStack(7, 1))],
    expected: StackSelection.cases.BaseBranch.make({ branch: "main" }),
  },
  {
    name: "a blocker pull request in no stack is a line of one",
    openBlockers: Option.some(["#12"]),
    pullRequests: [pull(101, "feature", { closingIssueNumbers: [12] })],
    expected: StackSelection.cases.StackedOn.make({ pullRequest: 101, headBranch: "feature", stack: null }),
  },
  {
    name: "the top of the stack can belong to a sibling",
    openBlockers: Option.some(["#12"]),
    pullRequests: [pull(101, "12-first", inStack(7, 1)), pull(102, "14-sibling", inStack(7, 2))],
    expected: StackSelection.cases.StackedOn.make({ pullRequest: 102, headBranch: "14-sibling", stack: 7 }),
  },
  {
    name: "blockers in one stack stack on its top",
    openBlockers: Option.some(["#12", "#13"]),
    pullRequests: [
      pull(103, "13-second", inStack(7, 2)),
      pull(101, "12-first", inStack(7, 1)),
      pull(201, "20-other", inStack(9, 1)),
    ],
    expected: StackSelection.cases.StackedOn.make({ pullRequest: 103, headBranch: "13-second", stack: 7 }),
  },
  {
    name: "a draft counts",
    openBlockers: Option.some(["#12"]),
    pullRequests: [pull(101, "12-first", { draft: true })],
    expected: StackSelection.cases.StackedOn.make({ pullRequest: 101, headBranch: "12-first", stack: null }),
  },
  {
    name: "the closing reference wins over the branch slug",
    openBlockers: Option.some(["#12"]),
    pullRequests: [pull(101, "12-old"), pull(102, "rework", { closingIssueNumbers: [12] })],
    expected: StackSelection.cases.StackedOn.make({ pullRequest: 102, headBranch: "rework", stack: null }),
  },
  {
    name: "a blocker with no open pull request waits",
    openBlockers: Option.some(["#12", "#13"]),
    pullRequests: [pull(101, "12-first")],
    expected: StackSelection.cases.Wait.make({ reason: "No open pull request for these blockers: #13." }),
  },
  {
    name: "a pull request from a fork does not count",
    openBlockers: Option.some(["#12"]),
    pullRequests: [pull(101, "12-first", { sameRepository: false, closingIssueNumbers: [12] })],
    expected: StackSelection.cases.Wait.make({ reason: "No open pull request for these blockers: #12." }),
  },
  {
    name: "a pull request from an untrusted author does not count",
    openBlockers: Option.some(["#12"]),
    pullRequests: [pull(101, "12-first", { trustedAuthor: false, closingIssueNumbers: [12] })],
    expected: StackSelection.cases.Wait.make({ reason: "No open pull request for these blockers: #12." }),
  },
  {
    name: "a trusted pull request wins over an untrusted one listed before it",
    openBlockers: Option.some(["#12"]),
    pullRequests: [
      pull(102, "stale-experiment", { trustedAuthor: false, closingIssueNumbers: [12] }),
      pull(101, "12-first", { closingIssueNumbers: [12] }),
    ],
    expected: StackSelection.cases.StackedOn.make({ pullRequest: 101, headBranch: "12-first", stack: null }),
  },
  {
    name: "an untrusted pull request above the blocker in its stack is not the top",
    openBlockers: Option.some(["#12"]),
    pullRequests: [
      pull(101, "12-first", inStack(7, 1)),
      pull(102, "stale-experiment", { trustedAuthor: false, stack: { number: 7, position: 2 } }),
    ],
    expected: StackSelection.cases.StackedOn.make({ pullRequest: 101, headBranch: "12-first", stack: 7 }),
  },
  {
    name: "blockers in two stacks wait",
    openBlockers: Option.some(["#12", "#13"]),
    pullRequests: [pull(101, "12-first", inStack(7, 1)), pull(201, "13-other")],
    expected: StackSelection.cases.Wait.make({
      reason:
        "The pull requests of the blockers are in 2 stacks, with tops #101, #201. This item waits until one stack is left.",
    }),
  },
  {
    name: "a Workspace with linear history waits for each open blocker",
    openBlockers: Option.some(["#12"]),
    pullRequests: [pull(101, "12-first")],
    linearHistory: true,
    expected: StackSelection.cases.Wait.make({
      reason: "The Workspace requires linear history, so this item waits until each of its blockers closes.",
    }),
  },
  {
    name: "blockers that failed to read wait",
    openBlockers: Option.none(),
    pullRequests: [pull(101, "12-first")],
    expected: StackSelection.cases.Wait.make({ reason: "The blockers of this item could not be read." }),
  },
];

describe("selectStack", () => {
  it.each(cases)("$name", ({ openBlockers, pullRequests, linearHistory = false, expected }) => {
    assert.deepStrictEqual(
      selectStack({ openBlockers, pullRequests, baseBranch: "main", linearHistory }),
      expected,
    );
  });
});
