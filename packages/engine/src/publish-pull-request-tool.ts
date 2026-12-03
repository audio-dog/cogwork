import { toolDefinition } from "@tanstack/ai";
import type * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { PublicationInput, type PublicationResult } from "./pull-request-publication";

const inputSchema = Schema.toStandardJSONSchemaV1(Schema.toStandardSchemaV1(PublicationInput));

type RunPromise = <A>(effect: Effect.Effect<A>, options?: Effect.RunOptions) => Promise<A>;

export const make = (
  publish: (input: typeof PublicationInput.Encoded) => Effect.Effect<PublicationResult>,
  runPromise: RunPromise,
) =>
  toolDefinition({
    name: "publish-pull-request",
    description:
      "Push this Run's branch, then publish its pull request against the correct base: the head branch of the open pull request that the Work item is stacked on, the base that pull request had when it merged, or else the Workspace base branch. When the branch has no open pull request, the tool opens one with your title and body, which are then required. When one is open, it pushes and opens nothing. When the Work item is stacked on an open pull request, the tool then adds its pull request to the stack above it. When the Work item is a pull request, the tool pushes to that pull request when the branch is ahead, and it never opens a pull request or changes its base, title, or body. It returns the pull request number, URL, base, stack, and whether it was created, or the step that failed and the reason. When an open pull request has a different base, correct the base and call the tool again.",
    inputSchema,
  }).server((input, context) => runPromise(publish(input), { signal: context?.abortSignal }));
