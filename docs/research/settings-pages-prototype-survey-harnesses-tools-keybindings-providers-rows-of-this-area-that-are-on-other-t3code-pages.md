### Rows of this area that are on other t3code pages

These rows belong to the Harness accounts and the fallback model. t3code shows them on other pages. The prototype must place them.

| # | Row title (exact t3code words) | Description (exact words) | Control (kind; options with their labels; default) | t3code setting key | Project can override (yes/no) | Feature ID | Answer (In/Later/Never/Out) | Proposal (Add/Defer/Reject) | Source (file:line) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 34 | "Fallback model" (page Threads, in the machine scope only) | "Used for new threads when the default model's provider is out of usage." | Model picker. Trigger label "None" when not set, "Mixed" when the targets differ. Trigger aria-label "Fallback model". Reset button, aria-label "Reset fallback model to default". Default: none (`null`). | `fallbackModelSelection` | no | PJ-17 (MO-13, US-10) | In | Add | `PDS:269-315`; `SS:349-354`; `CS:1526-1528`, `:1248-1278` |
| 35 | "Resume after usage limits" (page Threads, section "Usage limits") | "Automatically resume threads when their usage limits reset. You can cancel auto-resume in each thread." | Switch. Default off. | `autoResumeLimitedThreads` | no | TC-14, US-08 | In | Add | `SP:2084-2099`; `SS:537-538`; `CS:1562` |
| 36 | "Snooze until limits reset" (page Threads, section "Usage limits") | "Snooze threads until their usage limits reset. Enable auto-resume to continue the agent after the reset." | Switch. Default off. | `snoozeLimitedThreads` | no | TC-14, US-08 | In | Add | `SP:2100-2115`; `SS:531-532`; `CS:1561` |
| 37 | "Provider update checks" (page Maintenance, section "Updates") | "Check installed provider CLIs for newer available versions and fetch model catalog updates. When off, new models may not appear." | Switch, aria-label "Check provider versions". Default on. Reset button, aria-label "Reset provider update checks to default". | `enableProviderUpdateChecks` | no | PS-07, ST-14a | In | Add | `SP:2399-2427`; `SS:938-945`; `CS:1478` |
| 38 | (not in t3code) "Runs use the fallback model" | (no t3code words) | Switch. Default off. | (none in t3code) | yes | PJ-17, HA-29 | In | Add | Cogwork decision HA-29 |

- Row 34. The row does not show in Project scope. [S] `PDS:269`. The key is not in the Project override schema. [S] `CS:1248-1323`. Cogwork change: HA-22 agrees: machine only.
- Row 34. A model that is not usable gives the toast "Fallback model not saved" with the cause. [S] `PDS:303-311`. Cogwork change: HA-22. The fallback model is usable when its account is on for the Project, is ready, and has usage.
- Rows 35, 36. The keys are not in the list of keys that a Project can override. [S] `CS:1248-1278`. Cogwork change: HA-24, HA-A2: machine only, off by default. t3code agrees.
- Row 35. Cogwork change: HA-28. The same switch decides what a Run does when it stops at a limit in the middle.
- Row 37. ST-15 (Maintenance) is Later, and PS-07 with ST-14a is In. R1 makes the setting of an In behaviour In. This proposal is not certain.
- Row 37. In t3code the switch also controls the fetch of the model catalog. Could not confirm that Cogwork has a model catalog fetch.
- Row 38. Cogwork change: HA-29. New. A setting for the machine, a Project can replace it, and the Workflow field `fallback: on | off` has priority. t3code has no such switch.

---
