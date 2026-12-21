## Page 5: Secrets (`/settings/secrets`)

Panel: `SecretsSettingsPanel`, `S/SecretsSettings.tsx:38-285`. The page shows in the navigation only when the server of an environment has secret providers on. Without them, the route goes to `/settings/general` (`apps/web/src/routes/_chat.settings.secrets.tsx:11-19`).

### Section "Secret providers"

| Row title                                                        | Description                                                                                                         | Control                      | t3code setting key        | Project can override | Feature ID   | Answer | Proposal | Source                                                |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ------------------------- | -------------------- | ------------ | ------ | -------- | ----------------------------------------------------- |
| No secret providers configured.                                  | Add a 1Password account, then pick it as the source of a provider variable.                                         | none                         | `secretProviders` (empty) | no                   | SE-02        | Later  | Defer    | `S/SecretsSettings.tsx:126-129`, `K/settings.ts:1707` |
| (one for each provider) the 1Password icon and `${config.label}` | `${kind.name} ·` then the account, hidden until a click. For an unknown kind: "Unsupported provider (${{ kind }})". | Buttons "Edit" and "Remove". | `secretProviders[id]`     | no                   | SE-02, SE-03 | Later  | Defer    | `S/SecretsSettings.tsx:136-200`                       |

- Header action: an outline button "Add provider" with a plus icon.
- Text when a Project is selected: "Environment-wide setting. Select an environment to change it."
- Other states: "Update T3 Code on ${label} to manage its secret providers.", "Connect an environment to manage the secret providers its provider variables read from."
- Dialog (`S/SecretProviderDialog.tsx:26-167`): title "Add a 1Password provider" or "Edit ${{ label }}". Description: "Provider variables on ${environmentLabel} can read values from it by name. Values are read with the op CLI on that server when a provider starts." Field "Name", placeholder "Personal". Field "Account", placeholder `my.1password.com`, with the help line "The account shorthand, sign-in address without https://, or ID that op account list shows." Buttons "Cancel", and "Add provider" or "Save changes". Validation: "Enter a name.", "Enter the 1Password account.", "A secret provider with this name exists."
- Remove confirmation: title "Remove ${label}?". Text "Nothing reads from ${label}. The secrets themselves are untouched." or "These read from ${label} and will be unset. The secrets themselves are untouched." with a list of the uses. Buttons "Cancel", "Remove provider".
- The whole page serves SE-02, SE-03 and SE-06, which are Later. The In rows SE-01, SE-04 and SE-05 have no row on this page.

---
