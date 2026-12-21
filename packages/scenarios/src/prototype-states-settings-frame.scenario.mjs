// PROTOTYPE — throwaway. The states of the frame of the Settings pages prototype (wayfinder ticket #1739).
// Delete this file with the settings-prototype files.

import { expect } from "./cogwork.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const general = "/settings-prototype?page=general";
const projects = "/settings-prototype?page=projects";
const worktrees = "/settings-prototype?page=worktrees";
const narrowWindow = { width: 500, height: 1000 };

const searchField = (window) => window.getByRole("combobox", { name: "Search settings" });
const searchResults = (window) => window.getByRole("listbox", { name: "Settings search results" });
const resizeHandle = (window) => window.getByRole("button", { name: "Resize sidebar" });

const jumpIsTaken = (window) => window.waitForFunction(() => !globalThis.location.hash.includes("jump="));

// The harness writes the place to the hash and then reloads. The page that is open can make the jump
// and take it out of the hash before the reload, and a jump at the load measures the page before its
// fonts are there. So the state writes the place again when the page is complete. A jump scrolls with
// a smooth motion and gives no sign at its end, so the last wait is for a scroll position that stays
// the same for 20 frames.
const jumpsTo = (place) => async (window) => {
  await jumpIsTaken(window);
  await window.evaluate(async (hash) => {
    await document.fonts.ready;
    globalThis.location.hash = hash;
  }, place);
  await jumpIsTaken(window);
  await window.evaluate(
    () =>
      new Promise((resolve) => {
        const area = document.querySelector("[data-settings-page-scroll]");
        const watch = (top, framesAtRest) => {
          if (framesAtRest === 20) return resolve();
          return requestAnimationFrame(() =>
            watch(area.scrollTop, area.scrollTop === top ? framesAtRest + 1 : 0),
          );
        };
        watch(area.scrollTop, 0);
      }),
  );
};

const jumpState = (id, rows, place) => ({ id, rows, place, reach: jumpsTo(place) });

// A window that loses the pointer closes the tooltip, and other windows open while a Scenario runs.
const showsTooltip = (control, words) => async (window) => {
  await expect(async () => {
    await window.mouse.move(0, 0);
    await control(window).hover();
    await window.getByText(words, { exact: true }).waitFor({ timeout: 3000 });
  }).toPass();
};

const dragsSidebarEdgeTo = (x, savedWidth) => async (window) => {
  await resizeHandle(window).hover();
  await window.mouse.down();
  await window.mouse.move(x, 500, { steps: 4 });
  await window.mouse.up();
  await window.waitForFunction(
    (width) => globalThis.localStorage.getItem("cf.sidebarWidth") === width,
    savedWidth,
  );
};

const searches = (text, shown) => async (window) => {
  await searchField(window).fill(text);
  await shown(window).waitFor();
};

const opensList = (name) => async (window) => {
  await window.getByRole("combobox", { name }).click();
  await window.getByRole("listbox").waitFor();
};

