# Settings pages catalog: Chat, Diffs & pull requests: part 3 of 3

Part of [Settings pages catalog: Chat, Diffs & pull requests](./settings-pages-catalog-chat-diffs.md).

## The build must also make (not in the prototype)

| ID       | What                                                                                                                                                                                      | Why it is not in the prototype                                        | Source                                                      |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------- |
| SP-CH-22 | The platform test for `{mod}`. The prototype reads `navigator.platform` ("Mac" at the start gives "⌘"). The build uses the platform fact of the app.                                      | Throwaway code.                                                       | `P:page-chat-data.ts`                                       |
| SP-DI-15 | The feature row DI-03 names "open panels when a turn ends". The setting SP-DI-10 also opens the Subagents panel. No feature decision names that part: the spec must name it.              | A gap of the feature list, from the survey ("Could not confirm").     | `settings-pages-prototype-survey-core-could-not-confirm.md` |
| SP-DI-16 | The option "Red & green" has " (default)" in the list only. The build takes the mark from the default of the definition, as the selects of Appearance do (SP-AP-32), not from fixed text. | Fixed text in `P:page-diffs.tsx`.                                     | `SP:1674`                                                   |
| SP-DI-12 | Color tokens for the addition color and the deletion color of the two schemes. The dots of "Diff colors" must use these tokens, so that they show the colors that the diff view uses.     | Cogwork has no such tokens. The prototype uses fixed Tailwind colors. | `SP:1697-1707`                                              |

## Different from t3code, on purpose

| ID       | What                                                                                                                                                                         | Reason                                                       |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| SP-CH-18 | "Open subagents and side chats in" does not have the words "or a thread on a linked environment".                                                                            | Linked environments are RM-06, Out.                          |
| SP-CH-19 | The Chat page has no section "Screen reader".                                                                                                                                | Its two rows are Later. See "Left out".                      |
| SP-DI-13 | "Default diff file state" does not have the words "or a pull request's Code tab".                                                                                            | The pull request review is SC-04, Out.                       |
| SP-DI-14 | The section "Pull requests" has one row.                                                                                                                                     | "Open pull requests in T3 Code" is rejected. See "Left out". |
| SP-CH-20 | On the two pages: the reset button of a row shows when the file holds the key; no source mark; no line "Applying settings for"; the page starts with its title as a heading. | SP-GE-51 to SP-GE-54.                                        |

## Left out

| Row of t3code                                                                                                  | Answer (Defer / Reject) | Reason or feature ID |
| -------------------------------------------------------------------------------------------------------------- | ----------------------- | -------------------- |
| Chat › Screen reader › Screen reader announcements (select "Status only", "Status and messages", "Everything") | Defer                   | ST-20, Later         |
| Chat › Screen reader › Screen reader window title (switch)                                                     | Defer                   | ST-20, Later         |
| Diffs & pull requests › Pull requests › Open pull requests in T3 Code (switch)                                 | Reject                  | SC-14, Out           |

## Accepted with the prototype

| ID             | Question                                                                                                           | Answer (what the prototype does)                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| SP-Q103        | Does the section "Pull requests" keep its title? It has one row, and that row is also about subagents and changes. | Yes. The title is "Pull requests".                                                            |
| SP-Q10, SP-Q11 | Questions about the source mark.                                                                                   | Gone: SP-D1.                                                                                  |
| SP-D15 (SP-Q1) | Which words does Settings use?                                                                                     | Set A. On these pages: tooltip "Reset to default", aria label "Reset {row title} to default". |
| SP-D16 (SP-Q2) | How does Settings show a problem of a Settings file?                                                               | Display A: the banner SP-FR-144 and the row text SP-FR-146.                                   |
| SP-Q4          | Do these pages hide the Project picker?                                                                            | Yes (SP-FR-69).                                                                               |
