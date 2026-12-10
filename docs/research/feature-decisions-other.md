# Feature decisions: subagents, MCP servers, secrets, automation, settings, usage, search, remote

Part of the [feature decisions](./feature-decisions.md). The index gives the rules, the answers and
the marks: **(N)** new row from the audit, **(S)** a setting, **(T)** a Tool for the agent, **(+)**
more than t3code has.

## Subagents and background work (SA)

| ID | Feature | Answer | Note |
|---|---|---|---|
| SA-01 | Subagents that the Harness starts | In | |
| SA-02 | Delegated subagent (T) | In | `delegate_task` |
| SA-03 | Agents view | In | Now Lineage (TH-42) and SA-08 |
| SA-04 | Stop subagents | In | |
| SA-05 | Permission limit of a delegated subagent | In | |
| SA-06 | Background work keeps the thread "Working" | In | #1526 decides how |
| SA-06b | The agent waits for its background work (T) | In | `t3_background_wait` |
| SA-07 | Delegate to a linked machine | Out (map) | Remote access |
| SA-08 | Subagents tab (N) | In | |
| SA-09 | Background work that needs the person (N) | In | |
| SA-10 | Display of a Claude workflow (N) | Later | Claude only |

## MCP servers and Skills (MS)

| ID | Feature | Answer | Note |
|---|---|---|---|
| MS-02 | MCP servers for one Project | In | |
| MS-03 | Hide a Skill | Later | Contradicts ADR 0018 |
| MS-04 | Each agent session gets the Tools of Cogwork | In | |
| MS-05 | Plugins of a Harness | In | |
| MS-06 | Skills in the `/` menu (S) | In | |
| MS-07 | Settings page for MCP servers (N) | In | Replaces MS-01, which is wrong now |
| MS-08 | "Found in your agents" (N) | In | |
| MS-09 | MCP gateway (N) | Later | Labs |
| MS-10a | The agent lists the MCP servers (T) | In | |
| MS-10b | The agent adds, changes, removes an MCP server (T) | #1524 decides | The maintainer expects In |

## Secrets (SE)

| ID | Feature | Answer | Note |
|---|---|---|---|
| SE-01 | Secret request card (T) | In | `request_secret` |
| SE-02 | 1Password provider | Later | |
| SE-03 | Secret references in settings | Later | |
| SE-04 | Sensitive environment variables | In | |
| SE-05 | Keys for MCP servers go to the Credential store | In | |
| SE-06 | 1Password for a server with no screen (N) | Later | |

## Automation (AU), for the Workflows spec

Each In is a need that the Workflows spec must meet. A t3code workflow is a TypeScript file; the
Cogwork form is the decision of #1528.

| ID | Feature | Answer | Note |
|---|---|---|---|
| AU-01 | Scheduled tasks | In | |
| AU-02 | Webhook automations | Later | A public URL needs a relay |
| AU-03 | Scheduled tasks of a thread | In | |
| AU-04 | The agent schedules a task (T) | In | |
| AU-05 | Workflows with agent steps, code steps, questions | In | |
| AU-06 | Workflows page with a "Needs you" queue | In | |
| AU-07a | Triggers: interval, time of day, new issue, new pull request | In | |
| AU-07b | Trigger: webhook | Later | |
| AU-08 | Workflow commands in the CLI | In | |
| AU-09 | Cogwork as an MCP server for outside agents | Later | |
| AU-10 | Events for bots | Later | |
| AU-11 | Setup dialog for another app | Later | |
| AU-12 | Thread commands in the CLI | In | |
| AU-13 | Daemon and Project commands in the CLI | In | |
| AU-14 | Tools that control the app (T) | In | The Tool rule |
| AU-15 | An agent drafts a bug report (+) | In | For Cogwork, not for t3code |
| AU-16 | Daemon with no window; keep awake (S) | In | |
| AU-17 | Structured output from a thread (N) (T) | In | |
| AU-20 | Force stop from an outside client (N) | Later | |
| AU-21 | Other CLI commands (N) | Later | |

AU-18 is TH-34. AU-19 is TL-10.

## Settings and the app shell (ST, CF, XX)

