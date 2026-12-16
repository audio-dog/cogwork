import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["src/trigger-to-run.oracle.test.ts"] },
});
