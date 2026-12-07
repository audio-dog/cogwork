import * as Layer from "effect/Layer";

import { RequestCaller } from "../request-budget";

export const runCriticalCaller = Layer.succeed(RequestCaller, "run-critical");
