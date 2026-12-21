// PROTOTYPE — throwaway (#1739).
import { SettingsPageContainer } from "./settings-prototype-layout";
import { generalSections } from "./settings-prototype-page-general-data";
import { SettingsFileRow, SettingsLayoutSection } from "./settings-prototype-row";

const customRows = [{ section: "files", row: <SettingsFileRow file={{ kind: "machine" }} /> }];

export function GeneralSettingsPage() {
  return (
    <SettingsPageContainer>
      {generalSections.map((section) => (
        <SettingsLayoutSection key={section.id} id={section.id}>
          {customRows.find((custom) => custom.section === section.id)?.row}
        </SettingsLayoutSection>
      ))}
    </SettingsPageContainer>
  );
}
