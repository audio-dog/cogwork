import type { BranchName } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import { type CheckRun, isFailing } from "../ci";
import { providerWorkContext } from "../issue-tracker";
import type { PullRequestState } from "../source-control";
import {
  type AuthorTrust,
  type GitHubClientService,
  type RawIssueComment,
  type RawPull,
  type RawPullDetail,
  type RawPullFile,
  type RawReview,
  type RawReviewComment,
  type ReviewDecision,
  writeAccessReviewDecision,
} from "./client";
import { baseDivergenceOf, type GitHubTargetConfig } from "./source-control-target";

interface Feedback {
  readonly id: string;
  readonly authorLogin: string;
  readonly authorAssociation: string;
  readonly authorType?: string;
  readonly body: string;
  readonly atMillis: number;
  readonly inReplyToId?: number | null;
  readonly subjectType?: "line" | "file";
}

export const feedbackOf = (
  comments: ReadonlyArray<RawIssueComment>,
  reviewComments: ReadonlyArray<RawReviewComment>,
  reviews: ReadonlyArray<RawReview>,
): ReadonlyArray<Feedback> => [
  ...comments.flatMap((comment) =>
    comment.authorLogin === null
      ? []
      : [
          {
            id: `issue-${comment.id}`,
            authorLogin: comment.authorLogin,
            authorAssociation: comment.authorAssociation,
            authorType: comment.authorType,
            body: comment.body,
            atMillis: comment.createdAtMillis,
          },
        ],
  ),
  ...reviewComments.map((comment) => ({
    id: `review-comment-${comment.id}`,
    authorLogin: comment.authorLogin,
    authorAssociation: comment.authorAssociation,
    authorType: comment.authorType,
    body: comment.body,
    atMillis: comment.createdAtMillis,
    inReplyToId: comment.inReplyToId,
    subjectType: comment.subjectType,
  })),
  ...reviews.flatMap((review) =>
    review.body.length === 0
      ? []
      : [
          {
            id: `review-${review.id}`,
            authorLogin: review.authorLogin,
            authorAssociation: review.authorAssociation,
            authorType: review.authorType,
            body: review.body,
            atMillis: review.submittedAtMillis,
          },
        ],
  ),
];

const indented = (text: string) =>
  text
    .split("\n")
    .map((line) => `    ${line}`)
    .join("\n");

const singleLine = (text: string) => text.replaceAll(/\s*[\r\n]+\s*/g, " ");

type JobLogExcerpts = ReadonlyMap<number, string | null>;

const jobLogLines = (check: CheckRun, logs: JobLogExcerpts) =>
  check.actionsJobId == null
    ? []
    : ["  - Log excerpt:", indented(logs.get(check.actionsJobId) ?? "unavailable")];

const checkLines = (check: CheckRun, logs: JobLogExcerpts) => [
  `- ${singleLine(check.name)}: ${check.status}, ${check.conclusion ?? "no conclusion"}, ${singleLine(check.detailsUrl ?? "no details URL")}`,
  ...(isFailing(check)
    ? [
        `  - Title: ${singleLine(check.outputTitle ?? "none")}`,
        "  - Summary:",
        indented(check.outputSummary ?? "none"),
        ...jobLogLines(check, logs),
      ]
    : []),
];

const fileLine = (file: RawPullFile) =>
  `- ${singleLine(file.path)} (${file.status}, +${file.additions} -${file.deletions})`;

const listOrNone = (lines: ReadonlyArray<string>) => (lines.length === 0 ? "none" : lines.join("\n"));

const mergeabilityOf = (mergeableState: string | null) =>
  baseDivergenceOf(mergeableState) === "conflict"
    ? `${mergeableState}, conflicts with base`
    : (mergeableState ?? "unknown");

const changedFilesSection = (files: ReadonlyArray<RawPullFile> | null) =>
  files === null ? "unavailable" : listOrNone(files.map(fileLine));

export interface StackedOnPull {
  readonly pullRequest: number;
  readonly headBranch: BranchName;
  readonly below: PullRequestState;
}