| ID | Feature | Answer | Note |
|---|---|---|---|
| ST-01 | Settings with search | In | |
| ST-02 | Device settings and server settings | Out (map) | One machine |
| ST-03 | Keybindings page | In | |
| ST-04 | Command palette | In | |
| ST-05 | Keyboard focus | In | |
| ST-06 | Themes and appearance | In | |
| ST-07 | Custom theme editor | In | Changed to In. A UI rework is in scope |
| ST-08 | Themes from the daemon; the agent restyles the app (T) | In | Changed to In |
| ST-09 | Fonts (S) | In | |
| ST-10 | Languages | Later | |
| ST-11 | Display options (S) | In | |
| ST-12 | Chat options (S) | In | |
| ST-13 | Managed policy | Out (map) | Multi-user |
| ST-14a | Update button for the Harness CLIs | In | |
| ST-14b | Update of the desktop app; tracks; release notes | Later | |
| ST-15 | Maintenance | Later | |
| ST-16 | Diagnostics | Later | |
| ST-17 | Telemetry and agent feedback | Later | |
| ST-18 | Quit and close behaviour | Later | |
| ST-19 | Labs page | Later | |
| ST-20 | Screen reader options | Later | |
| ST-24 | Desktop menu bar and app zoom (N) | In | |
| ST-26 | Interface options (N) (S) | In | |
| ST-28 | Response streaming mode (N) (S) | In | |
| ST-29 | Install the `cogwork` command from Settings (N) | In | |
| ST-30 | Recovery window when the app cannot start (N) | Later | |
| ST-31 | The agent reads and changes preferences (N) (T) | In | |
| CF-01 to CF-03 | Custom frontend on desktop (N) | Later | |
| CF-04, CF-05 | Custom frontend from a second machine (N) | Out (map) | Remote access |
| XX-3 | Error screen (N) | In | |
| XX-5 | Move threads from version 1 of t3code (N) | Never | Only t3code has a version 1 |
| XX-6 | Open source licences page (N) | Later | |
| XX-7 | "Star us on GitHub" prompt (N) | Never | Marketing |

ST-21 is CF-01. ST-22 is TH-41. ST-23 is RM-17. ST-25 is TH-44. ST-27 is TH-40 and PJ-16.

## Notifications (NO)

| ID | Feature | Answer | Note |
|---|---|---|---|
| NO-01 | System notifications | In | |
| NO-02 | Count on the app icon | In | |
| NO-03 | Mobile push | Out (map) | Mobile |
| NO-04 | Toast in the app for a different thread (N) (S) | In | |

## Usage, limits, cost (US)

| ID | Feature | Answer | Note |
|---|---|---|---|
| US-01 | Usage page | In | Changed to In |
| US-02 | Usage access | In | |
| US-03 | Model prices | In | Changed to In |
| US-04 | Subscription limits | In | The fallback model needs it |
| US-05 | Limits in the chat | In | |
| US-06 | Reset credits | Later | |
| US-07 | External quota sources | Later | |
| US-08 | Limit stop message | In | |
| US-09 | Show "% used" or "% left" (N) (S) | In | |
| US-11 | Usage filter and retention (N) | In | Changed to In |

US-10 is PJ-17.

## Search and sharing (SH)

SH-04 to SH-07 are in the timeline table. SH-13 is in the issues table.

| ID | Feature | Answer | Note |
|---|---|---|---|
| SH-01 | Thread search | In | |
| SH-02 | Find in a thread | In | |
| SH-03 | Search in project files | In | |
| SH-08 | SnapShots | Later | |
| SH-09 | Portable handoff | In | ADR to write |
| SH-10 | Copy a reference | In | |
| SH-11 | Prompt links | Out (map) | A local `cogwork://` link is Later |
| SH-12 | Guest links | Out (map) | Multi-user, remote |
| SH-15 | The agent searches threads (N) (T) | In | |

t3code has no export of a thread.

## Remote access, devices, mobile (RM)

| ID | Feature | Answer | Note |
|---|---|---|---|
| RM-01 to RM-11, RM-13 to RM-15 | The inventory rows | Out (map) | |
| RM-08 local part | List of local MCP clients | Later | With AU-09 |
| RM-10a | A thread continues when the person closes the window (+) | In | The daemon stays alive |
| RM-12, RM-25 | WSL backend on Windows | Later | |
| RM-16 to RM-23, RM-26 to RM-30 | New remote rows (N) | Out (map) | |
| RM-24 | Machine load in the thread details (N) | Later | With TH-31 |

## Voice

Dictation (CO-17), voice settings (CO-24), read aloud (CO-25), and spoken turn progress (ST-20) are
Later.
