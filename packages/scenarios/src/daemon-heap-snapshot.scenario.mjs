import { expect, test } from "./cogwork.mjs";

test("The diagnostics settings capture a heap snapshot of the daemon", async ({ cogwork }) => {
  const { window } = cogwork;
  await window.getByRole("button", { name: "Account" }).click();
  await window.getByRole("menuitem", { name: "Settings" }).click();
  await window.getByRole("link", { name: "General" }).click();
  await window.getByRole("switch", { name: "Profiling" }).click();
  await window.getByRole("button", { name: "Daemon heap" }).click();

  await expect(window.getByText(/^\S+\/cache\/diagnostics\/Heap\.\d+\.\d+\.heapsnapshot$/)).toBeVisible({
    timeout: 30_000,
  });
});
