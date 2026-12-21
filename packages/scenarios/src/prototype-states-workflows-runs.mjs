// PROTOTYPE — throwaway. What the state files of the prototype "the Workflows and the Runs in the main
// layout" (wayfinder ticket #1755) share: the places, and the acts of a person that more than one
// file needs. Delete this file with the prototype-states-workflows-runs-*.scenario.mjs files.

export const viewport = { width: 1440, height: 1000 };

export const list = "/layout-prototype?layout=D";
export const firstWorkflow = "/layout-prototype?layout=D&surface=workflows";
export const workflowsMode = "/layout-prototype?layout=D&surface=workflows&workflow=implement";

export const ready = (window) => window.getByRole("button", { name: "Usage" });

const emptyPartOfTheTopBar = { x: 720, y: 26 };

// A pointer that stays on a control keeps its hover fill, and its tooltip opens after 600 ms.
export const pointerAway = (window) => window.mouse.move(emptyPartOfTheTopBar.x, emptyPartOfTheTopBar.y);

// A click closes the menu. Escape puts the keyboard focus on the button of the menu, which then
// shows its focus ring.
export const closeMenu = async (window) => {
  await window.mouse.click(emptyPartOfTheTopBar.x, emptyPartOfTheTopBar.y);
  await window.getByRole("menu").waitFor({ state: "hidden" });
};

export const needsYou = /^Needs you/;

export const turnOn = async (window, filter) => {
  await window.getByRole("button", { name: filter, exact: true }).click();
  await pointerAway(window);
  await window.getByRole("button", { name: filter, exact: true, pressed: true }).waitFor();
};

export const row = (window, title) => window.getByRole("button", { name: new RegExp(title) });

export const deleteThread = async (window, title) => {
  await row(window, title).click({ button: "right" });
  await window.getByRole("menuitem", { name: "Delete", exact: true }).click();
  await pointerAway(window);
  await row(window, title).waitFor({ state: "detached" });
};

const eachThreadThatNeedsYou = [
  "Flaky Banner Scenario",
  "Project Term Rename",
  "Open Instance Command",
  "CLI Output Recorder",
  "Run 1533 Retro",
  "Release Notes Wording",
];

export const deleteEachThreadThatNeedsYou = async (window) => {
  for (const title of eachThreadThatNeedsYou) await deleteThread(window, title);
};

export const openRun = async (window, title) => {
  await row(window, title).click();
  await pointerAway(window);
  await window.getByRole("button", { name: "Open workflow" }).waitFor();
};

export const chooseProject = async (window, project) => {
  await window.getByRole("combobox", { name: /^Projects/ }).click();
  await window.getByRole("option", { name: project, exact: true }).click();
  await pointerAway(window);
  await window.getByRole("combobox", { name: `Projects: ${project}` }).waitFor();
};

export const workflowFilter = (window) =>
  window.getByRole("button", { name: /^(Filter by Workflow|Workflow: )/ });

export const openWorkflowFilter = async (window) => {
  await workflowFilter(window).click();
  await window.getByRole("menuitemradio", { name: "All Workflows" }).waitFor();
};

export const chooseWorkflow = async (window, workflow) => {
  await openWorkflowFilter(window);
  await window.getByRole("menuitemradio", { name: workflow }).click();
  await window.getByRole("menuitemradio", { name: workflow, checked: true }).waitFor();
};
