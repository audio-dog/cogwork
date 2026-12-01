import { homedir } from "node:os";

import type { Path } from "effect";

export const defaultSocketPath = (path: Path.Path) => path.join(homedir(), ".cogwork", "cogwork.sock");
