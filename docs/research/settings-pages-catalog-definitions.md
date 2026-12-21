# Settings pages catalog: definitions

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This is the table of each **Setting definition** of the prototype: 92 definitions, each with a different key. A Setting definition is the one description of a setting (ADR 0062). A script made the table from the code (`settingDefinitions` in `settings-prototype-definitions.ts`). No row is written by hand. The second file, `settings-pages-catalog-definitions-2.md`, has the pages Projects, Source control & issues and Worktrees, the script, and the settings that the pages hold outside this table.

- **Control.** A select lists each option as `value` "label". "(icon)" and "(description)" mean that the option has one. The frame catalog (`settings-pages-catalog-frame-rows.md`) gives the behaviour of each control kind. A page can show a definition with a different control (a slider, a font picker, the model picker): the catalog of the page says so.
- **Default.** The value as JSON.
- **Scope.** `machine`: only the machine Settings file holds the key, and a Project cannot override it. `machine+Project`: a person can set a value for a Project in the app, but the Project file cannot hold the key. `machine+Project+Project file`: the Project file can hold it too.
- The pages Keybindings, Tools, About and Archive have no Setting definition.
- The keys `harnesses.accounts.<accountId>.enabled` and `repository.<path>.ignored` have the identity of a thing in the key. The prototype makes one definition for each fixture account and each fixture repository.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                | Holds                                                                                           | Rows |
| --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ---- |
| [settings-pages-catalog-definitions-general-11](./settings-pages-catalog-definitions-general-11.md) | General (11); Appearance (19); Chat (6); Diffs & pull requests (5); Harnesses (6); Threads (19) | —    |
| [settings-pages-catalog-definitions-threads-19](./settings-pages-catalog-definitions-threads-19.md) | Threads (19)                                                                                    | —    |
