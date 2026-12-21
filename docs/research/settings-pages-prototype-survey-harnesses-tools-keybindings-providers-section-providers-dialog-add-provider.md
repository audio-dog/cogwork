#### Dialog: "Add provider"

- Title: "Add provider". Description: "Add an account or configure a provider on {environment}." [S] `APD:463-469`.
- Steps (wizard header): "Provider", "Identity", "Config". [S] `AddProviderInstanceDialog.logic.ts:10-17`. Each done step shows a summary: the driver label, then the label of the instance. [S] `APD:264`.
- A click on a later step is blocked when the instance id is not valid. [S] `AddProviderInstanceDialog.logic.ts:98-106`.

Step 1, "Provider". [S] `APD:503-527`.

| Part                  | Exact words                                                                                                                                                             | Answer                                             | Proposal                    | Source                                              |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | --------------------------- | --------------------------------------------------- |
| Heading               | "Provider"                                                                                                                                                              | In                                                 | Add                         | `APD:505`                                           |
| Option grid           | One radio card for each featured driver: "Codex", "Claude", "Grok Build", "OpenCode", "Antigravity", "Muse Code", "Pi" (registry order)                                 | In for the three; Later for the others (R4, PS-09) | Add three; Defer the others | `APD:72-76`, `:507-513`; `providerClients.ts:50-79` |
| Note                  | "We do not recommend managing multiple {Codex or Claude} accounts in T3 Code. More info" (link to the FAQ)                                                              | —                                                  | Reject                      | `MultipleAccountsNote.tsx:38-47`                    |
| Link button           | "Connect a ChatGPT account instead" (Codex only)                                                                                                                        | Later (PS-03b)                                     | Defer                       | `APD:515-526`                                       |
| Fold                  | "Show more" / "Show less". It holds the other drivers ("fx", "Kiro" with the badge "Early Access"), the divider "Or choose from ACP Registry", and the registry search. | Later (PS-08, PS-09)                               | Defer                       | `APD:529-623`                                       |
| Footer, Codex         | "Cancel", "Configure manually", "Sign in to Codex" (busy "Adding...")                                                                                                   | In                                                 | Add                         | `APD:782-796`                                       |
| Footer, other drivers | "Cancel", "Next"                                                                                                                                                        | In                                                 | Add                         | `APD:797-804`                                       |

- The note shows only when the environment already has a signed-in account of the same driver. [S] `MultipleAccountsNote.tsx:27-32`.
- Cogwork change: D5, HA-01. Many accounts for one Harness are In. So the note is rejected.
- "Sign in to Codex" creates the instance with the default identity and goes to the sign-in step. [S] `APD:387-434`, `:789-795`.
- Could not confirm the full list of featured drivers by run. The list above comes from the `featured` flags. [S] `packages/provider-{fx,kiro}/src/client.ts`.

Step 2, "Identity". [S] `APD:662-744`.

| #   | Row title (exact t3code words) | Description (exact words)              | Control (kind; options with their labels; default)                                                              | t3code setting key                   | Project can override (yes/no) | Feature ID   | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line)        |
| --- | ------------------------------ | -------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------ | ----------------------------- | ------------ | --------------------------- | --------------------------- | ------------------------- |
| 27  | "Label"                        | "Shown in the provider list."          | Text input. Placeholder "e.g. Work". Default: the driver label.                                                 | `providerInstances.{id}.displayName` | no                            | PS-05, PS-06 | In                          | Add                         | `APD:666-689`, `:223-227` |
| 28  | "Instance ID"                  | "Letters, digits, '-', or '_'."        | Text input. Placeholder "{driver}_work". Default: an id from the driver and the label, made free of a conflict. | the key of `providerInstances`       | no                            | PS-05        | In                          | Add                         | `APD:690-731`, `:229-239` |
| 29  | "Accent color"                 | "Optional marker shown in the picker." | Colour picker (same as row 5). Default none.                                                                    | `providerInstances.{id}.accentColor` | no                            | PS-06        | In                          | Add                         | `APD:732-743`             |

- Errors of "Instance ID": "Instance ID is required.", "Instance ID must be 64 characters or fewer.", "Instance ID must start with a letter and use only letters, digits, '-', or '_'.", "An instance named '{id}' already exists." [S] `APD:78-92`.
- The ids `codex` and `claudeAgent` are always reserved. [S] `APD:205-211`.
- Enter in an input goes to the next step. [S] `APD:442-448`.
- Cogwork change: HA-02. The id is a short name that a person can read, and the first account has the name of the Harness as its id. Row 28 is Add because SET-06 puts the id in a settings key that a person edits by hand. This proposal is not certain: the id can come from the label with no field.
- Footer: "Back", "Next". [S] `APD:782`, `:803`.

Step 3, "Config". [S] `APD:746-766`.

- It shows the same Runtime fields as rows 12 to 18 for the driver. [S] `APD:748-758`.
- For a driver with no fields (Cursor): "This driver has no required configuration. You can add the instance now." [S] `APD:763`.
- Footer: "Back", "Add instance" (busy "Adding..."). [S] `APD:811-815`.
- Success toast: "Provider instance added" / "{provider} instance '{instanceId}' was added." [S] `APD:435-439`.
- Error toast: "Could not add provider instance" / the error or "The settings update failed." [S] `APD:418-425`.

Sign-in step (after "Sign in to Codex"). [S] `ProviderWizardAuthenticationStep.tsx:42-115`.

- It shows the install row (when the CLI is missing) or the "Account" row.
- When no method is known yet: row "Account" with "Discovering sign-in methods…" and a disabled button "Sign in".
- When no in-app sign-in exists: "No in-app sign-in advertised. Follow the provider's docs to finish setup." and the button "Open docs".
- Footer: "Done" when signed in, "Skip for now" when not. The button is disabled while a flow is active.

Cogwork change: HA-01. Title "Add account". "Add instance" becomes "Add account". "Instance ID" needs a Cogwork word. Cogwork change: HA-07. For a second account of Claude Code or Codex, the dialog does not ask for a folder: Cogwork makes it. Cogwork change: HA-09. For Cursor, the step after the identity is the key: a browser sign-in or a paste. Could not confirm whether a Claude account gets a sign-in step in the dialog. In t3code only Codex has the button "Sign in to Codex"; a Claude instance is added with "Add instance", and the person signs in from the editor. [S] `APD:784-816`.

Dialog "Add ChatGPT account" (`AddCodexAccountDialog.tsx`). Title "Add ChatGPT account". Description "Each account has its own Codex instance and sign-in. Choose the other account on the sign-in page." Row "Account name" / "Shown in the provider list and model picker." / placeholder "e.g. Personal or Work". Buttons "Cancel", "Continue" (busy "Adding account…"), "Finish later". [S] `AddCodexAccountDialog.tsx:97-148`. Feature ID PS-03b. Answer: Later. Proposal: Defer.

Codex managed runtime (`CodexSetupSection.tsx`: row "ChatGPT account", "Continue with ChatGPT", "Use existing CLI", "Update Codex", "Disconnect", the folded section "Runtime"). It shows only when `setupMode` is `managed`. [S] `PSP:1424-1445`, `PIC:1515-1529`. Feature ID PS-03b. Answer: Later. Proposal: Defer. The strings were not surveyed in full.

Other drivers. Later by R4 (PS-08, PS-09, PS-15): OpenCode, Antigravity, Muse Code, Pi, fx, Kiro, ACP Registry, local ACP command. The id `grok` is a driver that is always off. [S] `CS:2001`. Their fields and the section `AcpSessionManagementSection` were not surveyed.

---
