# Audit: Search and sharing (SH), Remote access (RM)

Labels: **S** = read in source, **D** = read in docs. Paths are relative to `.repos/t3code`. `web/` = `apps/web/src/`, `srv/` = `apps/server/src/`. "Added" = after the old commit. "Missed" = in the old commit, no row.

## 1. New features

| ID | Feature | The person sees and does | Agents | Evidence | Added or missed | Out of scope |
|---|---|---|---|---|---|---|
| SH-14 | Recent searches | The sidebar search field has a menu with the last 10 queries and "Clear search history". | — | S `web/components/sidebar/SidebarThreadHeader.tsx`, `web/searchQueryHistoryStore.ts` | Added | — |
| SH-15 | Thread search by an agent | The agent searches threads by title, branch, pull request, project, then message text, with `t3_thread_search`. | agents with t3code MCP tools | S `srv/mcp/toolkits/thread/tools.ts` | Missed | — |
| SH-16 | Read replies aloud | A button beside Copy reads a completed reply. The word that is read is highlighted. A small player pauses, stops, and changes the speed. "Read from here" starts at selected text. | all | D `docs/user/composer.md`; S `web/components/chat/ReadAloudButton.tsx`, `packages/contracts/src/readAloud.ts` | Added (possibly area CO) | model provider API for the Grok TTS, OpenRouter, and ElevenLabs voices. System and local voices: — |
| SH-17 | Find in a file preview | `mod+f` searches a rendered Markdown file and a PDF. | — | D `docs/user/keybindings.md`; S `web/components/files/RenderedMarkdownFind.tsx` | Added (possibly area DI) | — |
| RM-16 | Add a machine by email request | `t3 connect --for <email>` prints a code. Within 7 days, the person approves the machine under "Machines waiting to join" on a signed-in device. | — | D `docs/user/remote-access.md`; S `srv/cli/connectRequest.ts`, `web/components/cloud/HostRequests.tsx` | Added | remote |
| RM-17 | Environment name and icon | "Rename…", `t3 environment name`, or `environmentName` in `settings.json` names a machine on all devices. A menu sets the machine icon. | — | D `docs/user/remote-access.md`; S `web/components/settings/RenameEnvironmentDialog.tsx`, `EnvironmentIconPicker.tsx` | Name on all devices: added (the old code saved a label for one device). Icon: missed | — |
| RM-18 | Pair directly | On a route that T3 Code found for a T3 Connect machine, a button makes the route independent of T3 Connect. | — | D `docs/user/remote-access.md`; S `web/components/settings/EnvironmentRoutesList.tsx` | Added | remote |
| RM-19 | Machines that are often offline | A server measures its uptime. Below 22 hours on most days, clients do not wait for it, and load balancing selects it last. No setting. | — | D `docs/user/remote-access.md`; S `srv/cloud/alwaysOn.ts` | Added | remote |
| RM-20 | Read a thread on a linked machine | A delegated task or a thread link on a linked machine opens read-only in the right panel. "Connect to interact" pairs the client. | all | D `docs/user/remote-access.md`; S `web/routes/_chat.linked.$viaEnvironmentId.$linkedEnvironmentId.$linkedThreadId.tsx` | Missed | remote |
| RM-21 | Connection diagnosis | "Details" on an environment shows which of four stages failed, "What to try", "Retry now", and "Copy diagnostics". `t3 connect status` on the host. | — | D `docs/user/t3-connect-troubleshooting.md`; S `web/components/settings/ConnectionDiagnosisDetails.tsx` | Missed | remote |
| RM-22 | Switch off, remove, or pin an environment | For one device: switch an environment off, remove it, or pin it. | — | D `docs/user/remote-access.md`; S `web/components/settings/SavedEnvironmentRows.tsx`, `web/hooks/useEnvironmentPin.ts` | Switch and remove: missed. Pin: added | remote |
| RM-23 | Add a project to a second machine | A dialog clones the project on a second machine and can copy ignored files. | — | S `web/components/AddProjectToMachineDialog.tsx` (not in the docs) | Missed | remote |
| RM-24 | Machine load | The thread details show memory, CPU, and disk load of the machine. The agent reads the same data with `t3_environment_read` and changes machine preferences with `t3_environment_preferences_update`. | UI: all. Tools: agents with t3code MCP tools | S `web/components/chat/ThreadDetailsMachineLoad.tsx`, `srv/mcp/toolkits/environment/tools.ts` | Missed | — |
| RM-25 | Two local backends on Windows | The WSL backend runs alongside the Windows backend, or alone ("WSL only"). Each is an environment in the pickers. | all | S `web/components/settings/ConnectionsSettings.tsx`, `apps/desktop/src/backend/DesktopBackendPool.ts` | Missed (RM-12 has only "selects a distribution") | — |
| RM-26 | Desktop app with a local background service | The app cannot use a T3 home that the background service owns. The message tells the person to stop the service, or to set a different `T3CODE_HOME` and pair with the server that runs. | — | S `apps/desktop/src/backend/DesktopHomeOwner.ts`; D `docs/user/remote-access.md` | Missed | — |
| RM-27 | CLI for remote access | `t3 up`, `t3 connect`, `t3 status`, `t3 pair`, `t3 auth`, `t3 environment link`. | — | D `docs/user/cli.md`; S `srv/cli/up.ts`, `connect.ts`, `auth.ts` | Missed | remote |
| RM-28 | Expo Simulators device source | "Add source → Expo Simulators" takes an Expo access token, a project, and session limits. | — | S `web/components/settings/EasDeviceHostEditor.tsx` (the docs name it one time only) | Missed | mobile, remote |
| RM-29 | Hold webhooks while offline | A switch makes T3 Connect keep webhook requests for 24 hours at most while the machine is offline. | — | D `docs/user/project-settings.md`; S `web/components/settings/SavedEnvironmentRows.tsx` | Missed | remote |
| RM-30 | Second mobile client (trial) | `apps/mobile-nitro` is a port of the mobile client to Nitro UI. | — | S `apps/mobile-nitro/README.md` | Added | mobile |

