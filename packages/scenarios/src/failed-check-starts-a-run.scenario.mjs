import { expect, test } from "./cogwork.mjs";

const lightModels = {
  claude: /^Haiku/,
  "claude-ramp-router": /^Haiku/,
  codex: /^gpt-5\.6-luna/,
  cursor: /^Auto/,
};

const endStates = ["Succeeded", "Declined", "Failed", "Exhausted", "Interrupted", "Crashed"];

const card = (window, title) =>
  window.locator("[data-slot=card]", { has: window.getByText(title, { exact: true }) });

const pull = { title: "Add the greeting", branch: "add-greeting" };

const scenarioTitle =
  "A failed check on a pull request starts a Run of the GitHub stacked follow-up Workflow";
const scenarioDetails = { annotation: [{ type: "step", description: "FG-04" }] };

test(scenarioTitle, scenarioDetails, async ({ cogwork }) => {
  const { window, github, harness } = cogwork;
  await cogwork.step("FG-04", async () => {
    const { number } = await github.openPullRequest(pull);
    // A real model does the task of the check, so the summary names the one change that passes it.
    github.failCheck(number, {
      name: "greeting",
      summary:
        "The file `add-greeting.txt` must hold the one line `Hello, world!`. It holds a different line.",
    });
    const comment = { author: "cogwork-scenario", body: "The check `greeting` names the change to make." };
    github.comment(number, comment);
    expect(github.comments(number)).toEqual([comment]);
  });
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
  await window.getByRole("button", { name: harness.label, exact: true }).click();
  await window.getByRole("button", { name: lightModels[harness.name] }).first().click();
  await window.getByRole("button", { name: "Save" }).click();
  await window.getByRole("button", { name: "Save", disabled: true }).waitFor();
  await window.getByRole("switch", { name: "Turn this Workflow on" }).click();
  await window.getByRole("switch", { name: "Turn this Workflow on", checked: true }).waitFor();
  await window.getByRole("button", { name: "Paused" }).click();

  await window.getByRole("link", { name: "Feed" }).click();
  const ended = window
    .getByRole("row", { name: new RegExp(`^(${endStates.join("|")}) PR #1 ${pull.title}`) })
    .first();
  await expect(ended).toBeVisible({ timeout: cogwork.turnTimeout });
  await expect(ended).toHaveAccessibleName(/^Succeeded /);
});
