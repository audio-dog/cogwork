# Settings pages catalog: Appearance

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

The item rows of the page are in four files:

| File                                                 | Section                                                                                                 | IDs                               |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `settings-pages-catalog-appearance-themes.md`        | Colors & themes                                                                                         | SP-AP-1 to SP-AP-24               |
| `settings-pages-catalog-appearance-interface.md`     | Interface                                                                                               | SP-AP-25 to SP-AP-63              |
| `settings-pages-catalog-appearance-sidebar-rows.md`  | Interface › dialog "Sidebar thread rows"                                                                | SP-AP-70 to SP-AP-122             |
| `settings-pages-catalog-appearance-typography.md`    | Typography                                                                                              | SP-AP-123 to SP-AP-155            |
| `settings-pages-catalog-appearance-decisions.md`     | The tables "Different from t3code, on purpose", "Left out", "Accepted with the prototype", "Still open" | SP-AP-184 to SP-AP-197, SP-AP-237 |
| `settings-pages-catalog-appearance-custom-themes.md` | Build needs: the theme editor (ST-08), the dialog "Add a theme" (ST-07), the cards of custom themes     | SP-AP-198 to SP-AP-229            |

The numbers SP-AP-64 to SP-AP-69 and SP-AP-156 to SP-AP-159 are not used. Paths without a folder are in t3code `apps/web/src/components/`. The shared parts are in the frame catalog (`settings-pages-catalog-frame*.md`): page heading SP-FR-64, no Project picker SP-FR-69, section SP-FR-76, row SP-FR-84 to SP-FR-93, switch SP-FR-97, select SP-FR-98 to SP-FR-100, reset SP-FR-109 to SP-FR-114, read-only state SP-FR-116 to SP-FR-118, "Advanced" fold SP-FR-120 to SP-FR-123, problems SP-FR-131 to SP-FR-146, search jump SP-FR-58 to SP-FR-63. The needs SP-FR-207 (a file that changes on disk), SP-FR-214 (a write that fails) and SP-FR-216 (loading) apply to this page too. The rows SP-AP-230 to SP-AP-237 come from the audit of 2026-12-18. This part has no row for a rejected variant (word sets B and C, problem displays B and C).

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                      | Holds                                           | Rows                   |
| ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ---------------------- |
| [settings-pages-catalog-appearance-sp-ap-160-to-sp-ap-175](./settings-pages-catalog-appearance-sp-ap-160-to-sp-ap-175.md) | The build must also make (not in the prototype) | SP-AP-160 to SP-AP-175 |
| [settings-pages-catalog-appearance-sp-ap-176-to-sp-ap-236](./settings-pages-catalog-appearance-sp-ap-176-to-sp-ap-236.md) | The build must also make (not in the prototype) | SP-AP-176 to SP-AP-236 |
