### Section: Providers

- Title: "Providers". [S] `SS:1178-1180`, `PSP:1044`.
- Description: none.
- Layout: two columns from a width of 48rem. The left column is the list of instances (17rem). The right column is the editor of the selected instance. Below 48rem the list is above the editor. [S] `PSP:1113-1158`.
- The first row of the list is selected when the page opens with no target. [S] `PSP:824-826`.

Header actions:

| Action                   | Exact words                                                                                                                                                                            | Behaviour                                                                                        | Feature ID    | Answer | Proposal | Source                                                      |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------- | ------ | -------- | ----------------------------------------------------------- |
| Add (icon, in the title) | aria-label and tooltip "Add provider"                                                                                                                                                  | Opens the "Add provider" dialog. Hidden when the page is read-only or a policy allows no driver. | PS-05         | In     | Add      | `PSP:1046-1065`                                             |
| Update all               | "Update all"; busy "Updating…"; tooltip one line for each machine: "{machine}: {provider names}"                                                                                       | Runs the update of each provider that has a one-click update. Hidden when no provider has one.   | PS-07, ST-14a | In     | Add      | `apps/web/src/components/ProviderUpdatesAction.tsx:129-160` |
| Refresh                  | Label is the last check time: "Checked {time} ago", "Checked {time}", or "Checked unavailable". Busy "Refreshing providers". Tooltip and screen-reader text "Refresh provider status". | Checks each provider again, with models and secrets.                                             | PS-01         | In     | Add      | `PSP:1071-1098`, `:189-221`                                 |

Cogwork change: HA-01. "Add provider" becomes "Add account". "Refresh provider status" needs the word "account" or "Harness". Cogwork change: HA-13. The manual check is one of the six times that Cogwork checks an account ("on request").

Toasts of the section:

| Event               | Title                                | Description                                                                 | Source                            |
| ------------------- | ------------------------------------ | --------------------------------------------------------------------------- | --------------------------------- |
| Update failed       | "Could not update {provider}"        | The error message, or "The provider update command could not be started."   | `PSP:724-733`                     |
| Update check failed | "Could not check provider updates"   | One line for each machine: "{label}: {error}" or "{label}: Refresh failed." | `ProviderUpdatesAction.tsx:49-58` |
| Save failed         | "Could not update provider instance" | The error message, or "The settings update failed."                         | `PSP:847-854`                     |
| Delete failed       | "Could not delete provider instance" | The error message, or "The settings update failed."                         | `PSP:907-914`                     |
| Reset failed        | "Could not reset provider instance"  | The error message, or "The settings update failed."                         | `PSP:956-963`                     |

Confirm dialogs (native confirm, destructive):

| Action                     | Exact words                                                                                                                                                         | Source                |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| Delete an instance         | "Remove the {provider} provider instance?" then a new line "Its saved settings, including any custom binary path, will be removed."                                 | `PSP:157`, `:897-899` |
| Reset the default instance | "Reset the {provider} provider to its defaults?" then the same second line. When the reset turns the provider off, the text " It will also be turned off." follows. | `PSP:948-951`         |

## Parts

- [The list of instances (left column)](./settings-pages-prototype-survey-harnesses-tools-keybindings-providers-section-providers-the-list-of-instances-left-column.md)
- [Settings rows: the list and the editor of one instance](./settings-pages-prototype-survey-harnesses-tools-keybindings-providers-section-providers-settings-rows-the-list-and-the-editor-of-one-insta.md)
- [Sign-in (row "Account")](./settings-pages-prototype-survey-harnesses-tools-keybindings-providers-section-providers-sign-in-row-account.md)
- [Install (row "Runtime" in the section "Setup")](./settings-pages-prototype-survey-harnesses-tools-keybindings-providers-section-providers-install-row-runtime-in-the-section-setup.md)
- [Models (section "Models")](./settings-pages-prototype-survey-harnesses-tools-keybindings-providers-section-providers-models-section-models.md)
- [Dialog: "Add provider"](./settings-pages-prototype-survey-harnesses-tools-keybindings-providers-section-providers-dialog-add-provider.md)
