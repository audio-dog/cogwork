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
    // fails there runs again. CI has no person: a failure there must show.
    { name: "prototype-states", testMatch: stateScenarios, retries: process.env.CI ? 0 : 2 },
  ],
});
