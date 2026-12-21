// PROTOTYPE — throwaway. The states of the page "Source control & issues" of the Settings pages
// prototype (wayfinder ticket #1739). Delete this file with the settings-prototype files.

import { expect } from "./cogwork.mjs";
import { prototypeStatesScenario } from "./prototype-states.mjs";

const page = "/settings-prototype?page=source-control";
const inProject = `${page}&project=prj_cogwork`;
const narrow = { width: 520, height: 1000 };

const text = (window, words) => window.getByText(words, { exact: true });
const button = (window, name) => window.getByRole("button", { name, exact: true });
const toggle = (window, name) => window.getByRole("switch", { name, exact: true });
const select = (window, name) => window.getByRole("combobox", { name });
const option = (window, name) => window.getByRole("option", { name });
const scrollTo = (window, name) =>
  window.getByRole("heading", { name, exact: true }).scrollIntoViewIfNeeded();
const search = async (window, words, result) => {
  await select(window, "Search settings").fill(words);
  await option(window, result).waitFor();
};

const openGithub = async (window) => {
  await button(window, "Toggle GitHub details").click();
  await text(window, "github.acme.dev").waitFor();
};
const turnHostsOff = async (window) => {
  await toggle(window, "Use GitHub on github.com").click();
  await toggle(window, "Use GitHub on github.acme.dev").click();
};
const saveToken = async (window, host) => {
  await window.getByRole("textbox", { name: "Host" }).fill(host);
  await window.getByLabel("GitHub token").fill("github_pat_example");
  await button(window, "Save").click();
};
const openLinear = async (window) => {
  await button(window, "Toggle Linear details").click();
  await scrollTo(window, "billing-api");
};
const changeTeam = async (window, project, team) => {
  await select(window, `Linear team for ${project}`).click();
  await option(window, team).click();
};
const changeTeamAndClose = async (window, project, team) => {
  await changeTeam(window, project, team);
  await window.keyboard.press("Escape");
  await expect(select(window, `Linear team for ${project}`)).toBeFocused();
};
const openAdvanced = async (window) => {
  await button(window, "Advanced").click();
  await scrollTo(window, "Source control writer model");
};
const turnWriterModelOn = async (window) => {
  await openAdvanced(window);
  await toggle(window, "Use a separate source control writer model").click();
  await window.getByRole("button", { name: "Source control writer model: Haiku 5" }).waitFor();
};
const pickWriting = async (window, style) => {
  await select(window, "Commit and pull request writing").click();
  await option(window, style).click();
  await expect(select(window, "Commit and pull request writing")).toBeFocused();
};
const hoverReset = async (window, words) => {
  await toggle(window, "Default automatic pull").click();
  await button(window, "Reset Automatically pull to default").hover();
  await text(window, words).waitFor();
};

