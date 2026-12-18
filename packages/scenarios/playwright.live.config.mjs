// Only `pnpm scenarios:live` uses this file. See AGENTS.md.
import { defineConfig } from "@playwright/test";

import base from "./playwright.config.mjs";
import { harnesses } from "./src/live-harness.mjs";
import { liveRunRefusal } from "./src/live-run.ts";

const harness = process.env.COGWORK_LIVE_HARNESS;
const refusal = liveRunRefusal(process.env, harness, Object.keys(harnesses));
if (refusal !== undefined) throw new Error(refusal);

export default defineConfig({
  ...base,
  // A turn of a real model takes minutes.
  timeout: 20 * 60_000,
  use: { liveHarness: harness },
});
