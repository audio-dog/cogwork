import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Schema from "effect/Schema";

import { DecisionsError } from "./decisions-error.ts";
import type { Ticket } from "./report.ts";
import { runCommand } from "./subprocess.ts";

export interface GitHubService {
  /** Each issue, open and closed. A build ticket is an issue with a `Serves:` line. */
  readonly tickets: Effect.Effect<ReadonlyArray<Ticket>, DecisionsError>;
  readonly ticketsClosedBy: (pullRequest: number) => Effect.Effect<ReadonlyArray<Ticket>, DecisionsError>;
  readonly writeBody: (ticket: number, body: string) => Effect.Effect<void, DecisionsError>;
}

export class GitHub extends Context.Service<GitHub, GitHubService>()("@cogwork/decisions/github") {}

const issueFields = `number state body closedByPullRequestsReferences(first: 20, includeClosedPrs: true) { nodes { number merged } }`;

const issuesQuery = `query($owner: String!, $name: String!, $endCursor: String) {
  repository(owner: $owner, name: $name) {
    issues(first: 100, after: $endCursor) { pageInfo { hasNextPage endCursor } nodes { ${issueFields} } }
  }
}`;

const closedByQuery = `query($owner: String!, $name: String!, $number: Int!) {
  repository(owner: $owner, name: $name) {
    pullRequest(number: $number) { closingIssuesReferences(first: 20) { nodes { ${issueFields} } } }
  }
}`;

const Issue = Schema.Struct({
  number: Schema.Int,
  state: Schema.Literals(["OPEN", "CLOSED"]),
  body: Schema.String,
  closedByPullRequestsReferences: Schema.Struct({
    nodes: Schema.Array(Schema.Struct({ number: Schema.Int, merged: Schema.Boolean })),
  }),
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
        pullRequest: Schema.Struct({
          closingIssuesReferences: Schema.Struct({ nodes: Schema.Array(Issue) }),
        }),
      }),
    }),
  }),
);

const decodeIssuePages = Schema.decodeUnknownEffect(IssuePages);
const decodeClosedIssues = Schema.decodeUnknownEffect(ClosedIssues);

const ticketOf = ({ number, state, body, closedByPullRequestsReferences }: typeof Issue.Type): Ticket => ({
  number,
  open: state === "OPEN",
  // An issue that a person edits on the web site has the line ends of Windows.
  body: body.replaceAll("\r\n", "\n"),
  mergedPullRequests: closedByPullRequestsReferences.nodes
    .filter(({ merged }) => merged)
    .map((pullRequest) => pullRequest.number),
});

const unexpectedAnswer = (cause: { readonly message: string }) =>
  new DecisionsError({ message: `GitHub gave an answer that the script cannot read: ${cause.message}` });

// `gh` replaces `{owner}` and `{repo}` with the repository of the checkout, or of `GH_REPO`.
const repositoryFields = ["-F", "owner={owner}", "-F", "name={repo}"];

export const make = (spawner: ChildProcessSpawner.ChildProcessSpawner["Service"]): GitHubService => {
  const gh = (label: string, args: ReadonlyArray<string>) =>
    runCommand(label, "gh", args, import.meta.dirname).pipe(
      Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, spawner),
    );
  return {
    tickets: gh("gh api graphql (the issues)", [
      "api",
      "graphql",
      "--paginate",
      "--slurp",
      ...repositoryFields,
      "-f",
      `query=${issuesQuery}`,
    ]).pipe(
      Effect.flatMap((pages) => Effect.mapError(decodeIssuePages(pages), unexpectedAnswer)),
      Effect.map((pages) => pages.flatMap(({ data }) => data.repository.issues.nodes.map(ticketOf))),
    ),
    ticketsClosedBy: (pullRequest) =>
      gh(`gh api graphql (pull request ${pullRequest})`, [
        "api",
        "graphql",
        ...repositoryFields,
        "-F",
        `number=${pullRequest}`,
        "-f",
        `query=${closedByQuery}`,
      ]).pipe(
        Effect.flatMap((answer) => Effect.mapError(decodeClosedIssues(answer), unexpectedAnswer)),
        Effect.map(({ data }) => data.repository.pullRequest.closingIssuesReferences.nodes.map(ticketOf)),
      ),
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

export const layer = Layer.effect(GitHub, Effect.map(ChildProcessSpawner.ChildProcessSpawner, make));
