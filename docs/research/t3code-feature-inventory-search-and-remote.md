# t3code feature inventory: search, activity log, sharing, and remote access

Part of the [t3code feature inventory](./t3code-feature-inventory.md). Date: 2026-12-03. Resolves
[#1515](https://github.com/audio-dog/cogwork/issues/1515).

The index gives the terms, the evidence labels (**[S]**, **[D]**, **[I]**), and the path prefixes.

## Search, snapshots, activity log, handoffs, and sharing (13 features)

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| SH-01 | Thread search | The command palette searches threads by title, branch, pull request, project, and message text. Quotes give an exact phrase. | all | `user/thread-sidebar.md`; `con/threadSearch.ts` | none. Open item resolves one reference; it does not search (`rend/components/open-item-field.tsx`) | — |
| SH-02 | Find in a thread | `mod+f` searches the messages and plans of the open thread. `Enter` moves to the next match. | all | `user/keybindings.md`; `web/components/chat/ThreadFindBar.tsx` | none | — |
| SH-03 | Search in project files **[S]** | A dialog searches the content of the project files. | all | `web/components/search/ProjectContentSearchDialog.tsx`; `con/keybindings.ts` (`projectSearch.toggle`) | none | — |
| SH-04 | Activity log | Commands, file edits, searches, and tool calls show as groups that expand. A running command streams its output. A tool call shows its input, status, and exit code. | all. Live tool output: Codex and Cursor SDK declare `streamsToolOutput`; Claude does not | `user/activity-log.md`; `web/components/chat/WorkLog.tsx` | Steps in the Run transcript, folded in groups (`rend/components/run-transcript.tsx`). The Activity tab shows raw daemon events | — |
| SH-05 | Tool calls in chat | A setting selects Show all, Hide successful, Hide all, or Zen (only the prompt and the final reply). Approvals, questions, and errors always show. | all | `user/activity-log.md`; `web/components/settings/SettingsPanels.tsx` | none. Steps always fold | — |
| SH-06 | Reasoning text **[S]** | The reasoning of the agent streams into the timeline. | all three declare `streamsReasoning` | `web/components/chat/TimelineWorkEntryRow.tsx` | Reasoning is a Step in the Run transcript (`rend/features/run-transcript.ts`) | — |
| SH-07 | Copy and export **[S]** | A button copies a message. A table exports as an image. A formula copies as TeX. | all | `web/components/chat/MessageCopyButton.tsx`; `web/components/chat/tablePng.ts` | none | — |
| SH-08 | SnapShots | A shortcut captures a desktop window, with its title and accessibility text, and attaches it to the draft. | all | `user/snap-shot.md`; `desk/snapShot` | none | — |
| SH-09 | Portable handoff | When the provider changes, or a fork or a restart cannot continue the native session, t3code gives the new session a selection of the history within a token budget. The agent can read the rest with a tool. | all | `user/portable-handoffs.md`; `pkg/provider-core/src/server/handoffBudget.ts` | none. A Harness switch drops the conversation (`packages/engine/GLOSSARY-runs.md`) | — |
| SH-10 | Copy a reference | `mod+shift+c` copies the pull request URL or a thread link. The menu also copies the thread id. A pasted thread link becomes a chip. | all | `user/thread-sidebar.md`; `con/keybindings.ts` (`thread.copyReference`) | none | — |
| SH-11 | Prompt links | A URL opens t3code with a draft that holds a prompt, and optionally a repository, provider, model, or pull request. It does not send. The person copies such a link from the composer or a sent message. | all | `user/prompt-links.md`; `web/components/promptLinks/copyPromptLink.ts` | none | remote (the link uses the hosted `app.t3.codes`) |
| SH-12 | Guest links (Labs) | The person shares one thread with a second person in a browser, with no account. The guest sees the thread live. A guest message waits for approval. | all | `user/guest-links.md`; `web/components/chat/GuestShareControls.tsx` | none | multi-user, remote |
| SH-13 | Linked items | A panel lists the pull requests and issues that are linked to the thread. | all | `user/source-control.md`; `web/components/pullRequest/ThreadPullRequestsPanel.tsx` | Partial: the Item tab shows the Pull request and the blockers of one Work item (`rend/components/item-tab.tsx`) | — |

## Remote access, devices, and mobile (15 features)

The map puts hosting, remote access, the mobile app, and the phone and emulator features out of
scope. These rows are short on purpose. They are here so that the list is complete.

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| RM-01 | T3 Connect | A relay links the host to the other devices of the person with no port forwarding. Free for 3 hosts. | — | `user/remote-access.md`; `web/routes/connect.tsx` | none | remote |
| RM-02 | Pair on a LAN or Tailscale | A one-time pairing link or QR code connects a second device. | — | `user/remote-access.md`; `web/routes/pair.tsx` | none | remote |
| RM-03 | SSH environments | The desktop app installs and starts a server on an SSH host and forwards its port. | — | `user/remote-access.md`; `pkg/ssh` | none | remote |
| RM-04 | Many machines in one client | The person connects to more than one server. A picker under the composer selects the machine for a new thread. Routes fail over. | — | `user/remote-access.md`; `web/components/BranchToolbarEnvironmentSelector.tsx` | none. One daemon on one machine | remote |
| RM-05 | Load balancing | New threads in shared projects go to a machine that the app selects. | — | `user/remote-access.md`; `web/components/settings/LoadBalancingSettings.tsx` | none | remote |
| RM-06 | Linked environments (Labs) | Agents on one machine start, message, and read threads on a second machine. | agents with t3code MCP tools | `user/remote-access.md`; `web/components/settings/LinkedEnvironmentsSettings.tsx` | none | remote |
| RM-07 | Continue on another machine | A thread moves to a linked machine with its conversation, its commits, and its uncommitted files. | all | `user/remote-access.md`; `web/components/chat/ThreadHandoffDialog.tsx` | none | remote |
| RM-08 | Access management | Settings list paired sessions and devices. The person revokes them, requires approval for new devices, and makes tokens with limited scopes. | — | `user/remote-access.md`; `web/components/settings/AuthorizedClientsSettings.tsx` | none. One fixed local Principal (`packages/contracts/src/principal.ts`) | remote, multi-user |
| RM-09 | Hosted web app | `app.t3.codes` is the web client for a server on the machine of the person. | — | `user/remote-access.md`; `web/components/HostedEmptyState.tsx` | none | remote |
| RM-10 | Desktop app as a remote only | A switch turns off the local server. The app then drives remote hosts only. | — | `user/remote-access.md`; `web/components/settings/LocalEnvironmentSetting.tsx` | none | remote |
| RM-11 | Environments map **[S]** | A map shows the machines and their links. The person drags from one machine to another to link them. | — | `web/components/settings/EnvironmentsMap.tsx` | none | remote |
| RM-12 | WSL backend | On Windows, the person selects a WSL distribution. Agents and projects run in it. | all | `user/install.md`; `desk/wsl` | none | — |
| RM-13 | Mobile app | iOS and Android apps drive a server on a second machine: threads, approvals, pull requests, settings. Drafts and queued messages work offline. | all | `user/install.md`; `apps/mobile` | none | mobile |
| RM-14 | Devices | An iOS Simulator, an Android Emulator, or an Android phone shows live beside the thread. The person clicks and types on it. Agents drive it with `device_*` tools. | agents with t3code MCP tools | `user/devices.md`; `web/components/device` | none | mobile |
| RM-15 | Device hosts | Simulators on a second machine over SSH, or from a Simlock pool (alpha). | — | `user/devices.md`; `web/components/settings/DeviceSourcesSettings.tsx` | none | mobile, remote |