prototypeStatesScenario({
  title: "Each state of the page Source control & issues of the Settings pages prototype shows with no error",
  viewport: { width: 1440, height: 1000 },
  ready: (window) => window.getByRole("heading", { name: "Source control & issues", level: 1 }),
  states: [
    {
      id: "settings-source-control",
      rows: "SP-SC-1 to SP-SC-9, SP-SC-12 to SP-SC-20, SP-SC-22, SP-SC-23, SP-SC-43 to SP-SC-47, SP-SC-51, SP-SC-61 to SP-SC-64, SP-SC-70, SP-SC-101, SP-SC-102, SP-SC-104, SP-SC-107, SP-SC-109, SP-SC-127",
      place: page,
    },
    {
      id: "settings-source-control-auto-pull-reset-tooltip",
      rows: "SP-SC-4, SP-SC-11",
      place: page,
      reach: (window) => hoverReset(window, "Reset to default"),
    },
    {
      id: "settings-source-control-fetch-interval-off",
      rows: "SP-SC-8, SP-SC-9, SP-SC-11",
      place: page,
      reach: async (window) => {
        await toggle(window, "Git fetch interval").click();
        await text(window, "Off").waitFor();
      },
    },
    {
      id: "settings-source-control-rescan-tooltip",
      rows: "SP-SC-13",
      place: page,
      reach: async (window) => {
        await button(window, "Rescan Git and hosting integrations").hover();
        await text(window, "Rescan Git and hosting integrations").waitFor();
      },
    },
    {
      id: "settings-source-control-github-offer-tooltip",
      rows: "SP-SC-22",
      place: page,
      reach: async (window) => {
        await toggle(window, "Offer GitHub when adding or publishing a project").hover();
        await text(window, "Offer when adding or publishing a project").waitFor();
      },
    },
    {
      id: "settings-source-control-github-details",
      rows: "SP-SC-23, SP-SC-24, SP-SC-26 to SP-SC-31, SP-SC-33 to SP-SC-38, SP-SC-41, SP-SC-42, SP-SC-105, SP-SC-113, SP-SC-129",
      place: page,
      reach: openGithub,
    },
    {
      id: "settings-source-control-github-token-entered",
      rows: "SP-SC-29, SP-SC-31",
      place: page,
      reach: async (window) => {
        await openGithub(window);
        await window.getByLabel("GitHub token").fill("github_pat_example");
        await button(window, "Save").waitFor();
      },
    },
    {
      id: "settings-source-control-github-tokens-saved",
      rows: "SP-SC-28 to SP-SC-32",
      place: page,
      reach: async (window) => {
        await openGithub(window);
        await saveToken(window, "github.com");
        await saveToken(window, "github.acme.dev");
        await text(window, "Saved for github.com, github.acme.dev.").waitFor();
      },
    },
    {
      id: "settings-source-control-github-account-select-open",
      rows: "SP-SC-37 to SP-SC-40",
      place: page,
      reach: async (window) => {
        await openGithub(window);
        await select(window, "GitHub account for github.com").click();
        await option(window, "octo-work").waitFor();
      },
    },
    {
      id: "settings-source-control-github-account-picked",
      rows: "SP-SC-20, SP-SC-39",
      place: page,
      reach: async (window) => {
        await openGithub(window);
        await select(window, "GitHub account for github.com").click();
        await option(window, "octo-work").click();
        await expect(select(window, "GitHub account for github.com")).toBeFocused();
        await window.getByText(/Authenticated as\s*octo-work/).waitFor();
      },
    },
    {
      id: "settings-source-control-github-host-off",
      rows: "SP-SC-20, SP-SC-36, SP-SC-37",
      place: page,
      reach: async (window) => {
        await openGithub(window);
        await toggle(window, "Use GitHub on github.com").click();
        await window.getByText(/Authenticated as\s*sam-rivera/).waitFor();
      },
    },
    {
      id: "settings-source-control-github-not-authenticated",
      rows: "SP-SC-19 to SP-SC-21, SP-SC-36",
      place: page,
      reach: async (window) => {
        await openGithub(window);
        await turnHostsOff(window);
        await text(window, "Every GitHub host is turned off.").waitFor();
      },
    },
    {
      id: "settings-source-control-github-token-only",
      rows: "SP-SC-19, SP-SC-20",
      place: page,
      reach: async (window) => {
        await openGithub(window);
        await saveToken(window, "github.com");
        await turnHostsOff(window);
        await text(window, "Authenticated").waitFor();
      },
    },
    {
      id: "settings-source-control-linear-details",
      rows: "SP-SC-51 to SP-SC-59, SP-SC-108, SP-SC-114",
      place: page,
      reach: openLinear,
    },
    {
      id: "settings-source-control-linear-team-select-open",
      rows: "SP-SC-58, SP-SC-60",
      place: page,
      reach: async (window) => {
        await openLinear(window);
        await changeTeam(window, "cogwork", "Design (DES)");
        await window.getByRole("option", { name: "Design (DES)", selected: true }).waitFor();
      },
    },
    {
      id: "settings-source-control-linear-two-teams-bound",
      rows: "SP-SC-58, SP-SC-59",
      place: page,
      reach: async (window) => {
        await openLinear(window);
        await changeTeamAndClose(window, "cogwork", "Design (DES)");
        await select(window, "Linear team for cogwork").filter({ hasText: "Engineering, Design" }).waitFor();
      },
    },
    {
      id: "settings-source-control-linear-two-projects-linked",
      rows: "SP-SC-47, SP-SC-58, SP-SC-59",
      place: page,
      reach: async (window) => {
        await openLinear(window);
        await changeTeamAndClose(window, "docs-site", "Platform (PLT)");
        await window.getByText("2 projects linked").waitFor();
      },
    },
    {
      id: "settings-source-control-linear-no-project-linked",
      rows: "SP-SC-47, SP-SC-59",
      place: page,
      reach: async (window) => {
        await openLinear(window);
        await changeTeamAndClose(window, "cogwork", "Engineering (ENG)");
        await window.getByText("no projects linked yet").waitFor();
      },
    },
    {
      id: "settings-source-control-linear-disconnected",
      rows: "SP-SC-45, SP-SC-48, SP-SC-53, SP-SC-55, SP-SC-56",
      place: page,
      reach: async (window) => {
        await button(window, "Toggle Linear details").click();
        await button(window, "Disconnect Linear").click();
        await text(window, "Not connected. Add your personal API key to list its issues.").waitFor();
      },
    },
    {
      id: "settings-source-control-linear-credential-rejected",
      rows: "SP-SC-45, SP-SC-49, SP-SC-50, SP-SC-55, SP-SC-56",
      place: page,
      reach: async (window) => {
        await button(window, "Toggle Linear details").click();
        await window.getByLabel("Personal API key").fill("rejected");
        await window.keyboard.press("Enter");
        await text(window, "The saved credential was rejected.").waitFor();
      },
    },
    {
      id: "settings-source-control-writing-select-open",
      rows: "SP-SC-63",
      place: page,
      reach: async (window) => {
        await select(window, "Commit and pull request writing").click();
        await option(window, "Custom instructions").waitFor();
      },
    },
    {
      id: "settings-source-control-writing-conventional-commits",
      rows: "SP-SC-65, SP-SC-68",
      place: page,
      reach: async (window) => {
        await pickWriting(window, "Conventional Commits");
        await window.getByText("Conventional Commit prefixes").waitFor();
      },
    },
    {
      id: "settings-source-control-writing-custom-instructions",
      rows: "SP-SC-62, SP-SC-66 to SP-SC-68, SP-SC-112",
      place: page,
      reach: async (window) => {
        await pickWriting(window, "Custom instructions");
        await window.getByLabel("Custom commit and pull request instructions").waitFor();
      },
    },
    {
      id: "settings-source-control-advanced-open",
      rows: "SP-SC-70 to SP-SC-73",
      place: page,
      reach: openAdvanced,
    },
    {
      id: "settings-source-control-writer-model-on",
      rows: "SP-SC-72 to SP-SC-74, SP-SC-110, SP-SC-111",
      place: page,
      reach: turnWriterModelOn,
    },
    {
      id: "settings-source-control-writer-model-picker-open",
      rows: "SP-SC-74",
      place: page,
      reach: async (window) => {
        await turnWriterModelOn(window);
        await window.getByRole("button", { name: "Source control writer model: Haiku 5" }).click();
        await select(window, "Search models").waitFor();
      },
    },
    {
      id: "settings-source-control-search-results-github",
      rows: "SP-SC-12, SP-SC-25",
      place: page,
      reach: (window) => search(window, "github", /^GitHub Source control & issues/),
    },
    {
      id: "settings-source-control-search-results-linear",
      rows: "SP-SC-43",
      place: page,
      reach: (window) => search(window, "linear", /^Issue trackers Source control & issues/),
    },
    {
      id: "settings-source-control-search-results-instructions",
      rows: "SP-SC-62, SP-SC-75",
      place: page,
      reach: (window) =>
        search(window, "custom instructions", /^Custom commit and pull request instructions/),
    },
    {
      id: "settings-source-control-jump-opens-github-details",
      rows: "SP-SC-25",
      place: `${page}&jump=source-control-host-github`,
      reach: (window) => text(window, "github.acme.dev").waitFor(),
    },
    {
      id: "settings-source-control-project",
      rows: "SP-SC-2, SP-SC-10, SP-SC-106",
      place: inProject,
    },
    {
      id: "settings-source-control-project-read-only-tooltip",
      rows: "SP-SC-10",
      place: inProject,
      reach: async (window) => {
        await window.getByLabel("Git fetch interval in seconds").hover({ force: true });
        await text(window, "Saved on this machine. Select All projects to change it.").waitFor();
      },
    },
    {
      id: "settings-source-control-project-auto-pull-reset-tooltip",
      rows: "SP-SC-4, SP-SC-11",
      place: inProject,
      reach: (window) => hoverReset(window, "Reset to inherited value"),
    },
    {
      id: "settings-source-control-project-file-problems-banner",
      rows: "SP-SC-125",
      place: `${page}&project=prj_billing`,
      reach: (window) => window.getByRole("alert").waitFor(),
    },
    {
      id: "settings-source-control-narrow",
      rows: "SP-SC-5, SP-SC-18",
      place: page,
      viewport: narrow,
    },
    {
      id: "settings-source-control-narrow-github-details",
      rows: "SP-SC-18, SP-SC-29, SP-SC-37",
      place: page,
      viewport: narrow,
      reach: async (window) => {
        await openGithub(window);
        await text(window, "github.acme.dev").scrollIntoViewIfNeeded();
      },
    },
    {
      id: "settings-source-control-narrow-linear-details",
      rows: "SP-SC-55, SP-SC-58, SP-SC-63",
      place: page,
      viewport: narrow,
      reach: openLinear,
    },
  ],
});
