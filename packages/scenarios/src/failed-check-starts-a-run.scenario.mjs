import { expect, test } from "./cogwork.mjs";

const card = (window, title) =>
  window.locator("[data-slot=card]", { has: window.getByText(title, { exact: true }) });

test("A failed check on a pull request starts a Run of the GitHub stacked follow-up Workflow", async ({
  cogwork,
}) => {
  const { window, github } = cogwork;
  const pull = await github.openPullRequest({ title: "Add the greeting", branch: "add-greeting" });
  github.failCheck(pull.number, { name: "test", summary: "1 test failed" });
  await cogwork.scriptTurn({
    result: {
      summary: "The test passes again.",
      stuck: false,
      answers: { reply: "no" },
      inputs: { comment: "" },
    },
  });

  await window.getByRole("link", { name: "Connections" }).click();
  await card(window, "GitHub").getByRole("button", { name: "Connect" }).click();
  await window.getByRole("radio", { name: "Environment variable" }).check();
  await window.getByRole("dialog").getByRole("button", { name: "Connect" }).click();

  await cogwork.chooseFolder(github.checkout);
  await window.getByRole("button", { name: "Register workspace" }).click();
  await window.getByRole("button", { name: "Folder" }).click();
  await window.getByRole("dialog").getByRole("button", { name: "Register" }).click();
  await window.getByRole("link", { name: "example" }).click();
  await window.getByRole("switch", { name: "No setup needed" }).click();
  await window.getByRole("button", { name: "Save changes" }).click();
  await window.getByRole("button", { name: "Save changes" }).waitFor({ state: "hidden" });

  await window.getByRole("link", { name: "Workflows" }).click();
  await window.getByRole("button", { name: "New Workflow" }).click();
  await card(window, "GitHub stacked follow-up").getByRole("button", { name: "Use template" }).click();
  await window.getByRole("button", { name: /^Provider and model:/ }).click();
  await window.getByRole("button", { name: "Claude Code", exact: true }).click();
  await window
    .getByRole("button", { name: /^Sonnet/ })
    .first()
    .click();
  await window.getByRole("button", { name: "Save" }).click();
  await window.getByRole("button", { name: "Save", disabled: true }).waitFor();
  await window.getByRole("switch", { name: "Turn this Workflow on" }).click();
  await window.getByRole("switch", { name: "Turn this Workflow on", checked: true }).waitFor();
  await window.getByRole("button", { name: "Paused" }).click();

  await window.getByRole("link", { name: "Feed" }).click();
  await expect(window.getByRole("row", { name: `Succeeded PR #${pull.number} ${pull.title}` })).toBeVisible({
    timeout: 60_000,
  });
});
