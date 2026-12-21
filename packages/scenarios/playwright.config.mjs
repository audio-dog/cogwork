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
    // A hover that comes before a tooltip listens for the pointer opens nothing. A person cannot
    // hover a control that fast, so a prototype Scenario that fails gets two more runs.
    { name: "prototype-states", testMatch: stateScenarios, retries: 2 },
  ],
});
