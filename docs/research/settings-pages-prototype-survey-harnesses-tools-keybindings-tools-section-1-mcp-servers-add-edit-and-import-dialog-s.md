#### Add, edit and import dialog [S]

One dialog has three modes. `Dialog:36-39`

| Mode   | Title                      | Description                                                                | Submit button |
| ------ | -------------------------- | -------------------------------------------------------------------------- | ------------- |
| add    | "Add an MCP server"        | "Every agent in this environment gets it."                                 | "Add server"  |
| edit   | "Edit ${server}"           | "Every agent in this environment gets it."                                 | "Save"        |
| import | "Add ${server} to T3 Code" | "Every agent gets it from T3 Code. The agent's own config stays as it is." | "Add server"  |

Source: `Dialog:170-183`, `Dialog:421-423`.

- The second footer button is "Cancel". `Dialog:418-420`
- The submit button is disabled while the save runs, and when the server no longer exists. `Dialog:421`
- The fields and their order are in the settings table above: Name; the toggle "Command" / "URL" (add mode only); "URL" or "Command" with "Arguments, one per line"; "Headers" or "Environment variables"; "Client registration" (URL only).
- In edit and import mode the kind cannot change. `Dialog:205`
- Variable row: the name input has the placeholder "API_KEY" (Command) or "Authorization" (URL). The aria-label is "Variable name" or "Header name". `Dialog:504-515`
- Variable row: the value input has the placeholder "Value". For a saved secret that is not replaced, the placeholder is "Saved. Type to replace it." The input is a password input while "Secret" is on. `Dialog:516-531`
- Variable row: the value aria-label is "Value of ${name}" or "Value of header ${name}". `Dialog:524-528`
- Variable row: a remove button with an X icon. The aria-label is "Remove variable" or "Remove header". `Dialog:541-549`
- Import mode: the name is a suggestion from the name of the agent. The rule: lower case, each other character becomes "-", a maximum of 48 characters, and "-2", "-3" and so on when the name is taken. `Tools:1003`, `con/agentTools:271-292`
- Import mode: a written value of a variable or header does not come along. The value is empty and "Secret" is on. A `${NAME}` reference comes along. [S] `con/agentTools:247-262` [D] `docs/user/tools.md:12-13`
- Import mode, when the agent config has settings that T3 Code does not keep: the line "T3 Code doesn't keep these settings: ${settings}." The settings are joined with ", ". `Dialog:400-404`
- A value that is marked "Secret" goes to the secret store, not to `settings.json`. [D] `docs/user/tools.md:5-6`
- The save keeps the on and off value of an edited server. A new server is on. `form.logic:225`
- When the URL of an edited server changes, the dialog signs out of the server before the save. `Dialog:139-145`

Validation messages. Each shows below its field after the first submit. Only the first problem shows. [S] `Dialog:447-484`, `form.logic:122-162`

| Field                  | Condition                                                                                              | Message                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| Name                   | does not match `^[a-z][a-z0-9_-]*$`, is longer than 48 characters, or is `t3-code` or `t3-code-direct` | "Use lowercase letters, digits, - and _, starting with a letter." |
| Name                   | a different server has the name                                                                        | "T3 Code already has a server with this name."                    |
| Command                | empty                                                                                                  | "Enter the command that starts the server."                       |
| URL                    | empty                                                                                                  | "Enter the server's URL."                                         |
| URL                    | not an http or https URL                                                                               | "Enter an http:// or https:// URL."                               |
| Client ID              | empty in Manual                                                                                        | "Enter the client ID you registered."                             |
| Issuer, Token endpoint | not empty and not an http or https URL                                                                 | "Enter an http:// or https:// URL."                               |
| Variable or header     | the name is empty or has a space, "=" or ":"                                                           | "Give it a name without spaces."                                  |
| Variable or header     | the name is used two times (headers ignore case)                                                       | "This name is already used above."                                |
| Variable or header     | "Secret" is on, the value is empty, and no saved value exists                                          | "Enter a value, or remove it."                                    |

Error states of the dialog. [S]

- The save fails: the error text of the server shows in red above the footer. The dialog stays open. `Dialog:154-157`, `Dialog:410-414`
- The server is removed by a different client or an agent while the edit dialog is open: "This MCP server no longer exists." The submit button is disabled. `Dialog:117-120`, `Dialog:405-409`

Toasts of the dialog: "Added ${server}" (add and import), "Saved ${server}" (edit). [S] `Dialog:160-163`
