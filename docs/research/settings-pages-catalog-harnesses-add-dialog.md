# Settings pages catalog: Harnesses

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file has the dialog "Add account" and the section "Advanced". The words and short forms are in `settings-pages-catalog-harnesses.md`.

The path through the dialog for each Harness:

| Harness            | Path                                                                          | What closes the dialog                                               |
| ------------------ | ----------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Codex, fast        | Step "Harness" → "Sign in to Codex" → sign-in step                            | "Done" or "Skip for now"                                             |
| Codex, by hand     | Step "Harness" → "Configure manually" → "Identity" → "Config" → "Add account" | "Add account"                                                        |
| Claude             | Step "Harness" → "Next" → "Identity" → "Next" → "Config" → "Add account"      | "Add account". No sign-in step: the person signs in from the editor. |
| Cursor, with a key | "Harness" → "Identity" → "Config" (a key is typed) → "Add account"            | "Add account"                                                        |
| Cursor, no key     | "Harness" → "Identity" → "Config" (no key) → "Add account" → sign-in step     | "Done" or "Skip for now"                                             |

At each step, "Cancel" (first step only), the close button at the top right, Escape, and a click outside also close the dialog. Before the account is made, a close drops the draft. In the sign-in step the account exists, and a close keeps it.

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                                          | Holds                                                                                                                                                                                                               | Rows                   |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| [settings-pages-catalog-harnesses-add-dialog-sp-ha-183-to-sp-ha-204](./settings-pages-catalog-harnesses-add-dialog-sp-ha-183-to-sp-ha-204.md) | Dialog "Add account": frame; Dialog "Add account": step "Harness"; Dialog "Add account": step "Identity"; Dialog "Add account": step "Config"; Dialog "Add account": what "Add account" makes, and the sign-in step | SP-HA-183 to SP-HA-204 |
| [settings-pages-catalog-harnesses-add-dialog-sp-ha-205-to-sp-ha-216](./settings-pages-catalog-harnesses-add-dialog-sp-ha-205-to-sp-ha-216.md) | Dialog "Add account": what "Add account" makes, and the sign-in step; Section "Advanced"; Harnesses                                                                                                                 | SP-HA-205 to SP-HA-216 |