## 2. Changed rows

- **SH-01** The search also runs from a search field in the sidebar (missed). It now ignores accents (S `packages/shared/src/paletteSearch.ts`). `>` limits the palette to actions (S `web/components/CommandPalette.logic.ts`).
- **SH-03** No change. Detail for the row: default `mod+shift+f`; options Match case, Match whole word, Use regular expression (S `web/components/search/ProjectContentSearchDialog.tsx`).
- **SH-04** A file read now shows the excerpt with line numbers and syntax colours (S `web/components/chat/FileReadResult.tsx`, new). Agent support is the same: Claude `streamsToolOutput: false`; Codex and Cursor SDK `true`.
- **SH-07** A table copies as Markdown, CSV, HTML, PNG, or "for chat apps" (S `web/components/chat/MarkdownTable.tsx`; also in the old commit).
- **SH-09** Command output in a handoff is cut to its last 2,000 characters. Conversation goes in before tool activity (S `packages/provider-core/src/server/handoffBudget.ts`).
- **SH-11** `repo` and `pr` now accept each source control host that t3code supports, not only GitHub (D `docs/user/prompt-links.md`; S `packages/shared/src/promptLinks.ts`).
- **RM-01** Each environment of the account is now added and connected automatically. The limit is 10 or 100 hosts with a paid T3 Chat plan (D).
- **RM-03** If the person opens the app on the SSH host, the app stops the server that SSH started and takes its T3 home (D; S `apps/desktop/src/backend/DesktopHomeOwner.ts`).
- **RM-05** See RM-19.
- **RM-07** Submodules now move (the old docs refused them). Git LFS files arrive as pointers. Subagent branches move as `t3code/moved/…`. Scheduled tasks stay. The agent can ask for the move with `t3_thread_handoff` (D; S `srv/peer/handoff/HandoffGit.ts`, `packages/contracts/src/orchestrationV2.ts`).
- **RM-12** See RM-25. Tailscale HTTPS now has a WSL-only mode note (D).
- **RM-15** A third source: RM-28.
- **AU-12** (not my area; `cli.md` was in my hints) `t3 thread list` shows `needs input`, and `t3 thread send` answers the question (D `docs/user/outside-agents.md`; S `srv/cli/thread.ts`).
- I found no removal in my areas.

