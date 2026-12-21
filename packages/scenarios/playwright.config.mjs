import { defineConfig } from "@playwright/test";

const stateScenarios = "prototype-states-*.scenario.mjs";

export default defineConfig({
  testDir: "src",
  testMatch: "*.scenario.mjs",
  // Each instance opens a window on the screen of the person, so only one runs at a time.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  projects: [
    { name: "scenarios", testIgnore: stateScenarios },
    // A hover state can fail on the machine of a person who uses it during the run, so a file that
    // fails there gets two more runs. CI has no person; one more run there covers a crash of the
    // window, and the report then marks the file as flaky.
    { name: "prototype-states", testMatch: stateScenarios, retries: process.env.CI ? 1 : 2 },
  ],
});
