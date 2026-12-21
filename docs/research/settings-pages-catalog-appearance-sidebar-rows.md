# Settings pages catalog: Appearance, sidebar thread rows dialog

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Notes for the reader:

- This file has the dialog that the button "Customize" opens (row "Sidebar thread rows", SP-AP-53 to SP-AP-55 in `settings-pages-catalog-appearance-interface.md`). The numbers SP-AP-64 to SP-AP-69 are not used.
- Short forms. `SR` = t3code `apps/web/src/components/settings/SidebarRowLayoutRow.tsx`. `P:rows` = `settings-prototype-page-appearance-sidebar-rows.tsx`, `P:rows-data` = `…-sidebar-rows-data.ts`, `P:rows-preview` = `…-sidebar-rows-preview.tsx`, in `apps/desktop/src/renderer/src/components/`.
- Terms. A "lane" is one line of the editor: it is one line of a thread row of the sidebar, or the Hidden list. A "chip" is one item that a person moves between lanes. A "spacer" is a chip with no content that takes the free width of its line, and thus pushes the chips after it to the end of the line. A "form" is the way a chip shows (for example "Icon only").
- The layout is one value: for each lane the chips in sequence, the form of each chip, and the row height. In the prototype it is local state of the page: it is lost when the person leaves the page, and the real sidebar does not use it. Setting column: "layout" means this value (t3code key `sidebarRowLayout`, machine).

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                                                | Holds                                    | Rows                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ---------------------- |
| [settings-pages-catalog-appearance-sidebar-rows-sp-ap-70-to-sp-ap-79](./settings-pages-catalog-appearance-sidebar-rows-sp-ap-70-to-sp-ap-79.md)     | Interface › dialog "Sidebar thread rows" | SP-AP-70 to SP-AP-79   |
| [settings-pages-catalog-appearance-sidebar-rows-sp-ap-80-to-sp-ap-95](./settings-pages-catalog-appearance-sidebar-rows-sp-ap-80-to-sp-ap-95.md)     | Interface › dialog "Sidebar thread rows" | SP-AP-80 to SP-AP-95   |
| [settings-pages-catalog-appearance-sidebar-rows-sp-ap-96-to-sp-ap-115](./settings-pages-catalog-appearance-sidebar-rows-sp-ap-96-to-sp-ap-115.md)   | Interface › dialog "Sidebar thread rows" | SP-AP-96 to SP-AP-115  |
| [settings-pages-catalog-appearance-sidebar-rows-sp-ap-116-to-sp-ap-122](./settings-pages-catalog-appearance-sidebar-rows-sp-ap-116-to-sp-ap-122.md) | Interface › dialog "Sidebar thread rows" | SP-AP-116 to SP-AP-122 |
