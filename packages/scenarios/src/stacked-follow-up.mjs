const lightModels = {
  claude: /^Haiku/,
  "claude-ramp-router": /^Haiku/,
  codex: /^gpt-5\.6-luna/,
  cursor: /^Auto/,
};

const endStates = ["Succeeded", "Declined", "Failed", "Exhausted", "Interrupted", "Crashed"];

const card = (window, title) =>
  window.locator("[data-slot=card]", { has: window.getByText(title, { exact: true }) });

/**
 * Connects GitHub, registers the repository, and turns on the GitHub stacked follow-up Workflow.
 *
 * @param {import("./start-cogwork.mjs").Cogwork & import("./abilities/choose-folder.mjs").ChooseFolderVerbs} cogwork
 */
export const turnOnStackedFollowUp = async (cogwork) => {
  const { window, github, harness } = cogwork;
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
};

/**
 * The row of the Feed for a Run that ended on the pull request.
 *
 * @param {import("./start-cogwork.mjs").Cogwork} cogwork
 * @param {import("./fake-github.mjs").FakePullRequest} pull
 */
export const endedRun = ({ window }, pull) =>
  window
    .getByRole("row", { name: new RegExp(`^(${endStates.join("|")}) PR #${pull.number} ${pull.title}`) })
    .first();
