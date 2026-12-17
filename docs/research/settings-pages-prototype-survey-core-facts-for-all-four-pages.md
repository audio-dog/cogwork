## Facts for all four pages

- **Project override:** no row on these pages can have a Project override. Each key is in
  `ClientSettingsSchema` (`con:433-654`). No key is in `PROJECT_SCOPED_SERVER_SETTING_KEYS`
  (`con:1249-1279`). No key is in `PROJECT_FILE_BACKED_SETTINGS`
  (`packages/contracts/src/t3ProjectFile.ts:159-162`).
- **Reset button:** each row shows a small undo button when its value is not the default. The tooltip is
  "Reset to default" (`settingsLayout.tsx:652`). Each row gives the button its own `aria-label`.
- **"Advanced" fold:** a line with a chevron and the word "Advanced" at the end of a section. It is
  closed by default. A search jump to a row in it opens it (`AdvancedSettings.tsx:13-43`).
- **Page top:** each page shows `SettingsScopeSentence` above the first section
  (`settingsLayout.tsx:696`). I did not read that component.
- **Proposal words:** Add = In. Defer = Later. Reject = Never or Out (map).

