import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Schema from "effect/Schema";

import { DecisionsError } from "./decisions-error.ts";
import type { PullRequest, Ticket } from "./report.ts";
import { type RunCommand, runCommandWith } from "./subprocess.ts";

export interface GitHubService {
  readonly tickets: Effect.Effect<ReadonlyArray<Ticket>, DecisionsError>;
  readonly pullRequest: (number: number) => Effect.Effect<PullRequest, DecisionsError>;
  readonly writeBody: (ticket: number, body: string) => Effect.Effect<void, DecisionsError>;
}

export class GitHub extends Context.Service<GitHub, GitHubService>()("@cogwork/decisions/github") {}

const linkLimit = 20;

const issueFields = `number state body closedByPullRequestsReferences(first: ${linkLimit}, includeClosedPrs: true) {
  totalCount nodes { number merged baseRefName mergeCommit { oid } }
}`;

const issuesQuery = `query($owner: String!, $name: String!, $endCursor: String) {
  repository(owner: $owner, name: $name) {
    issues(first: 100, after: $endCursor) { pageInfo { hasNextPage endCursor } nodes { ${issueFields} } }
  }
}`;

const closedByQuery = `query($owner: String!, $name: String!, $number: Int!) {
  repository(owner: $owner, name: $name) {
    pullRequest(number: $number) {
      body
      closingIssuesReferences(first: ${linkLimit}) { totalCount nodes { ${issueFields} } }
    }
  }
}`;

const links = <Node extends Schema.Constraint>(node: Node) =>
  Schema.Struct({ totalCount: Schema.Int, nodes: Schema.Array(node) });

const Issue = Schema.Struct({
  number: Schema.Int,
  state: Schema.Literals(["OPEN", "CLOSED"]),
  body: Schema.String,
  closedByPullRequestsReferences: links(
    Schema.Struct({
      number: Schema.Int,
      merged: Schema.Boolean,
      baseRefName: Schema.String,
      mergeCommit: Schema.NullOr(Schema.Struct({ oid: Schema.String })),
    }),
  ),
});

const IssuePages = Schema.fromJsonString(
  Schema.Array(
    Schema.Struct({
      data: Schema.Struct({
        repository: Schema.Struct({ issues: Schema.Struct({ nodes: Schema.Array(Issue) }) }),
      }),
    }),
  ),
);

const ClosedIssues = Schema.fromJsonString(
  Schema.Struct({
    data: Schema.Struct({
      repository: Schema.Struct({
        pullRequest: Schema.Struct({ body: Schema.String, closingIssuesReferences: links(Issue) }),
      }),
    }),
  }),
);

const decodeIssuePages = Schema.decodeUnknownEffect(IssuePages);
const decodeClosedIssues = Schema.decodeUnknownEffect(ClosedIssues);

const cannotReadAnswer = (cause: { readonly message: string }) =>
  new DecisionsError({ message: `GitHub gave an answer that the script cannot read: ${cause.message}` });

const hasEachLink = ({ totalCount, nodes }: { totalCount: number; nodes: ReadonlyArray<unknown> }) =>
  totalCount === nodes.length;

type PullRequestLink = (typeof Issue.Type)["closedByPullRequestsReferences"]["nodes"][number];

const mergedIntoMain = ({ number, merged, baseRefName, mergeCommit }: PullRequestLink) => {
  const isMergedIntoMain = merged && baseRefName === "main" && mergeCommit !== null;
  return isMergedIntoMain ? [{ number, mergeCommit: mergeCommit.oid }] : [];
};

const ticketOf = ({ number, state, body, closedByPullRequestsReferences }: typeof Issue.Type): Ticket => ({
  number,
  open: state === "OPEN",
  // An issue that a person edits on the web site has the line ends of Windows.
  body: body.replaceAll("\r\n", "\n"),
  mergedPullRequests: closedByPullRequestsReferences.nodes.flatMap(mergedIntoMain),
});

const ticketsOf = Effect.fn("GitHub.ticketsOf")(function* (issues: ReadonlyArray<typeof Issue.Type>) {
  const hasEachPullRequest = issues.every((issue) => hasEachLink(issue.closedByPullRequestsReferences));
  if (hasEachPullRequest) return issues.map(ticketOf);
  return yield* new DecisionsError({
    message: `An issue has more than ${linkLimit} pull requests that close it.`,
  });
});

export const ticketsOfIssuePages = (answer: string) =>
  decodeIssuePages(answer).pipe(
    Effect.mapError(cannotReadAnswer),
    Effect.flatMap((pages) => ticketsOf(pages.flatMap(({ data }) => data.repository.issues.nodes))),
  );

const pullRequestOf = (number: number) => (answer: string) =>
  decodeClosedIssues(answer).pipe(
    Effect.mapError(cannotReadAnswer),
    Effect.map(({ data }) => data.repository.pullRequest),
    Effect.filterOrFail(
      ({ closingIssuesReferences }) => hasEachLink(closingIssuesReferences),
      () => new DecisionsError({ message: `The pull request closes more than ${linkLimit} issues.` }),
    ),
    Effect.flatMap(({ body, closingIssuesReferences }) =>
      Effect.map(ticketsOf(closingIssuesReferences.nodes), (closes) => ({ number, body, closes })),
    ),
  );

// `gh` replaces `{owner}` and `{repo}` with the repository of the checkout, or of `GH_REPO`.
const repositoryFields = ["-F", "owner={owner}", "-F", "name={repo}"];

export const make = (run: RunCommand): GitHubService => {
  const gh = (label: string, args: ReadonlyArray<string>) => run(label, "gh", args, import.meta.dirname);
  return {
    tickets: gh("gh api graphql (the issues)", [
      "api",
      "graphql",
      "--paginate",
      "--slurp",
      ...repositoryFields,
      "-f",
      `query=${issuesQuery}`,
    ]).pipe(Effect.flatMap(ticketsOfIssuePages)),
    pullRequest: (number) =>
      gh(`gh api graphql (pull request ${number})`, [
        "api",
        "graphql",
        ...repositoryFields,
        "-F",
        `number=${number}`,
        "-f",
        `query=${closedByQuery}`,
      ]).pipe(Effect.flatMap(pullRequestOf(number))),
    writeBody: (ticket, body) =>
      gh(`gh api (the body of #${ticket})`, [
        "api",
        "--method",
        "PATCH",
        `repos/{owner}/{repo}/issues/${ticket}`,
        "-f",
        `body=${body}`,
        "--silent",
      ]).pipe(Effect.asVoid),
  };
};

export const layer = Layer.effect(
  GitHub,
  Effect.map(ChildProcessSpawner.ChildProcessSpawner, (spawner) => make(runCommandWith(spawner))),
);
