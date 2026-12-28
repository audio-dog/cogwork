import * as Arr from "effect/Array";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import { pullClosesWorkItem, pullMatchesLinkKey } from "./git/worktree-link-key";

const PositiveInt = Schema.Int.check(Schema.isGreaterThan(0));

export const StackSelection = Schema.TaggedUnion({
  BaseBranch: { branch: Schema.String },
  StackedOn: {
    pullRequest: PositiveInt,
    headBranch: Schema.String,
    stack: Schema.NullOr(PositiveInt),
  },
  Wait: { reason: Schema.String },
});
export type StackSelection = typeof StackSelection.Type;

export interface StackPullRequest {
  readonly number: number;
  readonly headRef: string;
  readonly closingIssueNumbers: ReadonlyArray<number>;
  readonly sameRepository: boolean;
  readonly trustedAuthor: boolean;
  readonly stack: { readonly number: number; readonly position: number } | null;
}

interface StackSelectionInput {
  readonly openBlockers: Option.Option<ReadonlyArray<string>>;
  readonly pullRequests: ReadonlyArray<StackPullRequest>;
  readonly baseBranch: string;
  readonly linearHistory: boolean;
}

interface StackFacts {
  readonly blockers: ReadonlyArray<string>;
  readonly unmatched: ReadonlyArray<string>;
  readonly tops: ReadonlyArray<StackPullRequest>;
  readonly baseBranch: string;
  readonly linearHistory: boolean;
}

interface StackRule {
  readonly applies: (facts: StackFacts) => boolean;
  readonly select: (facts: StackFacts) => StackSelection;
}

const wait = (reason: string) => StackSelection.cases.Wait.make({ reason });

const pullRequestOf = (blocker: string, pullRequests: ReadonlyArray<StackPullRequest>) =>
  pullRequests.find((pull) => pullClosesWorkItem(blocker, pull)) ??
  pullRequests.find((pull) => pullMatchesLinkKey(blocker, pull));

const aboveInSameStack = (top: StackPullRequest, pull: StackPullRequest) =>
  pull.stack !== null &&
  top.stack !== null &&
  pull.stack.number === top.stack.number &&
  pull.stack.position > top.stack.position;

const higherInStack = (top: StackPullRequest, pull: StackPullRequest) =>
  aboveInSameStack(top, pull) ? pull : top;

const topOf = (pull: StackPullRequest, pullRequests: ReadonlyArray<StackPullRequest>) =>
  pullRequests.reduce(higherInStack, pull);

export const blockerPullRequests = (
  blockers: ReadonlyArray<string>,
  openPullRequests: ReadonlyArray<StackPullRequest>,
) => {
  const pullRequests = openPullRequests.filter((pull) => pull.sameRepository && pull.trustedAuthor);
  const matched = blockers.map((blocker) => ({ blocker, pull: pullRequestOf(blocker, pullRequests) }));
  const tops = matched.flatMap(({ pull }) => (pull ? [topOf(pull, pullRequests)] : []));
  return { matched, tops: [...new Map(tops.map((top) => [top.number, top])).values()] };
};

const factsOf = (blockers: ReadonlyArray<string>, input: StackSelectionInput) => {
  const { matched, tops } = blockerPullRequests(blockers, input.pullRequests);
  return {
    blockers,
    unmatched: matched.flatMap(({ blocker, pull }) => (pull === undefined ? [blocker] : [])),
    tops,
    baseBranch: input.baseBranch,
    linearHistory: input.linearHistory,
  };
};

const rules: ReadonlyArray<StackRule> = [
  {
    applies: ({ blockers }) => blockers.length === 0,
    select: ({ baseBranch }) => StackSelection.cases.BaseBranch.make({ branch: baseBranch }),
  },
  {
    applies: ({ linearHistory }) => linearHistory,
    select: () =>
      wait("The Workspace requires linear history, so this item waits until each of its blockers closes."),
  },
  {
    applies: ({ unmatched }) => unmatched.length > 0,
    select: ({ unmatched }) => wait(`No open pull request for these blockers: ${unmatched.join(", ")}.`),
  },
  {
    applies: ({ tops }) => tops.length > 1,
    select: ({ tops }) =>
      wait(
        `The pull requests of the blockers are in ${tops.length} stacks, with tops ${tops.map(({ number }) => `#${number}`).join(", ")}. This item waits until one stack is left.`,
      ),
  },
];

const stackedOnTop = ({ blockers, tops }: StackFacts) =>
  Option.match(Arr.head(tops), {
    onNone: () => wait(`No open pull request for these blockers: ${blockers.join(", ")}.`),
    onSome: (top) =>
      StackSelection.cases.StackedOn.make({
        pullRequest: top.number,
        headBranch: top.headRef,
        stack: top.stack?.number ?? null,
      }),
  });

export const selectStack = (input: StackSelectionInput) =>
  Option.match(input.openBlockers, {
    onNone: () => wait("The blockers of this item could not be read."),
    onSome: (blockers) => {
      const facts = factsOf(blockers, input);
      return rules.find((rule) => rule.applies(facts))?.select(facts) ?? stackedOnTop(facts);
    },
  });
