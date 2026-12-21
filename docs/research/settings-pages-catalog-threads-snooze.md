# Settings pages catalog: Threads, the section "Snooze"

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The other sections of the page are in `settings-pages-catalog-threads.md`. That file explains the columns. Rows of the audit for this section (SP-TH-124 to SP-TH-127, SP-TH-131, SP-TH-133 to SP-TH-135) are in `settings-pages-catalog-threads-audit-additions.md`.

To snooze a thread is to hide it from the sidebar until a time. A snooze menu (in the sidebar and in a thread) offers the options that a person sets here.

Source of each row, unless the row says a different one: `S/SnoozePresetsSettings.tsx:150-511` and `S/SnoozePresetsSettings.logic.ts` of t3code (`S/` = `.repos/t3code/apps/web/src/components/settings/`). Prototype files: `settings-prototype-page-threads-snooze.tsx` (`snooze`) and `settings-prototype-page-threads-snooze-data.ts` (`snooze-data`).

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                          | Holds  | Rows                 |
| ----------------------------------------------------------------------------------------------------------------------------- | ------ | -------------------- |
| [settings-pages-catalog-threads-snooze-sp-th-37-to-sp-th-46](./settings-pages-catalog-threads-snooze-sp-th-37-to-sp-th-46.md) | Snooze | SP-TH-37 to SP-TH-46 |
| [settings-pages-catalog-threads-snooze-sp-th-47-to-sp-th-57](./settings-pages-catalog-threads-snooze-sp-th-47-to-sp-th-57.md) | Snooze | SP-TH-47 to SP-TH-57 |
