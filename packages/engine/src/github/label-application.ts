import * as Effect from "effect/Effect";

import { type GitHubClientService, type GitHubRepoRef, trustedAuthor } from "./client";

interface LabeledEvent {
  readonly actorLogin: string | null;
  readonly createdAtMillis: number;
}

export const labelApplicationOf = Effect.fn("github.labelApplicationOf")(function* (
  client: Pick<GitHubClientService, "authenticatedLogin" | "collaboratorPermission">,
  repo: GitHubRepoRef,
  { actorLogin, createdAtMillis }: LabeledEvent,
) {
  if (actorLogin === null) return "not-permitted" as const;
  const canStartRuns = trustedAuthor(client, repo, yield* client.authenticatedLogin(repo));
  return (yield* canStartRuns({ authorLogin: actorLogin })) ? createdAtMillis : ("not-permitted" as const);
});
