### Page frame

- Route: `/settings/providers`. [S] `apps/web/src/routes/_chat.settings.providers.tsx:42`.
- Search parameters: `environmentId`, `instanceId`. The page opens with that instance selected. [S] route `:43-52`, `PSP:614-616`.
- Page title in the navigation: "Providers". [S] `SS:112`.
- Sections in order: "Providers", "Usage providers", "Text generators", "Advanced". [S] `PSP:1043-1249`.
- No section on this page has a description line below its title. [S] `PSP:1043`, `UPS:42`, `TGS:104`, `PSP:1180`.

Non-row UI of the page frame:

| UI                         | Exact words                                                                                                                                                                                                                  | Condition                                        | Answer                  | Proposal | Source                      |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ----------------------- | -------- | --------------------------- |
| Empty page, no environment | "Reconnect {label} to set up its providers." or "Connect an environment to set up its providers."                                                                                                                            | The scope has no connected environment           | Out (remote)            | Reject   | route `:17-24`              |
| Device tabs                | aria-label "Devices"; each tab shows the machine icon and label; tooltip "{detail} · {statusText}"; details "Primary device", "T3 Connect", "SSH", "Local device", "Remote device"                                           | More than one device, and the page is not scoped | Out (remote)            | Reject   | `PSP:403-452`, `:225-235`   |
| Placeholder                | Title "Device unavailable". Description "Reconnect this device to set up its provider, or select another device."                                                                                                            | The target environment is missing                | Out (remote)            | Reject   | `PSP:456-463`               |
| Placeholder                | Title "No connected devices" or "Loading devices". Description "Connect an execution environment before configuring providers." or "Reading connected execution environments."                                               | No device                                        | Out (remote)            | Reject   | `PSP:464-474`               |
| Placeholder                | Title "Loading provider settings", "Could not connect to this device" or "Provider settings are unavailable". Description "Checking what this session is allowed to change." or "Waiting for {environment}'s configuration." | The environment is not ready                     | Out (remote)            | Reject   | `PSP:291-300`               |
| Read-only row              | Title "Limited permissions". Description "This session can view {environment}'s providers but can't change their settings."                                                                                                  | The session has no manage scope                  | Out (multi-user)        | Reject   | `PSP:1105-1112`             |
| Managed policy locks       | A lock reason on a control, a notice in "Environment"                                                                                                                                                                        | An administrator policy applies                  | Out (ST-13, multi-user) | Reject   | `PIC:935-942`, `:1547-1549` |

---
