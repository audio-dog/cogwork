import { toolDefinition } from "@tanstack/ai";
import * as Effect from "effect/Effect";

import type { WorktreeFsError } from "./worktree-fs";

const inputSchema = { type: "object", properties: {}, additionalProperties: false } as const;

const maxOutputTailLength = 4_000;

const failedSetup = (error: WorktreeFsError) => ({
  status: "failed" as const,
  command: error.operation,
  exitCode: error.exitCode ?? null,
  outputTail: (error.output ?? error.message).slice(-maxOutputTailLength),
});

export const unconfigured = Effect.succeed({
  status: "unconfigured" as const,
  message:
    "The Workspace declares no worktree setup: no setup commands and no linked paths. Nothing ran. A person must add them in the Workspace's worktree settings.",
});

export const outcomeOf = (setup: Effect.Effect<void, WorktreeFsError>) =>
  setup.pipe(
    Effect.match({
      onFailure: failedSetup,
      onSuccess: () => ({ status: "completed" as const }),
    }),
  );

type Outcome = Effect.Success<typeof unconfigured> | Effect.Success<ReturnType<typeof outcomeOf>>;

type RunPromise = <A>(effect: Effect.Effect<A>, options?: Effect.RunOptions) => Promise<A>;

export const make = (outcome: Effect.Effect<Outcome>, runPromise: RunPromise) =>
  toolDefinition({
    name: "worktree-setup",
    description:
      "Run the Workspace's configured worktree setup (linked paths, then each setup command, such as a dependency install) in this Run's worktree, outside the sandbox. Call it when dependencies are missing or after a change to a dependency manifest or lockfile. It takes no input. It returns `completed`, `failed` with the failed command and its output tail, or `unconfigured` when the Workspace declares no worktree setup and nothing ran.",
    inputSchema,
  }).server((_input, context) => runPromise(outcome, { signal: context?.abortSignal }));
