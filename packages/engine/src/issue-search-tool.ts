import { TrimmedNonEmptyString } from "@cogwork/contracts";
import { toolDefinition } from "@tanstack/ai";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import type { IssueTrackerService, TrackerItem } from "./issue-tracker/issue-tracker";
import type { RegisteredWorkspace } from "./projector";
import { RequestCaller } from "./request-budget";

export const IssueSearchInput = Schema.Struct({
  query: TrimmedNonEmptyString.check(Schema.isMaxLength(200)),
});
const inputSchema = Schema.toStandardJSONSchemaV1(Schema.toStandardSchemaV1(IssueSearchInput));

const matchesQuery = (query: ReadonlyArray<string>, text: string) => {
  const candidate = text.toLocaleLowerCase();
  return query.every((term) => candidate.includes(term));
};

const maxIssueSearchResults = 20;
const maxIssueSearchBodyLength = 4_000;

export const make = (tracker: IssueTrackerService, workspaces: ReadonlyArray<RegisteredWorkspace>) => {
  const issueMatch = (workspace: RegisteredWorkspace, item: TrackerItem) =>
    tracker.readProse(workspace, item.id).pipe(
      Effect.map(({ body }) => ({
        workspace: workspace.config.id,
        id: item.id,
        title: item.title,
        url: item.url,
        body: body.slice(0, maxIssueSearchBodyLength),
      })),
    );

  const workspaceMatches = (workspace: RegisteredWorkspace, terms: ReadonlyArray<string>) =>
    tracker.observe(workspace).pipe(
      Effect.map((items) =>
        items
          .filter(({ id, title }) => matchesQuery(terms, `${id}\n${title}`))
          .slice(0, maxIssueSearchResults),
      ),
      Effect.flatMap((items) =>
        Effect.forEach(items, (item) => issueMatch(workspace, item), { concurrency: 1 }),
      ),
    );

  const search = Effect.fn("IssueSearchTool.search")(function* ({ query }: typeof IssueSearchInput.Type) {
    const terms = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
    const byWorkspace = yield* Effect.forEach(workspaces, (workspace) => workspaceMatches(workspace, terms), {
      concurrency: 1,
    });
    return { matches: byWorkspace.flat().slice(0, maxIssueSearchResults) };
  });

  return toolDefinition({
    name: "issue-search",
    description: "Search issues in the Workflow's selected Workspaces. This tool is read-only.",
    inputSchema,
  }).server((input) =>
    Effect.runPromise(search(input).pipe(Effect.provideService(RequestCaller, "run-critical"))),
  );
};
