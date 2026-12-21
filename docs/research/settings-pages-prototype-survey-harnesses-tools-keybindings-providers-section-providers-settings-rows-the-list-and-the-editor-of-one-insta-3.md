# Settings rows: the list and the editor of one instance: part 3 of 3

Part of [Settings rows: the list and the editor of one instance](./settings-pages-prototype-survey-harnesses-tools-keybindings-providers-section-providers-settings-rows-the-list-and-the-editor-of-one-insta.md).

Empty and error states of the editor column:

| State                               | Exact words                                                                                                          | Source          |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------- | --------------- |
| No row selected, the target is gone | "This provider instance is no longer available on this device."                                                      | `PSP:1152-1153` |
| No rows                             | "No providers configured."                                                                                           | `PSP:1154`      |
| Unknown driver                      | Row "Driver": "This instance uses {driver}, which is not available in this build. Its configuration is preserved."   | `PIC:1415-1430` |
| Old server drops a field            | Toast "Could not update provider instance" / "This environment does not support this setting. Update T3 Code on it." | `PSP:857-866`   |

Cogwork change: HA-11. A thread that selects a deleted account shows a banner. t3code has no rule for this case.