const stateOf = (below: PullRequestState) =>
  below.state === "merged" ? `merged, merge commit ${below.mergeCommit}` : below.state;

const stackedOnSection = Option.match({
  onNone: () => [],
  onSome: ({ pullRequest, headBranch, below }: StackedOnPull) => [
    "## Stacked on",
    `- Pull request #${pullRequest}, head branch ${headBranch}: ${stateOf(below)}`,
    "",
  ],
});

interface PullRequestFacts {
  readonly detail: RawPullDetail;
  readonly stackedOn: Option.Option<StackedOnPull>;
  readonly checks: ReadonlyArray<CheckRun>;
  readonly logs: JobLogExcerpts;
  readonly reviewDecision: ReviewDecision;
  readonly files: ReadonlyArray<RawPullFile> | null;
}

const pullRequestBody = ({ detail, stackedOn, checks, logs, reviewDecision, files }: PullRequestFacts) =>
  [
    `# ${singleLine(detail.title)}`,
    "",
    detail.url,
    "",
    "## Description",
    detail.body ? indented(detail.body) : "none",
    "",
    "## Head and base",
    `- Head: ${detail.headRef}@${detail.headSha}`,
    `- Base: ${detail.baseRef ?? "unknown"}@${detail.baseSha ?? "unknown"}`,
    "",
    ...stackedOnSection(stackedOn),
    "## Mergeability",
    mergeabilityOf(detail.mergeableState),
    "",
    "## Review state",
    reviewDecision,
    "",
    "## Checks",
    listOrNone(checks.flatMap((check) => checkLines(check, logs))),
    "",
    "## Changed files",
    changedFilesSection(files),
  ].join("\n");

const proseOf = (facts: PullRequestFacts, feedback: ReadonlyArray<Feedback>) =>
  providerWorkContext(
    pullRequestBody(facts),
    feedback.map((comment) => ({
      ...comment,
      author: comment.authorLogin,
      createdAtMillis: comment.atMillis,
    })),
  );

const changedFilesOf = (client: GitHubClientService, target: GitHubTargetConfig, pull: RawPull) =>
  pull.baseSha === undefined
    ? Effect.succeed(null)
    : client.listPullFiles(target, pull.baseSha, pull.headSha).pipe(Effect.orElseSucceed(() => null));

const failedJobLogsOf = (
  client: GitHubClientService,
  target: GitHubTargetConfig,
  checks: ReadonlyArray<CheckRun>,
) =>
  Effect.forEach(
    checks.filter(isFailing).flatMap(({ actionsJobId }) => (actionsJobId == null ? [] : [actionsJobId])),
    (jobId) =>
      client.getActionsJobLogExcerpt(target, jobId).pipe(
        Effect.orElseSucceed(() => null),
        Effect.map((excerpt) => [jobId, excerpt] as const),
      ),
    { concurrency: 1 },
  ).pipe(Effect.map((entries): JobLogExcerpts => new Map(entries)));

export const readPullRequestProse = Effect.fn("GitHubPullRequestProse.read")(function* (
  client: GitHubClientService,
  target: GitHubTargetConfig,
  detail: RawPullDetail,
  stackedOn: Option.Option<StackedOnPull>,
  trust: AuthorTrust,
) {
  const [checks, issueComments, reviewComments, reviews] = yield* Effect.all(
    [
      client.listCheckRuns(target, detail.headSha),
      client.listTriggerComments(target, detail.number),
      client.listReviewComments(target, detail.number),
      client.listReviews(target, detail.number),
    ],
    { concurrency: 1 },
  );
  const [files, logs, reviewDecision] = yield* Effect.all(
    [
      changedFilesOf(client, target, detail),
      failedJobLogsOf(client, target, checks),
      writeAccessReviewDecision(trust, reviews),
    ],
    { concurrency: 1 },
  );
  return proseOf(
    { detail, stackedOn, checks, logs, reviewDecision, files },
    feedbackOf(issueComments, reviewComments, reviews),
  );
});
