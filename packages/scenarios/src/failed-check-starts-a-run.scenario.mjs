import { expect, test } from "./cogwork.mjs";
import { endedRun, turnOnStackedFollowUp } from "./stacked-follow-up.mjs";

test("A failed check on a pull request starts a Run of the GitHub stacked follow-up Workflow", async ({
  cogwork,
}) => {
  const { window, github } = cogwork;
  const pull = await github.openPullRequest({ title: "Add the greeting", branch: "add-greeting" });
  // A real model does the task of the check, so the summary names the one change that passes it.
  github.failCheck(pull.number, {
    name: "greeting",
    summary: "The file `add-greeting.txt` must hold the one line `Hello, world!`. It holds a different line.",
  });
  await cogwork.scriptTurn({
    rerun: { repository: github.repository, run: pull.number },
    result: {
      summary: "The test passes again.",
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
