import { toolDefinition } from "@tanstack/ai";
import type * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { PublicationInput, type PublicationResult } from "./pull-request-publication";
import type { RunPromise } from "./worktree-setup-tool";

const inputSchema = Schema.toStandardJSONSchemaV1(Schema.toStandardSchemaV1(PublicationInput));

export const make = (
  publish: (input: typeof PublicationInput.Encoded) => Effect.Effect<PublicationResult>,
  runPromise: RunPromise,
) =>
  toolDefinition({
    name: "publish-pull-request",
    description:
      "Push this Run's branch, then publish its pull request on a base and place it in that base's stack. `base` is optional: the Workspace base branch or the head branch of an open pull request. When you do not name one, the tool takes the current top of the stack of the Work item's blockers, which `stack-state` also gives, or keeps the base of a pull request that is already in that stack, or else the Workspace base branch. When the blockers' pull requests are in more than one stack, name the base. The tool adds the pull request on the top of the stack of the pull request below, or creates a stack of the two when that pull request is in no stack. When the branch has no open pull request, the tool opens one with your title and body, which are then required. When one is open, it pushes, changes its base when you name a different one, and opens nothing. When the Work item is a pull request, the tool pushes only when the branch is ahead, and it never changes the title or body. `force: true` pushes with a lease: it refuses when the remote branch has a commit that this branch never held or that the last fetch did not see, and it never force pushes the Workspace base branch. The tool refuses a pull request that another person opened, and a pull request that is already in a different stack, and changes nothing. It returns the pull request number, URL, base, stack, and whether it was created, or the step that failed, the reason, and the steps that it completed. A rate limit returns `rate-limited` and the time to retry.",
    inputSchema,
  }).server((input, context) => runPromise(publish(input), { signal: context?.abortSignal }));
