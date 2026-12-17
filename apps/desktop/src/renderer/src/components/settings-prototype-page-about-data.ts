// PROTOTYPE — throwaway (#1739).
import type { SettingDefinition } from "./settings-prototype-definitions";
import type { SettingsSectionLayout } from "./settings-prototype-pages";

export const versionTargetId = "app-version";
export const cliCommandTargetId = "cli-command";
export const welcomePageTargetId = "welcome-page";

export const aboutSections: ReadonlyArray<SettingsSectionLayout> = [
  {
    id: "about",
    title: "App",
    customTargets: [
      { id: versionTargetId, title: "Version", searchTerms: "about release" },
      {
        id: cliCommandTargetId,
        title: "cogwork command",
        searchTerms: "cli terminal shell path install command line",
      },
      {
        id: welcomePageTargetId,
        title: "Welcome page",
        searchTerms: "onboarding setup first run getting started agents import projects",
      },
    ],
  },
];

export const aboutDefinitions: ReadonlyArray<SettingDefinition> = [];