### Local part of each RM row (one machine, no remote access)

| Row | Local part |
|---|---|
| RM-01, 03, 05, 06, 07, 09, 11, 13, 15, 16, 18–21, 23, 27–30 | None found. For RM-27, `t3 auth pairing create` also approves a local MCP client (D `docs/user/outside-agents.md`); that is AU-09. |
| RM-02 | Pairing on `localhost` connects a client to a server on the same machine (RM-26). **Inference**; I did not test it. |
| RM-04, RM-22 | Yes, on Windows only: RM-25 gives two local environments and the machine picker. |
| RM-08 | Yes: the list of authorized clients and the revoke control also cover local MCP clients (D). |
| RM-10 | Yes: with the local environment off and a local background service, the service keeps threads alive when the window closes (D; RM-26, AU-16). |
| RM-12, RM-17, RM-24, RM-25, RM-26 | Fully local. |
| RM-14 | Yes: a simulator or emulator on the same machine (D `docs/user/devices.md`). The map puts it out of scope. |
| CLI | `t3`, `t3 serve`, `t3 thread`, `t3 project`, `t3 workflow`, `t3 environment name`, `t3 service` are local (AU-12, AU-13, AU-16). |

## 3. Rows that are wrong or that I could not confirm

- **SH-01** names only the command palette. The sidebar field does the same search.
- **RM-12** is not complete: WSL can run alongside Windows.
- **RM-13** "Drafts and queued messages work offline": not confirmed. I did not read `apps/mobile`.
- **SH-12** I confirmed the docs (not changed) and the files. I did not read the guest code in depth.
- **Agents columns** with "agents with t3code MCP tools": I did not check again which of Claude, Codex, and Cursor SDK get the tools.
- **RM-02, RM-05 local parts**: not confirmed in a running app.

## 4. Open items of the inventory that I resolved

- `web/components/chat/ThreadDetailsMachineLoad.tsx` ("saw and did not open"): it is RM-24.
- `docs/user/t3-connect-troubleshooting.md` ("headings only"): read in full; it gives RM-21.
- Export of a thread: there is none. "T3 Code does not have a whole-thread export command" (D `docs/user/thread-migration.md`). I found no export control in `apps/web/src`.

## 5. Coverage statement

**Read in full:** the part file; the 14 user docs of the hints and `outside-agents.md`, `custom-frontends.md`; `docs/internals/06_t3-connect.md`; the docs diff for these files.

**Read as a diff or in part:** `docs/internals/09_connection-runtime.md` (diff only); the palette, thread search, find, activity log, prompt link, guest, handoff budget, and CLI files; the diffs of `packages/contracts/src/keybindings.ts`, `settings.ts`, `orchestrationV2.ts`; all MCP tool names, old against new (new: `t3_thread_group`, `t3_thread_force_stop`; the device and environment toolkits have no new tool); the UI strings of the environment, sharing, device, and handoff settings files.

**Not read:** `apps/mobile` and `apps/mobile-nitro` (directory lists and one README only); `infra/relay`; `packages/ssh`; `srv/peer/handoff` in depth; the device server code (the diff has no new user string); provider packages other than the capability lines. I did not run t3code. `git log` between the commits shows one commit on my paths, so I used diffs, not commit messages.

**Seen outside my areas, with no row:** custom frontends on desktop (D `docs/user/custom-frontends.md`; S `apps/desktop/src/app/DesktopCustomFrontend.ts`), thread groups, thread pop-out windows, and "send and go to next thread" (D `docs/user/thread-sidebar.md`), `t3 service protect` (D `docs/user/background-service.md`).
