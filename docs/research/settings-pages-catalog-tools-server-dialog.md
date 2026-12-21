# Settings pages catalog: Tools, server dialog

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Part of [Tools](./settings-pages-catalog-tools.md). That file says how to read the rows. The validation messages and the effect of a save are in [Server dialog, validation and save](./settings-pages-catalog-tools-server-dialog-validation.md) (SP-TO-75 to SP-TO-88).

One dialog has three modes. "Add" opens from the button "Add server" (SP-TO-4). "Edit" opens from the menu item "Edit" (SP-TO-38). "Import" opens from the button "Add" of a row of "Found in your agents" (SP-TO-101). The dialog opens only at the machine level.

Terms. "Variable": one name and value pair. A command server gets its variables as environment variables. A URL server gets them as HTTP headers. "Secret": a value that Cogwork keeps in the Credential store and never shows again. "Reference": the text `${NAME}` in a value; Cogwork reads the value from the environment variable `NAME` of this machine. "Client registration": how Cogwork gets an OAuth client for a URL server. "Draft": the content of the form before a save.

Order of the form, from the top: Name; the toggle "Command / URL" (add mode only); "URL", or "Command" and "Arguments, one per line"; the variables list; "Client registration" (URL servers only); the line of settings that Cogwork does not keep (import mode only).

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                                    | Holds                                 | Rows                 |
| --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | -------------------- |
| [settings-pages-catalog-tools-server-dialog-sp-to-46-to-sp-to-62](./settings-pages-catalog-tools-server-dialog-sp-to-46-to-sp-to-62.md) | Dialog: add, edit and import a server | SP-TO-46 to SP-TO-62 |
| [settings-pages-catalog-tools-server-dialog-sp-to-63-to-sp-to-74](./settings-pages-catalog-tools-server-dialog-sp-to-63-to-sp-to-74.md) | Dialog: add, edit and import a server | SP-TO-63 to SP-TO-74 |
