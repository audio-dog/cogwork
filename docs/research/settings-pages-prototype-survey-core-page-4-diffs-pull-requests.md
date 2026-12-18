## Page 4: Diffs & pull requests

Route: `apps/web/src/routes/_chat.settings.diffs.tsx`. Panel: `DiffsSettingsPanel` (`SP:1727`). The navigation label is "Diffs & pull requests" (`settingsSearch.ts:110`).

### Section 4.1: Diffs

| Row title (exact t3code words) | Description (exact words) | Control (kind; options with their labels; default) | t3code setting key | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Diff layout | "Show diffs stacked or side by side. The toggle in the diff toolbar changes this too." | Select. "Stacked", "Split" (`SP:170-173`). Default: Stacked (`con:90`). | `diffLayout` | no | DI-03 | In | Add | `SP:1737` |
| Hide whitespace changes | "Set whether the diff panel ignores whitespace-only edits by default." | Switch. Default: on (`con:508`). | `diffIgnoreWhitespace` | no | DI-03 | In | Add | `SP:1771` |
| Default diff file state | "Start with files expanded or collapsed when opening diffs or a pull request's Code tab." | Select. "Expanded", "Collapsed". Default: Collapsed (`con:507`). | `diffFilesCollapsed` | no | DI-03 | In | Add | `SP:1796` |
| Diff colors | "Choose colors for additions and deletions, including change counts." | Select with two color dots before the value. "Red & green (default)", "Blue & orange". The closed select shows "Red & green". Default: Red & green (`con:438-440`). | `diffColorScheme` | no | DI-03 | In | Add | `SP:1674` |

- Section title: "Diffs" (`SP:1736`). No section description. No header action.
- The description of "Default diff file state" names "a pull request's Code tab". That tab is part of the pull request review, SC-04, Out (map). The Cogwork text must not have those words.
- The two dots of "Diff colors" use the deletion color and the addition color. Their order turns for "Blue & orange" (`SP:1697-1707`).

### Section 4.2: Pull requests

| Row title (exact t3code words) | Description (exact words) | Control (kind; options with their labels; default) | t3code setting key | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Open subagents, pull requests, and changes panels proactively | "Open active subagents and linked pull requests first. Otherwise, open Changes for edits to at least 3 files or 50 lines." | Switch. Default: off (`con:565`). | `proactivePanelsEnabled` | no | DI-03 | In | Add | `SP:1844` |
| Open pull requests in T3 Code | "Clicking a pull request link opens it in T3 Code. Turn off to open pull request links like any other link, on your git host." | Switch. Default: on (`con:553`). | `pullRequestLinksOpenInApp` | no | SC-14 | Out (map) | Reject | `IntegrationsSettings.tsx:840` |

- Section title: "Pull requests" (`SP:1843`). No section description. No header action.
- With "Open pull requests in T3 Code" rejected, the section has one row, and that row is not only about pull requests.
