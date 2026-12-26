import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Schema from "effect/Schema";

import { DecisionsError } from "./decisions-error.ts";
import type { MapTicket } from "./map.ts";
import type { PullRequest, Ticket } from "./report.ts";
import { type RunCommand, runCommandWith } from "./subprocess.ts";

export interface GitHubService {
  readonly tickets: Effect.Effect<ReadonlyArray<Ticket>, DecisionsError>;
  readonly pullRequest: (number: number) => Effect.Effect<PullRequest, DecisionsError>;
  readonly mapTickets: (map: number) => Effect.Effect<ReadonlyArray<MapTicket>, DecisionsError>;
  readonly writeBody: (ticket: number, body: string) => Effect.Effect<void, DecisionsError>;
}

export class GitHub extends Context.Service<GitHub, GitHubService>()("@cogwork/decisions/github") {}

const linkLimit = 20;

const issueFields = `number state body closedByPullRequestsReferences(first: ${linkLimit}, includeClosedPrs: true) {
  totalCount nodes { number merged baseRefName mergeCommit { oid } }
}`;

const issuePageSize = 100;

// One serial read of each issue body does not end in the time limit of a `gh` call.
const issuePagesAtOnce = 8;

const issueCursorsQuery = `query($owner: String!, $name: String!, $endCursor: String) {
  repository(owner: $owner, name: $name) {
    issues(first: ${issuePageSize}, after: $endCursor) { pageInfo { hasNextPage endCursor } nodes { number } }
  }
}`;

const issuePageQuery = `query($owner: String!, $name: String!, $after: String) {
  repository(owner: $owner, name: $name) {
    issues(first: ${issuePageSize}, after: $after) { nodes { ${issueFields} } }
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

const commentLimit = 100;

const mapQuery = `query($owner: String!, $name: String!, $number: Int!, $endCursor: String) {
  repository(owner: $owner, name: $name) {
    issue(number: $number) {
      subIssues(first: 50, after: $endCursor) {
        pageInfo { hasNextPage endCursor }
        nodes { number state body comments(first: ${commentLimit}) { totalCount nodes { body } } }
      }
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

const IssueCursors = Schema.fromJsonString(
  Schema.Array(
    Schema.Struct({
      data: Schema.Struct({
        repository: Schema.Struct({
          issues: Schema.Struct({
            pageInfo: Schema.Struct({ endCursor: Schema.NullOr(Schema.String) }),
            nodes: Schema.Array(Schema.Struct({ number: Schema.Int })),
          }),
        }),
      }),
    }),
  ),
);

const IssuePage = Schema.fromJsonString(
  Schema.Struct({
    data: Schema.Struct({
      repository: Schema.Struct({ issues: Schema.Struct({ nodes: Schema.Array(Issue) }) }),
    }),
  }),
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

const MapIssue = Schema.Struct({
  number: Schema.Int,
  state: Schema.Literals(["OPEN", "CLOSED"]),
  body: Schema.String,
  comments: links(Schema.Struct({ body: Schema.String })),
});

const MapPages = Schema.fromJsonString(
  Schema.Array(
    Schema.Struct({
      data: Schema.Struct({
        repository: Schema.Struct({
          issue: Schema.Struct({ subIssues: Schema.Struct({ nodes: Schema.Array(MapIssue) }) }),
        }),
      }),
    }),
  ),
);

const decodeMapPages = Schema.decodeUnknownEffect(MapPages);
const decodeIssueCursors = Schema.decodeUnknownEffect(IssueCursors);
const decodeIssuePage = Schema.decodeUnknownEffect(IssuePage);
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

const issuePagesOf = (answer: string) =>
  decodeIssueCursors(answer).pipe(
    Effect.mapError(cannotReadAnswer),
    Effect.map((pages) => pages.map(({ data }) => data.repository.issues)),
    Effect.map((pages) => ({
      starts: [undefined, ...pages.flatMap(({ pageInfo }) => pageInfo.endCursor ?? [])],
      numbers: pages.flatMap(({ nodes }) => nodes.map(({ number }) => number)),
    })),
  );

const hasEachIssue = (numbers: ReadonlyArray<number>) => (tickets: ReadonlyArray<Ticket>) => {
  const read = new Set(tickets.map(({ number }) => number));
  return numbers.every((number) => read.has(number));
};

export const ticketsOfIssuePages = (answers: ReadonlyArray<string>) =>
  Effect.forEach(answers, (answer) => decodeIssuePage(answer), { concurrency: "unbounded" }).pipe(
    Effect.mapError(cannotReadAnswer),
    Effect.flatMap((pages) => ticketsOf(pages.flatMap(({ data }) => data.repository.issues.nodes))),
  );

const mapTicketOf = ({ number, state, body, comments }: typeof MapIssue.Type) => ({
  number,
  open: state === "OPEN",
  text: [body, ...comments.nodes.map((comment) => comment.body)].join("\n\n").replaceAll("\r\n", "\n"),
});

export const mapTicketsOfPages = (answer: string) =>
  decodeMapPages(answer).pipe(
    Effect.mapError(cannotReadAnswer),
    Effect.map((pages) => pages.flatMap(({ data }) => data.repository.issue.subIssues.nodes)),
    Effect.filterOrFail(
      (issues) => issues.every(({ comments }) => hasEachLink(comments)),
      (issues) =>
        new DecisionsError({
          message: `A ticket of the map has more than ${commentLimit} comments: ${issues
            .flatMap(({ number, comments }) => (hasEachLink(comments) ? [] : [`#${number}`]))
            .join(", ")}.`,
        }),
    ),
    Effect.map((issues) => issues.map(mapTicketOf)),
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
  const issuePage = (after: string | undefined) =>
    gh("gh api graphql (a page of the issues)", [
      "api",
      "graphql",
      ...repositoryFields,
      ...(after === undefined ? [] : ["-f", `after=${after}`]),
      "-f",
      `query=${issuePageQuery}`,
    ]);
  const readIssuePages = ({ starts, numbers }: Effect.Success<ReturnType<typeof issuePagesOf>>) =>
    Effect.forEach(starts, issuePage, { concurrency: issuePagesAtOnce }).pipe(
      Effect.flatMap(ticketsOfIssuePages),
      Effect.filterOrFail(
        hasEachIssue(numbers),
        () => new DecisionsError({ message: "The issues changed during the read. Run the command again." }),
      ),
    );
  return {
    tickets: gh("gh api graphql (the pages of the issues)", [
      "api",
      "graphql",
      "--paginate",
      "--slurp",
      ...repositoryFields,
      "-f",
      `query=${issueCursorsQuery}`,
    ]).pipe(Effect.flatMap(issuePagesOf), Effect.flatMap(readIssuePages)),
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
    mapTickets: (map) =>
      gh(`gh api graphql (the tickets of the map ${map})`, [
        "api",
        "graphql",
        "--paginate",
        "--slurp",
        ...repositoryFields,
        "-F",
        `number=${map}`,
        "-f",
        `query=${mapQuery}`,
      ]).pipe(Effect.flatMap(mapTicketsOfPages)),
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
