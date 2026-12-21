## Page 1: Threads (`/settings/threads`)

Panel: `ThreadsSettingsPanel`, `S/SettingsPanels.tsx:1950-2385`.

### Section "New projects"

| Row title               | Description                                                          | Control                                       | t3code setting key        | Project can override | Feature ID | Answer | Proposal | Source                                                 |
| ----------------------- | -------------------------------------------------------------------- | --------------------------------------------- | ------------------------- | -------------------- | ---------- | ------ | -------- | ------------------------------------------------------ |
| Add project starts in   | Leave empty to use "~/" when the Add Project browser opens.          | Text input. Placeholder `~/`. Default: empty. | `addProjectBaseDirectory` | no                   | PJ-18      | In     | Add      | `S/SettingsPanels.tsx:2017-2047`, `K/settings.ts:1648` |
| Clone into host folders | Clones go to github.com/owner/repo under the folder above, like ghq. | Switch. Default: off.                         | `ghqCloneLayout`          | no                   | PJ-18      | In     | Add      | `S/SettingsPanels.tsx:2048-2071`, `K/settings.ts:1650` |

- No section description. No header action.

### Section "New threads"

Component: `ProjectDefaultsSettings category="general"`, `S/ProjectDefaultsSettings.tsx:351-439`.

| Row title      | Description                                                                                                                                                                                                                   | Control                                                                                                                                                                                                                                                                                                                                          | t3code setting key       | Project can override | Feature ID        | Answer | Proposal | Source                                                                                                 |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------ | -------------------- | ----------------- | ------ | -------- | ------------------------------------------------------------------------------------------------------ |
| Model          | Machine: "Default model for new threads. Projects can override it." With no saved model: "Default model for new threads, selected automatically. Projects can override it." Project: "Model for new threads in this project." | Model picker, then a traits picker (effort and the other options of the model). Default: none saved (automatic). Empty state: "No providers available".                                                                                                                                                                                          | `defaultModelSelection`  | yes                  | MO-01 (R1), MO-07 | In     | Add      | `S/ProjectDefaultsSettings.tsx:139-221`, `K/settings.ts:1523`                                          |
| Fallback model | Used for new threads when the default model's provider is out of usage.                                                                                                                                                       | Model picker, then a traits picker when a model is saved. Trigger label "None" when not set. Default: none.                                                                                                                                                                                                                                      | `fallbackModelSelection` | no                   | PJ-17             | In     | Add      | `S/ProjectDefaultsSettings.tsx:270-349`, `K/settings.ts:1526`                                          |
| Permissions    | Machine: "Default permissions for new threads. Projects can override them." Project: "Permissions for new threads in this project."                                                                                           | Select. Each option has a label and a line of text: "Supervised" ("Ask before commands and file changes."), "Auto-accept edits" ("Auto-approve edits, ask before other actions."), "Auto" ("Supported providers approve routine actions; others still ask."), "Full access" ("Allow commands and edits without prompts."). Default: Full access. | `defaultRuntimeMode`     | yes                  | MO-06             | In     | Add      | `S/ProjectDefaultsSettings.tsx:366-437`, `C/chat/runtimeModeConfig.ts:25-41`, `K/providerPolicy.ts:32` |
| Workspace      | Machine: "Where new threads start. Projects and their t3.json can override it." Project: "Where new threads in this project start."                                                                                           | Select: "Current checkout", "New worktree". Default: not set, which gives Current checkout.                                                                                                                                                                                                                                                      | `defaultThreadEnvMode`   | yes, file            | GI-01             | In     | Add      | `S/ProjectDefaultsSettings.tsx:222-268`, `C/BranchToolbar.logic.ts:123-125`, `K/t3ProjectFile.ts:160`  |

- No section description. No header action.
- Conditional row: "Fallback model" does not show when a Project is selected (`S/ProjectDefaultsSettings.tsx:270`).
- Model row status line when the saved Harness cannot run: "This provider is not available on this environment.", "${{ provider }} is turned off.", "${{ provider }} is unavailable." (`S/ProjectDefaultsSettings.logic.ts:59-62`).
- Error toasts: "Default model not saved", "Fallback model not saved".
- Cogwork change: HA-22. The fallback model is for the machine only. t3code agrees.
- Cogwork change: HA-29. A new row "Runs use the fallback model", for the machine and for a Project, off by default. t3code has no such row.
- Cogwork change: PF-04, PF-05. The Project file can hold the Workspace mode. It cannot hold the Permissions mode. The text "t3.json" becomes the Project file.
- Cogwork change: ST-31, SET-21. The agent cannot change the Permissions row.

### Section "Snooze"

Condition: the section shows only when no Project is selected (`S/SettingsPanels.tsx:2076-2080`).

| Row title      | Description                                                                                 | Control                                                                                                  | t3code setting key | Project can override | Feature ID | Answer | Proposal | Source                                                         |
| -------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------ | -------------------- | ---------- | ------ | -------- | -------------------------------------------------------------- |
| Snooze options | Choices in every snooze menu, listed soonest first. Weekdays mean the next one after today. | List editor (below). Default: In 1 hour; In 3 hours; Today at 18:00; Tomorrow at 09:00; Monday at 09:00. | `snoozePresets`    | no                   | TH-46      | In     | Add      | `S/SnoozePresetsSettings.tsx:150-248`, `K/settings.ts:148-154` |

