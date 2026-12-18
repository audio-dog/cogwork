# Settings pages catalog: Tools, server dialog, validation and save

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Part of [Tools](./settings-pages-catalog-tools.md). That file says how to read the rows. The fields and the buttons of the dialog are in [Server dialog](./settings-pages-catalog-tools-server-dialog.md) (SP-TO-46 to SP-TO-74).

The checks run in this order, and only the first problem shows: the name (SP-TO-76, SP-TO-77), the command (SP-TO-78), the URL (SP-TO-79, SP-TO-80), the client ID (SP-TO-81), the issuer (SP-TO-82), the token endpoint (SP-TO-83), then each variable row from the top (SP-TO-84, SP-TO-85, SP-TO-86).

## Tools

### Dialog: validation

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-TO-75 | How a problem shows | One message of SP-TO-76 to SP-TO-86 | No message shows before the first submit. After a submit with a problem, the dialog stays open and shows one message: the first problem in the order of the rows below. The message is 12 px, red, below its field (for a variable: below its row), and a screen reader reads it at once (role "alert"). The field has the invalid look. After the first submit the check runs at each change: the message goes when the problem goes, and the next problem then shows. | not a setting | MS-07 | `settings/McpServerDialog.tsx:447-484`; `settings/mcpServerForm.logic.ts:122-162` (`tools-form.ts` `draftChecks`, `tools-dialog.tsx` `ProblemText`) | W |
| SP-TO-76 | Message, field "Name" | "Use lowercase letters, digits, - and _, starting with a letter." | The name does not match `^[a-z][a-z0-9_-]*$`, or is empty, or is longer than 48 characters, or is a reserved name: `cogwork`, `cogwork-direct`. The reserved names are for the server of the own Tools of Cogwork (MS-04, SP-TO-147). | not a setting | MS-07, MS-04 | `settings/mcpServerForm.logic.ts` (`tools-form.ts`, `tools-model.ts` `reservedMcpServerNames`) | W |
| SP-TO-77 | Message, field "Name" | "Cogwork already has a server with this name." | A different server has the name. In edit mode the own name of the server is permitted. | not a setting | MS-07 | the same | W |
| SP-TO-78 | Message, field "Command" | "Enter the command that starts the server." | Command server, and the field is empty or has only spaces. | not a setting | MS-07 | the same | W |
| SP-TO-79 | Message, field "URL" | "Enter the server's URL." | URL server, and the field is empty or has only spaces. | not a setting | MS-07 | the same | W |
| SP-TO-80 | Message, field "URL" | "Enter an http:// or https:// URL." | URL server, and the text is not an `http` or `https` URL and does not start with a reference. The reference forms: `${NAME}`, `${env:NAME}`, `${NAME:-default}`. | not a setting | MS-07 | the same (`tools-form.ts` `startsWithReference`) | W |
| SP-TO-81 | Message, field "Client ID" | "Enter the client ID you registered." | URL server with "Manual", and the field is empty. | not a setting | MS-07 | the same | W |
| SP-TO-82 | Message, field "Issuer, if not the server's own" | "Enter an http:// or https:// URL." | URL server with "Manual", and the field has a text that is not an `http` or `https` URL. An empty field is good. | not a setting | MS-07 | the same | W |
| SP-TO-83 | Message, field "Token endpoint, if not on the issuer's address" | "Enter an http:// or https:// URL." | The same rule as SP-TO-82. | not a setting | MS-07 | the same | W |
| SP-TO-84 | Message, variable row | "Give it a name without spaces." | The name is empty, or has a space, "=" or ":". The rows are checked from the top; the first row with a problem gets the message. | not a setting | MS-07 | the same (`tools-form.ts` `variableReasons`) | W |
| SP-TO-85 | Message, variable row | "This name is already used above." | A row above has the same name. Header names compare with no regard to upper and lower case. Environment variable names compare exactly. | not a setting | MS-07 | the same | W |
| SP-TO-86 | Message, variable row | "Enter a value, or remove it." | "Secret" is on, the value is empty, and the row has no saved value. A row with "Secret" off can have an empty value. | not a setting | MS-07 | the same | W |

### Dialog: what a save does

| ID | Item | Words | Behaviour and states | Setting | Serves | Source | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-TO-87 | Save in add and import mode | none | The server goes into the list with its name, kind, address or command, arguments, variables and client. Spaces at the ends of the name, the command, the URL, a variable name and the client fields go. A secret value is not kept with the server: only the fact that it is saved. A value with "Secret" off is kept as typed. The client is kept only for "Manual" with a client ID. The new server is on. The row shows at its place in the order (SP-TO-13) at once. A URL server with a manual client goes to "Needs sign-in"; each other new server goes to "Other servers". No toast shows. In import mode the row of "Found in your agents" then shows "Added" when the rule SP-TO-104 is true. | The server list (in t3code: `mcpServers.<name>`), machine | MS-07, MS-08 | `settings/mcpServerForm.logic.ts:225`; `settings/McpServerDialog.tsx:139-163` (`tools-form.ts` `serverOf`, `tools.tsx` `save`) | W (page state; the sign-in state is a fixture rule) |
| SP-TO-88 | Save in edit mode | none | The saved server replaces the server with the same name. The on and off value at each level stays. The sign-in state of the row stays as it was. A variable row with a kept secret keeps its secret. A row that a person removed goes, with its secret. | the same | MS-07 | the same | W (page state) |
