import { expect, test } from "./cogwork.mjs";
import { endedRun, turnOnStackedFollowUp } from "./stacked-follow-up.mjs";

test("A failed check starts a Run when another worktree has the branch checked out", async ({ cogwork }) => {
  const { window, github } = cogwork;
  const pull = await github.openPullRequest({ title: "Add the greeting", branch: "add-greeting" });
  await github.checkOutInWorktree("add-greeting");
  github.failCheck(pull.number, { name: "greeting", summary: "The greeting is wrong." });
  await cogwork.scriptTurn({
    rerun: { repository: github.repository, run: pull.number },
    result: {
      summary: "The greeting is correct.",
      stuck: false,
      answers: { reply: "no" },
      inputs: { comment: "" },
    },
  });

  await turnOnStackedFollowUp(cogwork);

  await window.getByRole("link", { name: "Feed" }).click();
  const ended = endedRun(cogwork, pull);
  await expect(ended).toBeVisible({ timeout: cogwork.turnTimeout });
  await expect(ended).toHaveAccessibleName(/^Succeeded /);
});
