// PROTOTYPE — throwaway (#1739).
import { SettingsPageContainer } from "./settings-prototype-layout";
import { InterfaceSection } from "./settings-prototype-page-appearance-interface";
import { ColorsAndThemesSection } from "./settings-prototype-page-appearance-themes";
import { TypographySection } from "./settings-prototype-page-appearance-typography";

export function AppearanceSettingsPage() {
  return (
    <SettingsPageContainer>
      <ColorsAndThemesSection />
      <InterfaceSection />
      <TypographySection />
    </SettingsPageContainer>
  );
}
