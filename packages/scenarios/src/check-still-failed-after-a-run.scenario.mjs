import { expect, test } from "./cogwork.mjs";
import { endedRun, turnOnStackedFollowUp } from "./stacked-follow-up.mjs";

test("A pull request whose check is still failed after its Run goes to Attention", async ({ cogwork }) => {
  const { window, github } = cogwork;
  const pull = await github.openPullRequest({ title: "Add the greeting", branch: "add-greeting" });
  github.failCheck(pull.number, { name: "greeting", summary: "The job stopped at its time limit." });
  await cogwork.scriptTurn({
    result: {
      summary: "The failure is only in CI.",
      stuck: false,
      answers: { reply: "no" },
      inputs: { comment: "" },
    },
  });

  await turnOnStackedFollowUp(cogwork);
  await window.getByRole("link", { name: "Feed" }).click();
  await endedRun(cogwork, pull).waitFor({ timeout: cogwork.turnTimeout });

  await window.getByRole("link", { name: "Attention" }).click();
  await expect(
    window.getByText("The agent reported done, and the condition is still true. The failure is only in CI."),
  ).toBeVisible();
});
