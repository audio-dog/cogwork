# Settings pages catalog: Source control & issues, issue trackers

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Part of [Source control & issues](./settings-pages-catalog-source-control.md). That file says how to read the rows.

Terms. "Issue tracker": a service that holds issues, here Linear. "Team": the Linear unit that owns issues; it has a name and a short key, such as "Engineering" and "ENG". "Bind": to connect a Project to one team or more. "Credential store": the place where Cogwork keeps secrets (SE-05).

No value in this section is a setting in the Settings file. The key is a secret. A binding is a record of the Project. A Project selection at the top of the page changes nothing here: the section always lists each Project.

The Linear row has three connection states. The prototype starts in "connected", with the Project "cogwork" bound to "Engineering".

| State        | How to reach it in the prototype          | Dot   | Text after the label | Badge                 | Summary  | Rows in the details                               |
| ------------ | ----------------------------------------- | ----- | -------------------- | --------------------- | -------- | ------------------------------------------------- |
| disconnected | Click the disconnect button               | grey  | none                 | none                  | SP-SC-48 | the key row                                       |
| connected    | Type a key and leave the field            | green | the workspace name   | none                  | SP-SC-47 | the key row, "Projects", one row for each Project |
| rejected     | Type the key `rejected` (a fixture trick) | grey  | none                 | "Credential rejected" | SP-SC-49 | the key row                                       |

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                                                        | Holds          | Rows                 |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | -------------------- |
| [settings-pages-catalog-source-control-issue-trackers-sp-sc-43-to-sp-sc-54](./settings-pages-catalog-source-control-issue-trackers-sp-sc-43-to-sp-sc-54.md) | Issue trackers | SP-SC-43 to SP-SC-54 |
| [settings-pages-catalog-source-control-issue-trackers-sp-sc-55-to-sp-sc-60](./settings-pages-catalog-source-control-issue-trackers-sp-sc-55-to-sp-sc-60.md) | Issue trackers | SP-SC-55 to SP-SC-60 |
