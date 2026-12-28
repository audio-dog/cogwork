import { defineConfig } from "vitest/config";

const timeLimit = 120_000;

export default defineConfig({
  test: {
    include: ["src/**/*.instance.test.ts"],
    // Each instance opens a window on the screen of the person, so only one runs at a time.
    fileParallelism: false,
    testTimeout: timeLimit,
    hookTimeout: timeLimit,
  },
});
