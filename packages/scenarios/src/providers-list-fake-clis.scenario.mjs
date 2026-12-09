import { expect, test } from "./cogwork.mjs";

test("The Providers settings list the fake CLIs of the instance as ready", async ({ cogwork }) => {
  const { window } = cogwork;
  await window.getByRole("button", { name: "Account" }).click();
  await window.getByRole("menuitem", { name: "Settings" }).click();
  await window.getByRole("link", { name: "Providers" }).click();

  await expect(
    window.getByRole("button", { name: "Claude Code v2.1.238 (Claude Code) Ready" }),
  ).toBeVisible();
  await expect(window.getByRole("button", { name: "Codex codex-cli 1.0.0 Ready" })).toBeVisible();
  await expect(window.getByRole("button", { name: "Cursor v2026.08.11-fake Ready" })).toBeVisible();
  await cogwork.capture("providers");
});
