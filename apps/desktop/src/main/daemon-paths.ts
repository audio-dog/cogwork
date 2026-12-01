import { homedir } from "node:os";

import { Effect, Path } from "effect";

export const defaultSocketPath = Effect.map(Path.Path, (path) =>
  path.join(homedir(), ".cogwork", "cogwork.sock"),
);
