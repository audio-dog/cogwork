# Settings pages catalog: Chat, Diffs & pull requests

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Notes for the reader:

- Short forms in the Source column. `SP` = t3code `apps/web/src/components/settings/SettingsPanels.tsx`. `P:` = a prototype file in `apps/desktop/src/renderer/src/components/`, without the prefix `settings-prototype-`.
- The two pages have no Project selector. Each setting is for the machine only.
- The shared parts are in the frame catalog (`settings-pages-catalog-frame*.md`): page heading SP-FR-64, no Project picker SP-FR-69, section SP-FR-76, row SP-FR-84 to SP-FR-93, switch SP-FR-97, select SP-FR-98 to SP-FR-100, reset SP-FR-109 to SP-FR-113, read-only state SP-FR-116 and SP-FR-117, "Advanced" fold SP-FR-120 to SP-FR-123, problems SP-FR-131 to SP-FR-146 (display A: banner and row text), search jump SP-FR-58 to SP-FR-63. The build needs SP-FR-207, SP-FR-214 and SP-FR-216 apply here too.
- Settled on 2026-12-18: the words of set A (SP-D15) and problem display A (SP-D16). This file has no row for a rejected variant.
- `{mod}` is "⌘" on macOS and "Ctrl" on each other system.
- State W: the control works, and the prototype keeps the value in its model of `settings.jsonc`. No setting changes the chat or the diff view.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                | Holds                                                                                                                     | Rows                |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| [settings-pages-catalog-chat-diffs-sp-ch-1-to-sp-di-1](./settings-pages-catalog-chat-diffs-sp-ch-1-to-sp-di-1.md)   | Chat; Composer; Follow-ups; Subagents and side chats; Activity; Diffs & pull requests; Diffs                              | SP-CH-1 to SP-DI-1  |
| [settings-pages-catalog-chat-diffs-sp-di-2-to-sp-ch-21](./settings-pages-catalog-chat-diffs-sp-di-2-to-sp-ch-21.md) | Diffs; Pull requests; The build must also make (not in the prototype)                                                     | SP-DI-2 to SP-CH-21 |
| [settings-pages-catalog-chat-diffs-sp-ch-22-to-sp-q4](./settings-pages-catalog-chat-diffs-sp-ch-22-to-sp-q4.md)     | The build must also make (not in the prototype); Different from t3code, on purpose; Left out; Accepted with the prototype | SP-CH-22 to SP-Q4   |
