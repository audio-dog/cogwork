#### Install (row "Runtime" in the section "Setup")

The row shows when the server reports `setup.canInstall`. [S] `PSP:1446-1457`. Description: "Install and manage {name}." [S] `PSS:224`.

| State         | Exact words                                                                                                                                                                            | Source                        |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Status        | "Checking {name}.", "Downloading {downloaded} MB.", "Downloading {downloaded} MB of {total} MB.", "Extracting {name}.", "Installed.", "Not installed.", "{size} MB download."          | `PSS:154-173`                 |
| Custom binary | "The configured {name} binary is unavailable." or "The configured {name} binary has not been checked." and the note "Uses the custom binary path below. Installation keeps that path." | `PSS:167-170`, `:229`         |
| No install    | "Automatic installation unavailable. Set a binary path or use another environment."                                                                                                    | `PSS:234-236`                 |
| Button        | "Install {name}", "Retry installation", "Update {name}", "Reinstall {name}", "Cancel installation"                                                                                     | `PSS:284`, `:304-313`         |
| Progress bar  | aria-label "{name} download"                                                                                                                                                           | `PSS:250-259`                 |
| Read only     | Row "Setup unavailable" / "Provider setup is read-only."                                                                                                                               | `PSS:82`                      |
| Old server    | Row "Update required" / "Update this environment to manage {name}."                                                                                                                    | `PSS:84-87`                   |
| Error         | "Provider setup failed. Try again." or "Provider setup failed."; with a query error, the button "Retry setup status"                                                                   | `PSS:187`, `:197`, `:356-367` |

- For Claude and Codex the install button shows only when the CLI is not installed. The vendor script cannot reinstall. [S] `PSS:286-295`.
- "Install managed runtime" and "Remove downloaded runtime" are for Antigravity only. R4: Defer. [S] `PSS:205-212`, `:312`, `:317-337`.

Feature ID: PS-03. Answer: In. Proposal: Add (without the row "Environment").
