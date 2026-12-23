# Themes, fonts and the display options of Settings

This area holds the look of the app and the settings for it. Most of the features are on the page
Appearance of Settings: the color scheme and the themes, the section "Interface", and the section
"Typography". One feature is on the page Chat, and one is on the page Threads. The daemon holds the
themes, so an agent can change the look of the app too. The theme editor and the dialog "Add a theme" have
no UI prototype, so their lines come from the UI of t3code. Each setting of the pages Appearance and Chat
is for the machine.

## Themes and the color scheme

A person selects light, dark or the setting of the system, and a theme for each mode. The page Appearance and the command palette have the choice.

<!-- decisions:features ST-06 -->
<!-- decisions:end -->

## The theme editor, and the import of a theme

A person makes a theme, changes it, exports it, removes it, and adds one from a file or from the search of community themes.

<!-- decisions:features ST-07 -->
<!-- decisions:end -->

## Themes in the daemon, and the agent that changes the look

The daemon holds the selected theme and the custom themes. An agent reads and changes them with a Cogwork Tool.

<!-- decisions:features ST-08 -->
<!-- decisions:end -->

## Fonts

A person selects the font and the size for the interface, the prompt, the code and the terminal.

<!-- decisions:features ST-09 -->
<!-- decisions:end -->

## Display options

These options select what the thread details card shows, if math shows as formulas, how fast panels move, and if the branch controls stay below the composer.

<!-- decisions:features ST-11 -->
<!-- decisions:end -->

## Interface options

These options change the contrast, the glass surfaces, the width of an HTML preview and the smoothing of text.

<!-- decisions:features ST-26 -->
<!-- decisions:end -->

## Chat options

This option of the page Chat selects where a Subagent or a side chat opens.

<!-- decisions:features ST-12 -->
<!-- decisions:end -->

## Response streaming

This option of the page Threads selects when the text of a reply shows: by paragraph, or at the end of the turn.

<!-- decisions:features ST-28 -->
<!-- decisions:end -->

## Not in this version

<!-- decisions:out-of-scope ST-10, ST-20 -->
<!-- decisions:end -->
