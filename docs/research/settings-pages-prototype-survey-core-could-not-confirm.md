## Could not confirm

- The default of "Color scheme" and of the theme. The hook `useTheme` holds them, and I did not read it.
- Where the app stores the theme, the color scheme, and the hidden navigation entries. They are not in
  `packages/contracts/src/settings.ts`.
- The content and the words of the theme editor (`ThemeEditorPanel.tsx`, `ThemeCssEditor.tsx`,
  `ThemeColorPicker.tsx`). I did not read them.
- The layout of the dialog "Add a theme", and its community search. I read only its words.
- Which actions each kind of theme card has. I read the action labels, not the conditions
  (`TS:105-460`).
- The names of the five built-in themes. I read only the constant names (`T3_CHAT_THEME`,
  `GROVE_THEME`, `OCEAN_THEME`, `EMBER_THEME`, `IRIS_THEME`).
- The menu of "Thread details" (`ThreadDetailsItemsMenuItems`). I read the item list, not the menu.
- The content of the font previews (`SettingsFontPreviews.tsx`).
- The exact name that the Language select shows for each locale. `nativeLanguageName` builds it.
- The value of `SYSTEM_LANGUAGE`. A comment at `con:635` says "system".
- What these four pages show in the scope of one Project. The row code makes only "Navigation entries"
  inert there. I did not read `SettingsScopeSentence` or the scope navigation.
- The inventory row DI-03 names "open panels when a turn ends". The setting now also opens the
  Subagents tab. No decision row names that part.
