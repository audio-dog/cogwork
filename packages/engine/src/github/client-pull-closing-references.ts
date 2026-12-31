import * as Arr from "effect/Array";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";

import type { IssueTrackerError } from "../issue-tracker/issue-tracker";
import type { RequestCaller } from "../request-budget";
import type { GitHubRepoRef } from "./client";
import {
  closingReferencesCursor,
  closingReferencesFor,
  closingReferencesQuery,
  decodeClosingReferences,
  decodePullClosingReferences,
  pullAliasesPerQuery,
  pullClosingReferencesFor,
  pullClosingReferencesQuery,
  numberAliasesVariables,
} from "./client-graphql";
import type { PullSchema } from "./client-responses";
import { type GitHubTransport, toUnavailable, withPaginationDeadline } from "./client-transport";

type ClosingReferences = ReadonlyMap<number, ReadonlyArray<number>>;

interface KnownClosingReferences {
  readonly updatedAt: ReadonlyMap<number, string | null>;
  readonly references: ClosingReferences;
  readonly rollingCursor: string | null;
}

const repositoryKey = (repo: GitHubRepoRef) => `${repo.owner}/${repo.name}`.toLowerCase();

const withoutRepository = (key: string) => (known: ReadonlyMap<string, KnownClosingReferences>) =>
  new Map([...known].filter(([repository]) => repository !== key));

const updatedAtOf = (pull: typeof PullSchema.Type) => pull.updated_at ?? null;

export const make = ({ graphql }: GitHubTransport) => {
  const readClosingReferencePage = Effect.fn("github.readClosingReferencePage")(function* (
    repo: GitHubRepoRef,
    cursor: string | null,
  ) {
    const data = yield* graphql(repo, closingReferencesQuery, {
      owner: repo.owner,
      name: repo.name,
      cursor,
    });
    const payload = yield* Effect.mapError(decodeClosingReferences(data), toUnavailable);
    return { references: closingReferencesFor(repo, payload), nextCursor: closingReferencesCursor(payload) };
  });

  const collectClosingReferencePages: (
    repo: GitHubRepoRef,
    cursor?: string | null,
  ) => Effect.Effect<ClosingReferences, IssueTrackerError, RequestCaller> = Effect.fn(
    "github.collectClosingReferencePages",
  )(function* (repo: GitHubRepoRef, cursor: string | null = null) {
    const page = yield* readClosingReferencePage(repo, cursor);
    if (page.nextCursor === null) return page.references;
    const remaining = yield* collectClosingReferencePages(repo, page.nextCursor);
    return new Map([...page.references, ...remaining]);
  });

  const readClosingReferencesOf = Effect.fn("github.readClosingReferencesOf")(function* (
    repo: GitHubRepoRef,
    numbers: ReadonlyArray<number>,
  ) {
    const data = yield* graphql(
      repo,
      pullClosingReferencesQuery(numbers.length),
      numberAliasesVariables(repo, numbers),
    );
    const payload = yield* Effect.mapError(decodePullClosingReferences(data), toUnavailable);
    return pullClosingReferencesFor(repo, payload);
  });

  const knownClosingReferences = Ref.makeUnsafe<ReadonlyMap<string, KnownClosingReferences>>(new Map());

  const readClosingReferences = Effect.fn("github.readClosingReferences")(function* (
    repo: GitHubRepoRef,
    pulls: ReadonlyArray<typeof PullSchema.Type>,
  ) {
    const known = (yield* Ref.get(knownClosingReferences)).get(repositoryKey(repo));
    if (known === undefined) {
      const references = yield* withPaginationDeadline(collectClosingReferencePages(repo));
      return { references, rollingCursor: null };
    }
    const changed = pulls.filter((pull) => known.updatedAt.get(pull.number) !== updatedAtOf(pull));
    const byNumber = yield* Effect.forEach(
      Arr.chunksOf(
        changed.map(({ number }) => number),
        pullAliasesPerQuery,
      ),
      (numbers) => readClosingReferencesOf(repo, numbers),
      { concurrency: 1 },
    );
    const rolling = yield* readClosingReferencePage(repo, known.rollingCursor);
    return {
      references: new Map([
        ...known.references,
        ...rolling.references,
        ...byNumber.flatMap((read) => [...read]),
      ]),
      rollingCursor: rolling.nextCursor,
    };
  });

  const pullClosingReferences = Effect.fn("github.pullClosingReferences")(function* (
    repo: GitHubRepoRef,
    pulls: ReadonlyArray<typeof PullSchema.Type>,
  ) {
    const { references, rollingCursor } = yield* readClosingReferences(repo, pulls).pipe(
      Effect.tapError(() => Ref.update(knownClosingReferences, withoutRepository(repositoryKey(repo)))),
    );
    const open = new Set(pulls.map(({ number }) => number));
    const known: KnownClosingReferences = {
      updatedAt: new Map(pulls.map((pull) => [pull.number, updatedAtOf(pull)])),
      references: new Map([...references].filter(([number]) => open.has(number))),
      rollingCursor,
    };
    yield* Ref.update(knownClosingReferences, (current) => new Map(current).set(repositoryKey(repo), known));
    return known.references;
  });

  return { pullClosingReferences };
};