prototypeStatesScenario({
  title: "Each state of the frame of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("main"),
  states: [
    {
      id: "settings-frame-all-projects",
      rows: "SP-FR-1, SP-FR-2, SP-FR-4 to SP-FR-9, SP-FR-12, SP-FR-16, SP-FR-19 to SP-FR-35, SP-FR-38 to SP-FR-40, SP-FR-64, SP-FR-67, SP-FR-68, SP-FR-70, SP-FR-76, SP-FR-77, SP-FR-82, SP-FR-84 to SP-FR-87, SP-FR-89, SP-FR-92, SP-FR-97, SP-FR-98, SP-FR-102 to SP-FR-104, SP-FR-106, SP-FR-109, SP-FR-110, SP-FR-120, SP-FR-121, SP-FR-161 to SP-FR-163",
      place: worktrees,
    },
    {
      id: "settings-frame-entry-tooltip",
      rows: "SP-FR-3",
      place: "/layout-prototype",
      reach: showsTooltip(
        (window) => window.getByRole("button", { name: "Settings", exact: true }),
        "Settings",
      ),
    },
    {
      id: "settings-frame-page-not-valid",
      rows: "SP-FR-1, SP-FR-2, SP-FR-37",
      place: "/settings-prototype?page=secrets",
    },
    {
      id: "settings-frame-narrow-window",
      rows: "SP-FR-93, SP-FR-259",
      place: worktrees,
      viewport: narrowWindow,
    },
    {
      id: "settings-frame-narrow-window-sidebar-open",
      rows: "SP-FR-259",
      place: worktrees,
      viewport: narrowWindow,
      reach: async (window) => {
        await window.keyboard.press("ControlOrMeta+b");
        await window.getByRole("link", { name: "Back to app" }).waitFor();
      },
    },
    {
      id: "settings-frame-sidebar-resize-handle-hover",
      rows: "SP-FR-10",
      place: worktrees,
      reach: (window) => resizeHandle(window).hover(),
    },
    {
      id: "settings-frame-sidebar-narrowest",
      rows: "SP-FR-9, SP-FR-10, SP-FR-34",
      place: worktrees,
      reach: dragsSidebarEdgeTo(0, "208"),
    },
    {
      id: "settings-frame-sidebar-widest",
      rows: "SP-FR-9, SP-FR-10, SP-FR-93",
      place: worktrees,
      reach: dragsSidebarEdgeTo(1440, "960"),
    },
    {
      id: "settings-frame-nav-entry-focused",
      rows: "SP-FR-36",
      place: worktrees,
      reach: async (window) => {
        await window.getByRole("button", { name: "General", exact: true }).focus();
        await window.keyboard.press("End");
        await expect(window.getByRole("button", { name: "Archive", exact: true })).toBeFocused();
      },
    },
    {
      id: "settings-frame-search-focused",
      rows: "SP-FR-39, SP-FR-40, SP-FR-42, SP-FR-43",
      place: worktrees,
      reach: async (window) => {
        await window.keyboard.press("/");
        await expect(searchField(window)).toBeFocused();
      },
    },
    {
      id: "settings-frame-search-results",
      rows: "SP-FR-41, SP-FR-45 to SP-FR-47, SP-FR-52 to SP-FR-55",
      place: worktrees,
      reach: searches("delete", searchResults),
    },
    {
      id: "settings-frame-search-result-highlight-moved",
      rows: "SP-FR-47 to SP-FR-49",
      place: worktrees,
      reach: async (window) => {
        await searchField(window).fill("delete");
        await searchField(window).press("ArrowDown");
        await searchField(window).press("ArrowDown");
        await expect(searchResults(window).getByRole("option").nth(2)).toHaveAttribute(
          "aria-selected",
          "true",
        );
      },
    },
    {
      id: "settings-frame-search-no-results",
      rows: "SP-FR-41, SP-FR-51",
      place: worktrees,
      reach: searches("no such setting", (window) => window.getByText("No settings found")),
    },
    jumpState(
      "settings-frame-jump-to-row",
      "SP-FR-58 to SP-FR-60, SP-FR-91",
      `${worktrees}&jump=setting-worktrees.cleanup.afterDays`,
    ),
    jumpState(
      "settings-frame-jump-to-section",
      "SP-FR-59, SP-FR-60, SP-FR-81",
      `${worktrees}&jump=storage-worktrees`,
    ),
    jumpState(
      "settings-frame-jump-opens-advanced-fold",
      "SP-FR-62, SP-FR-105, SP-FR-120, SP-FR-122, SP-FR-123",
      `${worktrees}&jump=setting-worktrees.cleanup.settledAfterDays`,
    ),
    {
      id: "settings-frame-project-picker-open",
      rows: "SP-FR-70 to SP-FR-73, SP-FR-262",
      place: worktrees,
      reach: async (window) => {
        await window.getByRole("button", { name: "Project scope: All projects" }).click();
        await window.getByRole("menu").waitFor();
      },
    },
    {
      id: "settings-frame-project-with-project-file",
      rows: "SP-FR-70, SP-FR-74, SP-FR-95, SP-FR-112, SP-FR-115, SP-FR-199, SP-D19",
      place: `${worktrees}&project=prj_cogwork`,
    },
    {
      id: "settings-frame-project-with-own-value",
      rows: "SP-FR-70, SP-FR-74, SP-FR-109, SP-FR-111, SP-FR-115",
      place: `${worktrees}&project=prj_docs`,
    },
    {
      id: "settings-frame-project-not-valid",
      rows: "SP-FR-1, SP-FR-75",
      place: `${worktrees}&project=prj_none`,
    },
    {
      id: "settings-frame-advanced-fold-open",
      rows: "SP-FR-110, SP-FR-120, SP-FR-122",
      place: worktrees,
      reach: async (window) => {
        await window.getByRole("button", { name: "Advanced" }).first().click();
        await window.getByRole("heading", { name: "Submodules" }).waitFor();
      },
    },
    {
      id: "settings-frame-select-open",
      rows: "SP-FR-98 to SP-FR-100",
      place: worktrees,
      reach: opensList("Worktree branch naming"),
    },
    {
      id: "settings-frame-select-option-descriptions",
      rows: "SP-FR-98, SP-FR-101, SP-FR-115",
      place: "/settings-prototype?page=threads&project=prj_cogwork",
      reach: opensList("Default permissions"),
    },
    {
      id: "settings-frame-number-one-day",
      rows: "SP-FR-102, SP-FR-103, SP-FR-108, SP-FR-110",
      place: worktrees,
      reach: async (window) => {
        const days = window.getByRole("spinbutton", { name: "Delete inactive worktrees in days" });
        await days.fill("1");
        await days.press("Enter");
        await window.getByText("day", { exact: true }).waitFor();
      },
    },
    {
      id: "settings-frame-reset-to-default-tooltip",
      rows: "SP-FR-109, SP-FR-110, SP-FR-164, SP-FR-166",
      place: worktrees,
      reach: showsTooltip(
        (window) => window.getByRole("button", { name: "Reset Branch prefix to default" }),
        "Reset to default",
      ),
    },
    {
      id: "settings-frame-reset-to-inherited-value-tooltip",
      rows: "SP-FR-109, SP-FR-111, SP-FR-165, SP-FR-166",
      place: `${worktrees}&project=prj_docs`,
      reach: showsTooltip(
        (window) => window.getByRole("button", { name: "Reset Delete inactive worktrees to default" }),
        "Reset to inherited value",
      ),
    },
    {
      id: "settings-frame-read-only-tooltip",
      rows: "SP-FR-115, SP-FR-117, SP-FR-168",
      place: `${worktrees}&project=prj_cogwork`,
      reach: async (window) => {
        await window.getByPlaceholder("Default").hover({ force: true });
        await window.getByText("Saved on this machine. Select All projects to change it.").waitFor();
      },
    },
    {
      id: "settings-frame-problem-banner",
      rows: "SP-FR-90, SP-FR-132 to SP-FR-134, SP-FR-139, SP-FR-141 to SP-FR-145, SP-FR-170, SP-FR-177, SP-FR-178, SP-FR-181",
      place: `${worktrees}&project=prj_billing`,
      reach: (window) => window.getByRole("alert").waitFor(),
    },
    jumpState(
      "settings-frame-problem-row-warning-value-not-valid",
      "SP-FR-62, SP-FR-63, SP-FR-132, SP-FR-142, SP-FR-146",
      `${worktrees}&project=prj_billing&jump=setting-worktrees.submodules`,
    ),
    jumpState(
      "settings-frame-problem-row-warning-key-not-permitted",
      "SP-FR-63, SP-FR-134, SP-FR-142, SP-FR-146",
      `${worktrees}&project=prj_billing&jump=setting-worktrees.cleanup.onMerge`,
    ),
    jumpState(
      "settings-frame-problem-link-to-machine-page",
      "SP-FR-63, SP-FR-69, SP-FR-261, SP-GE-9",
      `${general}&project=prj_billing&jump=setting-confirmations.threadDelete`,
    ),
    {
      id: "settings-frame-problem-open-file-tooltip",
      rows: "SP-FR-143, SP-FR-173",
      place: `${worktrees}&project=prj_billing`,
      reach: showsTooltip(
        (window) => window.getByRole("button", { name: "Open .cogwork/settings.jsonc" }),
        "Open .cogwork/settings.jsonc",
      ),
    },
    {
      id: "settings-frame-opened-file-notice",
      rows: "SP-FR-65, SP-FR-143, SP-FR-175",
      place: `${worktrees}&project=prj_billing`,
      reach: async (window) => {
        await window.getByRole("button", { name: "Open .cogwork/settings.jsonc" }).click();
        await window.getByText("Opened .cogwork/settings.jsonc").waitFor();
      },
    },
    jumpState(
      "settings-frame-file-rows-of-project",
      "SP-FR-125, SP-FR-127 to SP-FR-129, SP-FR-170, SP-FR-171",
      `${projects}&project=prj_cogwork&jump=settings-file-projectFile`,
    ),
    jumpState(
      "settings-frame-file-row-no-file",
      "SP-FR-125, SP-FR-127, SP-FR-130, SP-FR-174",
      `${projects}&project=prj_docs&jump=settings-file-projectFile`,
    ),
  ],
});
