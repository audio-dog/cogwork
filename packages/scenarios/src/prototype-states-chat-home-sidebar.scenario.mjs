// PROTOTYPE — throwaway. The states of the window and the sidebar chrome of the chat home layout
// prototype (wayfinder ticket #1535). Delete this file with the layout-prototype files.

import { expect } from "./cogwork.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const place = "/layout-prototype";

const pointerToMainView = (window) => window.mouse.move(700, 200);

const projectsButton = (window) => window.getByRole("combobox", { name: /^Projects/ });
const projectOption = (window, name) => window.getByRole("option", { name });

const openProjectsMenu = async (window) => {
  await projectsButton(window).click();
  await projectOption(window, "All projects").waitFor();
};

const openViewMenu = async (window) => {
  await window.getByRole("button", { name: "View", exact: true }).click();
  await window.getByRole("menuitemradio", { name: "Status" }).waitFor();
};

const closeMenu = (window) => window.mouse.click(700, 200);

const addToScope = (window, name) => projectOption(window, name).click({ modifiers: ["Shift"] });

const dragSidebarEdge = async (window, pixels) => {
  const edge = window.getByRole("button", { name: "Resize sidebar" });
  const box = await edge.boundingBox();
  const y = box.y + box.height / 2;
  await window.mouse.move(box.x + box.width / 2, y);
  await window.mouse.down();
  await window.mouse.move(box.x + box.width / 2 + pixels, y, { steps: 4 });
  await window.mouse.up();
  await pointerToMainView(window);
  await expect.poll(async () => (await edge.boundingBox()).x).toBeGreaterThan(box.x + pixels / 2);
};

prototypeStatesScenario({
  title:
    "Each state of the window and the sidebar chrome of the chat home layout prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("button", { name: "New thread", exact: true }),
  states: [
    {
      id: "chat-home-home",
      rows: "LP-1 to LP-3, LP-8 to LP-10, LP-13 to LP-15, LP-27, LP-31, LP-32, LP-47 to LP-49, LP-53, LP-56 to LP-58, LP-61 to LP-64, LP-66, LP-67, LP-114, LP-116, LP-118, LP-120 to LP-125, LP-127",
      place,
    },
    {
      id: "chat-home-sidebar-closed",
      rows: "LP-4, LP-7",
      place,
      reach: async (window) => {
        await window.getByRole("button", { name: "Toggle Sidebar" }).click();
        await pointerToMainView(window);
        await window.getByRole("button", { name: "Resize sidebar" }).waitFor({ state: "hidden" });
      },
    },
    {
      id: "chat-home-search-field-focused",
      rows: "LP-14",
      place,
      reach: async (window) => {
        await window.getByRole("searchbox", { name: "Search threads" }).click();
        await pointerToMainView(window);
        await expect(window.getByRole("searchbox", { name: "Search threads" })).toBeFocused();
      },
    },
    {
      id: "chat-home-list-header-tooltip",
      rows: "LP-15",
      place,
      reach: async (window) => {
        await window.getByRole("button", { name: "View", exact: true }).hover();
        await window.getByText("View", { exact: true }).waitFor();
      },
    },
    {
      id: "chat-home-footer-tooltip",
      rows: "LP-9",
      place,
      reach: async (window) => {
        await window.getByRole("button", { name: "Usage" }).hover();
        await window.getByText("Usage", { exact: true }).waitFor();
      },
    },
    {
      id: "chat-home-view-menu",
      rows: "LP-17",
      place,
      reach: openViewMenu,
    },
    {
      id: "chat-home-view-menu-two-line-rows-on",
      rows: "LP-17, LP-43",
      place,
      reach: async (window) => {
        await openViewMenu(window);
        await window.getByRole("menuitemradio", { name: "Project" }).click();
        await window.getByRole("menuitemcheckbox", { name: "Two-line rows" }).click();
        await window.getByRole("menuitemcheckbox", { name: "Two-line rows", checked: true }).waitFor();
      },
    },
    {
      id: "chat-home-projects-menu",
      rows: "LP-18 to LP-20, LP-24, LP-30",
      place,
      reach: openProjectsMenu,
    },
    {
      id: "chat-home-projects-menu-project-highlighted",
      rows: "LP-25",
      place,
      reach: async (window) => {
        await openProjectsMenu(window);
        await projectOption(window, "colony").hover();
        await window.getByTitle("Pin colony").waitFor();
      },
    },
    {
      id: "chat-home-projects-menu-search",
      rows: "LP-21",
      place,
      reach: async (window) => {
        await openProjectsMenu(window);
        await window.getByRole("combobox", { name: "Search projects" }).fill("co");
        await projectOption(window, "All projects").waitFor({ state: "hidden" });
      },
    },
    {
      id: "chat-home-projects-menu-no-match",
      rows: "LP-21",
      place,
      reach: async (window) => {
        await openProjectsMenu(window);
        await window.getByRole("combobox", { name: "Search projects" }).fill("zzz");
        await window.getByText("No matching projects.").waitFor();
      },
    },
    {
      id: "chat-home-projects-menu-two-in-scope",
      rows: "LP-23, LP-24, LP-27",
      place,
      reach: async (window) => {
        await openProjectsMenu(window);
        await addToScope(window, "cogwork");
        await addToScope(window, "colony");
        await window.getByRole("combobox", { name: "Projects: cogwork, colony" }).waitFor();
      },
    },
    {
      id: "chat-home-projects-menu-pinned-project",
      rows: "LP-26",
      place,
      reach: async (window) => {
        await openProjectsMenu(window);
        await projectOption(window, "clanker-forge").hover();
        await window.getByTitle("Pin clanker-forge").click();
        await projectOption(window, "All projects").hover();
        await window.getByTitle("Unpin clanker-forge").waitFor();
      },
    },
    {
      id: "chat-home-project-scope-one",
      rows: "LP-22, LP-27 to LP-29, LP-34, LP-36",
      place,
      reach: async (window) => {
        await openProjectsMenu(window);
        await projectOption(window, "colony").click();
        await pointerToMainView(window);
        await window.getByRole("combobox", { name: "Projects: colony" }).waitFor();
      },
    },
    {
      id: "chat-home-project-scope-two",
      rows: "LP-27 to LP-29",
      place,
      reach: async (window) => {
        await openProjectsMenu(window);
        await addToScope(window, "colony");
        await addToScope(window, "clanker-forge");
        await closeMenu(window);
        await projectOption(window, "All projects").waitFor({ state: "hidden" });
      },
    },
    // The app stores the width of the sidebar, so this state is the last one: a reload keeps the width.
    {
      id: "chat-home-sidebar-wide",
      rows: "LP-5",
      place,
      reach: (window) => dragSidebarEdge(window, 160),
    },
  ],
});
