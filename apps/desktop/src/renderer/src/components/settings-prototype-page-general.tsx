// PROTOTYPE — throwaway (#1739).
import type { ReactNode } from "react";

import { SettingsPageContainer } from "./settings-prototype-layout";
import { generalSections } from "./settings-prototype-page-general-data";
import { SettingsFileRow, SettingsLayoutSection } from "./settings-prototype-row";

const customRowsBySection: Readonly<Partial<Record<string, ReactNode>>> = {
  files: <SettingsFileRow file={{ kind: "machine" }} />,
};

export function GeneralSettingsPage() {
  return (
    <SettingsPageContainer>
      {generalSections.map((section) => (
        <SettingsLayoutSection key={section.id} id={section.id}>
          {customRowsBySection[section.id]}
        </SettingsLayoutSection>
      ))}
    </SettingsPageContainer>
  );
}
