import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.instance.test.ts"],
    // Each instance opens a window on the screen of the person, so only one runs at a time.
    fileParallelism: false,
    testTimeout: 120_000,
  },
});
