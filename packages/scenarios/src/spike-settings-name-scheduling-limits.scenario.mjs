import { expect, test } from "./cogwork.mjs";

test(
  "Spike: the Settings name the section of the scheduling limits",
  { tag: ["@ST-01"], annotation: [{ type: "step", description: "ST-01.1" }] },
  async ({ cogwork }) => {
    const { window } = cogwork;
    await window.getByRole("button", { name: "Account" }).click();
    await window.getByRole("menuitem", { name: "Settings" }).click();

    await cogwork.step("ST-01.1", async () => {
      await expect(window.getByRole("link", { name: "Scheduling limits" })).toBeVisible();
    });
  },
);