- The list editor, read in `S/SnoozePresetsSettings.tsx:250-511`:
  - Each option has a "When" select: "In", "Today", "Tomorrow", then the seven weekday names (built from the locale).
  - For "In": a number field ("Amount", with "Decrease" and "Increase") and a "Unit" select: "minute/minutes", "hour/hours", "day/days".
  - For a day: the word "at" and a "Time" input.
  - Each option has a preview of its menu label, or one of these notes: "Passed for today", "Duplicate of an option above", "Same time as an option above".
  - Each option has a remove button (aria label "Remove snooze option ${{ number }}").
  - Below the list: "Menu now: ${{ options }}" (options joined with " · "), or "Menus offer only Custom…" when the list is empty.
  - Button "Add option". At the limit (8, `K/settings.ts:119`): "Up to 8 options".

### Section "Usage limits"

| Row title                 | Description                                                                                              | Control               | t3code setting key         | Project can override | Feature ID   | Answer | Proposal | Source                                                 |
| ------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------- | -------------------------- | -------------------- | ------------ | ------ | -------- | ------------------------------------------------------ |
| Resume after usage limits | Automatically resume threads when their usage limits reset. You can cancel auto-resume in each thread.   | Switch. Default: off. | `autoResumeLimitedThreads` | no                   | TC-14        | In     | Add      | `S/SettingsPanels.tsx:2083-2098`, `K/settings.ts:1562` |
| Snooze until limits reset | Snooze threads until their usage limits reset. Enable auto-resume to continue the agent after the reset. | Switch. Default: off. | `snoozeLimitedThreads`     | no                   | TC-14, TH-16 | In     | Add      | `S/SettingsPanels.tsx:2099-2114`, `K/settings.ts:1561` |

- Cogwork change: HA-24. The two rows are for the machine only and off by default. t3code agrees.

### Section "Auto-settle"

Condition: the section shows only when an environment is connected (`S/SettingsPanels.tsx:2117`).

| Row title                             | Description                                                                                    | Control                                                                      | t3code setting key                  | Project can override | Feature ID | Answer | Proposal | Source                                                           |
| ------------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------- | -------------------- | ---------- | ------ | -------- | ---------------------------------------------------------------- |
| Auto-settle merged threads            | Settle a thread when its pull request merges. Closed pull requests still settle automatically. | Switch. Default: on.                                                         | `sidebarAutoSettleOnMerge`          | yes                  | TH-19      | In     | Add      | `S/SettingsPanels.tsx:2119-2147`, `K/settings.ts:1607`           |
| Auto-settle inactive threads          | Sidebar threads with no activity for this long settle automatically.                           | Switch. On writes 7 days. Off writes null. Default: on (7 days).             | `sidebarAutoSettleAfterDays`        | yes                  | TH-19      | In     | Add      | `S/SettingsPanels.tsx:2149-2180`, `K/settings.ts:116`            |
| Days of inactivity before auto-settle | Any new activity un-settles a thread automatically.                                            | Number input for days. Range: 1 to 90 (`K/settings.ts:107-108`). Default: 7. | `sidebarAutoSettleAfterDays`        | yes                  | TH-19      | In     | Add      | `S/SettingsPanels.tsx:2181-2196`, `S/SettingsPanels.tsx:820-868` |
| Keep threads with a PR                | Inactivity does not settle threads with a pull request. Merge and close still do.              | Switch. Default: off.                                                        | `sidebarAutoSettleKeepPullRequests` | yes                  | TH-19      | In     | Add      | `S/SettingsPanels.tsx:2197-2214`, `K/settings.ts:1604`           |

- Conditional rows: "Days of inactivity before auto-settle" and "Keep threads with a PR" show only when "Auto-settle inactive threads" is on. "Keep threads with a PR" also needs a server capability (`threadAutoSettlementScope`).

### Section "Text generation"

| Row title                                 | Description                                                                                                                                                            | Control                                                                                                                                                                                                                                   | t3code setting key             | Project can override | Feature ID    | Answer | Proposal | Source                                                                                 |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | -------------------- | ------------- | ------ | -------- | -------------------------------------------------------------------------------------- |
| Text generation model                     | For thread titles and other generated text. Source control has its own setting. Text generators from Providers also appear here.                                       | Model picker, then a traits picker. Default: Codex, model `gpt-6-luna`, reasoning effort `low` (`K/model.ts:151`). Empty states: "Connect an environment to choose its text generation model.", "No text generation providers available." | `textGenerationModelSelection` | yes                  | MO-11a, TH-12 | In     | Add      | `S/SettingsPanels.tsx:2219-2324`, `K/settings.ts:1651-1664`, `K/model.ts:148`          |
| Thread title instructions (in "Advanced") | Appended to the prompt for new and regenerated thread titles.                                                                                                          | Text area, 4 rows, saved on blur. Placeholder: "Keep titles to a few words. Lead with the main subject." Default: empty.                                                                                                                  | `threadTitleInstructions`      | yes                  | TH-46         | In     | Add      | `S/ThreadTitleInstructionsSettings.tsx:14-63`, `K/settings.ts:1665`                    |
| Response streaming (in "Advanced")        | The description follows the value. turn: "Text appears once the agent finishes its turn." paragraph: "Each paragraph or code block appears as soon as it is complete." | Select: "Wait for the full response", "Show finished paragraphs". Default: Show finished paragraphs.                                                                                                                                      | `responseStreamingMode`        | yes                  | ST-28         | In     | Add      | `S/SettingsPanels.tsx:2329-2380`, `S/SettingsPanels.tsx:148-154`, `K/settings.ts:1472` |

- Non-row UI: a fold with the label "Advanced" at the end of the section holds the last two rows. A search jump opens it (`S/AdvancedSettings.tsx:12-43`).
- Error toast: "Text generation model not saved".
- Cogwork change: MO-11b is Out. The sentence "Text generators from Providers also appear here." names a model provider API. It goes.

---
