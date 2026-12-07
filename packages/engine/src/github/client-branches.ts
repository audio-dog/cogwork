import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import type { GitHubRepoRef } from "./client";
import { type GitHubTransport, repoPath, toUnavailable } from "./client-transport";

export const branchRefPath = (branch: string) =>
  `heads/${branch.split("/").map(encodeURIComponent).join("/")}`;

const decodeBranchRef = Schema.decodeUnknownEffect(
  Schema.Struct({ object: Schema.Struct({ sha: Schema.String }) }),
);

export const make = ({ fetchJson }: GitHubTransport) => ({
  branchTip: Effect.fn("github.branchTip")(function* (repo: GitHubRepoRef, branch: string) {
    const json = yield* fetchJson(repo, repoPath(repo, `/git/ref/${branchRefPath(branch)}`));
    const ref = yield* Effect.mapError(decodeBranchRef(json), toUnavailable);
    return ref.object.sha;
  }),
});
