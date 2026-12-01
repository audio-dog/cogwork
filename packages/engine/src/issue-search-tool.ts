import { TrimmedNonEmptyString } from "@cogwork/contracts";
import { toolDefinition } from "@tanstack/ai";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import type { IssueTrackerService } from "./issue-tracker";
import type { RegisteredWorkspace } from "./projector";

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

export const makeIssueSearchTool = (
  tracker: IssueTrackerService,
  workspaces: ReadonlyArray<RegisteredWorkspace>,
) => {
  const search = Effect.fn("IssueSearchTool.search")(function* ({ query }: typeof IssueSearchInput.Type) {
    const terms = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
    const byWorkspace = yield* Effect.forEach(
      workspaces,
      (workspace) =>
        tracker.observe(workspace).pipe(
          Effect.map((items) =>
            items
              .filter(({ id, title }) => matchesQuery(terms, `${id}\n${title}`))
              .slice(0, maxIssueSearchResults),
          ),
          Effect.flatMap((items) =>
            Effect.forEach(
              items,
              (item) =>
                tracker.readProse(workspace, item.id).pipe(
                  Effect.map(({ body }) => ({
                    workspace: workspace.config.id,
                    id: item.id,
                    title: item.title,
                    url: item.url,
                    body: body.slice(0, maxIssueSearchBodyLength),
                  })),
                ),
              { concurrency: 1 },
            ),
          ),
        ),
      { concurrency: 1 },
    );
    return { matches: byWorkspace.flat().slice(0, maxIssueSearchResults) };
  });

  return toolDefinition({
    name: "issue-search",
    description: "Search issues in the Workflow's selected Workspaces. This tool is read-only.",
    inputSchema,
  }).server((input) => Effect.runPromise(search(input)));
};
