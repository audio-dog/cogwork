import { NodeServices } from "@effect/platform-node";
import * as ManagedRuntime from "effect/ManagedRuntime";

import { captureFolder, restoreFolder } from "./checkpoint-folder.ts";
import {
  capture,
  deleteRefs,
  diff,
  diffText,
  restore,
  type CaptureInput,
  type DiffInput,
  type RestoreInput,
} from "./checkpoint.ts";

/**
 * The Git module for a probe driver that is not Effect code (a `.mjs` file that drives a Harness).
 * One runtime for the process; call `dispose` at the end.
 */
const runtime = ManagedRuntime.make(NodeServices.layer);

export const checkpoints = {
  capture: (input: CaptureInput) => runtime.runPromise(capture(input)),
  diff: (input: DiffInput) => runtime.runPromise(diff(input)),
  diffText: (input: Parameters<typeof diffText>[0]) => runtime.runPromise(diffText(input)),
  restore: (input: RestoreInput) => runtime.runPromise(restore(input)),
  captureFolder: (input: Parameters<typeof captureFolder>[0]) => runtime.runPromise(captureFolder(input)),
  restoreFolder: (input: Parameters<typeof restoreFolder>[0]) => runtime.runPromise(restoreFolder(input)),
  deleteRefs: (input: Parameters<typeof deleteRefs>[0]) => runtime.runPromise(deleteRefs(input)),
  dispose: () => runtime.dispose(),
};
