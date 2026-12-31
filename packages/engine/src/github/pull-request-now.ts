import * as Effect from "effect/Effect";

import { type GitHubClientService, type RawPullDetail, trustedAuthor } from "./client";
import type { GitHubTargetConfig } from "./source-control-target";

const pullEndRules: ReadonlyArray<{
  readonly holds: (detail: RawPullDetail, trusted: boolean) => boolean;
  readonly reason: (detail: RawPullDetail) => string;
}> = [
  { holds: ({ merged }) => merged, reason: ({ number }) => `#${number} is merged` },
  { holds: ({ state }) => state === "closed", reason: ({ number }) => `#${number} is closed` },
  {
    holds: (_detail, trusted) => !trusted,
    reason: ({ number }) => `#${number} is not from a trusted author`,
  },
];

export const readPullNow = Effect.fn("GitHubPullRequestTriggerSource.readPullNow")(function* (
  client: GitHubClientService,
  target: GitHubTargetConfig,
  number: number,
) {
  const [pull, actorLogin] = yield* Effect.all(
    [client.getPull(target, number), client.authenticatedLogin(target)],
    { concurrency: 1 },
  );
  const trust = trustedAuthor(client, target, actorLogin);
  const trusted = yield* trust(pull);
  return { pull, actorLogin, trust, ended: pullEndRules.find(({ holds }) => holds(pull, trusted)) };
});
