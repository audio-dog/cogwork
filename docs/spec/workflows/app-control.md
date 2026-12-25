# The app without the hand of a person

This area is what an agent, the daemon and the clock do in Cogwork when no person touches the window. The
agent of a thread controls the app with the **Cogwork Tools**: it works on Runs, on Projects and on the
other threads. The agent of a Run gives its result with a Tool. The daemon works while the window is
closed, and it keeps the computer awake. After a number of days, it removes the conversation of a Run
that ended. The area also has the command that starts an agent on a problem of Cogwork itself.

The Tool `workflows` is in the feature AU-04 of [Schedules and Triggers](automation-schedule-triggers.md).
The Tools for settings, for MCP servers, for the search of threads and for Subagents are in the chat spec.
The words are those of the glossaries.

## Tools that control the app

A person can ask the agent of a chat thread for a thing that the person can do in the window. This
feature has the Tool for Runs, the Tool for Projects, and the Tools that read, message and stop a thread.

<!-- decisions:features AU-14 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AU-14** (feature, In, AFK, proof: scenario) Tools that control the app (T) · Reason: The Tool rule · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: An agent in a thread makes and reads threads, updates projects, changes the theme, and changes MCP servers, through tools such as `create_threads`, `t3_thread_send`, `t3_project_update`, `t3_theme_set`.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/server/src/mcp/toolkits/project/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/project/handlers.ts`
    - `.repos/t3code/apps/server/src/project/ProjectService.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/orchestrator/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/orchestrator/handlers.ts`
    - `.repos/t3code/apps/server/src/mcp/OrchestratorMcpService.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/workflow/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/workflow/handlers.ts`
    - `.repos/t3code/apps/server/src/mcp/McpToolAccess.ts`
    - `.repos/t3code/apps/server/src/mcp/delegatedTaskModes.ts`
    - `.repos/t3code/packages/shared/src/t3McpToolPresentation.ts`
  - Acceptance lines
    - In [app-control-2.md](app-control-2.md): AU-14.1, AU-14.2, AU-14.3, AU-14.4, AU-14.5, AU-14.6, AU-14.7, AU-14.8, AU-14.9, AU-14.10, AU-14.11, AU-14.12, AU-14.13, AU-14.14, AU-14.15, AU-14.16, AU-14.17, AU-14.18, AU-14.19, AU-14.20, AU-14.21, AU-14.22, AU-14.23, AU-14.24, AU-14.25, AU-14.26, AU-14.27, AU-14.28, AU-14.29, AU-14.30, AU-14.31, AU-14.32, AU-14.33, AU-14.34, AU-14.35, AU-14.36, AU-14.37, AU-14.38, AU-14.39, AU-14.40, AU-14.41, AU-14.42, AU-14.43, AU-14.44, AU-14.45, AU-14.46, AU-14.47, AU-14.48, AU-14.49, AU-14.50, AU-14.51, AU-14.52, AU-14.53, AU-14.54, AU-14.55, AU-14.56, AU-14.57, AU-14.58, AU-14.59
    - In [app-control-3.md](app-control-3.md): AU-14.60, AU-14.61, AU-14.62, AU-14.63, AU-14.64, AU-14.65
  - Rows that bear on it
    - In [app-control-3.md](app-control-3.md): TO-01, TO-03, TO-09, TO-11, WM-35, FS-R2, AM-03, WM-70, WM-22, NW-08, PM-35, PM-05, PM-08, PM-09, PM-19, WM-A11, PM-11, PM-12, PM-A2, SP-PR-273, AM-02, TO-10
    - In [app-control-4.md](app-control-4.md): TO-22, TO-23, TO-30, TO-31, TO-40, MA-1024, HI-02, HI-25, CM-03, CM-11, WM-07, WM-41, WM-47, WM-55, NW-22, SET-07, WR-G2, AS-2920, AS-2921, AS-7301, AS-7302, AS-7303
    - In [app-control-5.md](app-control-5.md): AS-7304, TO-08, WR-65, AS-5303, AS-5304, AS-6403, AS-7009, AS-7010, AS-7011, AS-5105, AS-5111, AS-6504
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## An agent drafts a bug report

A person for whom Cogwork does not work well starts an agent that reads the logs of Cogwork and writes
the report. The command palette has no UI prototype for this command, so its UI comes from t3code (CD-04).

<!-- decisions:features AU-15 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AU-15** (feature, In, AFK, proof: scenario) An agent drafts a bug report (+) · Reason: For Cogwork, not for t3code · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A palette command, or `t3 triage`, starts an agent with a playbook that reads the logs and drafts a bug report for t3code.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/triage.md`
    - `.repos/t3code/apps/web/src/components/CommandPalette.tsx`
    - `.repos/t3code/apps/web/src/hooks/useStartTriage.ts`
    - `.repos/t3code/apps/web/src/components/chat/DraftHeroHeadline.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TriageDraftHero.tsx`
    - `.repos/t3code/apps/server/src/triage/TriageService.ts`
    - `.repos/t3code/apps/server/src/triage/triageSession.ts`
    - `.repos/t3code/apps/server/src/triage/triagePrompt.ts`
    - `.repos/t3code/packages/shared/src/triagePrompt.ts`
    - `.repos/t3code/apps/server/src/cli/triage.ts`
  - Acceptance lines
    - In [app-control-5.md](app-control-5.md): AU-15.1, AU-15.2, AU-15.3, AU-15.4, AU-15.5, AU-15.6, AU-15.7, AU-15.9, AU-15.10, AU-15.11, AU-15.12, AU-15.13, AU-15.14
    - In [app-control-6.md](app-control-6.md): AU-15.15, AU-15.16, AU-15.17
  - Rows that bear on it
    - In [app-control-6.md](app-control-6.md): FS-A5, MA-1307, SET-11, PM-13, PM-16, CM-41, DF-03, CS-06, AS-7306, AS-7307, LP-119
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The daemon with no window

Work that a Trigger starts has no person beside it. This feature is the daemon that works with no window,
the computer that stays awake, and the message after a time with no daemon.

<!-- decisions:features AU-16 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AU-16** (feature, In, AFK, proof: scenario) Daemon with no window; keep awake (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: `t3 service install` runs the server with no window. A setting keeps the machine awake while an agent works.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/background-service.md`
    - `.repos/t3code/apps/server/src/background/KeepAwake.ts`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/packages/contracts/src/settings.ts`
  - Acceptance lines
    - In [app-control-6.md](app-control-6.md): AU-16.1, AU-16.2, AU-16.3, AU-16.4, AU-16.5, AU-16.6, AU-16.7, AU-16.8, AU-16.9, AU-16.10, AU-16.11, AU-16.12, AU-16.13, AU-16.14, AU-16.15, AU-16.16, AU-16.17, AU-16.18, AU-16.19, AU-16.20, AU-16.21, AU-16.22, AU-16.23, AU-16.24
  - Rows that bear on it
    - In [app-control-6.md](app-control-6.md): CS-06, SP-GE-28, SP-GE-29, SP-Q107, SP-GE-39
    - In [app-control-7.md](app-control-7.md): SP-GE-60, SP-GE-46, SP-GE-45, SP-GE-51, SP-Q102, LO-16, NW-09, NW-51, MA-1306, MA-1114, MA-Q18, RD-1010, RD-1015, RD-1018, RD-1020, RD-1021, RD-1027, HI-11, HI-61, PO-42, AS-2321, AS-2327, AS-7308, AS-7309
    - In [app-control-8.md](app-control-8.md): AS-7311, AS-7112, AS-6901
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The result of a Run

A Run and a child thread give data to the thing that started them. This feature is the Tool for that
result, the check of the value, and the reminder when the result is missing.

<!-- decisions:features AU-17 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AU-17** (feature, In, AFK, proof: scenario) Structured output from a thread (N) (T) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: `t3 thread start` or `send` with `--output-schema <file>` gives a JSON Schema. The agent returns data with `t3_submit_output`. `--wait --json` prints it.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/server/src/orchestration-v2/runOutput.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadManagementService.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/thread/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/thread/handlers.ts`
    - `.repos/t3code/apps/server/src/workflows/workflowAgent.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/project/tools.ts`
    - `.repos/t3code/apps/server/src/cli/thread.ts`
  - Acceptance lines
    - In [app-control-8.md](app-control-8.md): AU-17.1, AU-17.2, AU-17.3, AU-17.4, AU-17.5, AU-17.6, AU-17.7, AU-17.8, AU-17.9, AU-17.10, AU-17.11, AU-17.12, AU-17.13, AU-17.14, AU-17.15, AU-17.16, AU-17.17, AU-17.18, AU-17.19, AU-17.20, AU-17.21, AU-17.22, AU-17.23, AU-17.24, AU-17.25, AU-17.26, AU-17.27, AU-17.28, AU-17.29, AU-17.30, AU-17.31, AU-17.32
  - Rows that bear on it
    - In [app-control-8.md](app-control-8.md): HI-05, TO-50, WM-34, TO-A1, SL-27, MA-512, TO-51
    - In [app-control-5.md](app-control-5.md): TO-08
    - In [app-control-3.md](app-control-3.md): TO-11
    - In [app-control-9.md](app-control-9.md): MA-525, TO-52, TO-A2, TO-A3, TO-41, TO-24, TO-60, AM-08, AM-11, CM-12, WM-23, CM-15, WM-52, MA-509, MA-515, HT-804, HT-808, AS-7312, AS-7313, AS-7314, WM-43, WR-54, AS-311, WE-14, MA-325, MA-1023
    - In [app-control-4.md](app-control-4.md): TO-40, WM-41
    - In [app-control-10.md](app-control-10.md): RD-301, RD-327, RD-1239, RD-1308, RD-1641, AS-3002, AS-5301, AS-7014, AS-7702
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The days of a conversation

Workflows make many threads that nobody opens again. This feature is the setting for the days that Cogwork
keeps the conversation of the thread of a Run, and the removal.

<!-- decisions:features AU-22 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AU-22** (feature, In, AFK, proof: scenario) Days that Cogwork keeps the conversation of the thread of a Run (S) (+) · Reason: SS-02, SET-22 of #1709. For the machine only. The default is 30, and "never" is a value · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1709#issuecomment-7745832086)
  - Acceptance lines
    - In [app-control-10.md](app-control-10.md): AU-22.1, AU-22.2, AU-22.3, AU-22.4, AU-22.5, AU-22.6, AU-22.7, AU-22.8, AU-22.9, AU-22.10, AU-22.11, AU-22.12, AU-22.13, AU-22.14, AU-22.15, AU-22.16, AU-22.17, AU-22.18, AU-22.19, AU-22.20, AU-22.21, AU-22.22, AU-22.23, AU-22.24, AU-22.25, AU-22.26, AU-22.27, AU-22.28, AU-22.29, AU-22.30, AU-22.31, AU-22.32, AU-22.33, AU-22.34, AU-22.35, AU-22.36, AU-22.37, AU-22.38
  - Rows that bear on it
    - In [app-control-10.md](app-control-10.md): SET-22
    - In [app-control-11.md](app-control-11.md): SS-02, SS-22, CM-14, SS-01, SS-06, SS-33, SS-55, SS-A1, SS-A2, GC-34, RD-1403, IN-06, SET-01, MA-1116, WR-D8, SP-FR-102, SP-FR-103, SP-FR-104, SP-FR-105, AS-7315, AS-7316, AS-7317, SP-FR-115, WR-Q3, LP-216, AS-3211
    - In [app-control-9.md](app-control-9.md): WM-52
    - In [app-control-7.md](app-control-7.md): MA-1306, MA-Q18
    - In [app-control-4.md](app-control-4.md): WM-07
    - In [app-control-12.md](app-control-12.md): AS-7007, AS-7804, AS-7318
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this spec

These features have a different answer than In.

<!-- decisions:out-of-scope AU-09, AU-10, AU-11 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AU-09** (feature, Later, AFK, proof: none, the answer is Later) Cogwork as an MCP server for outside agents · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: Claude Code, Codex, ChatGPT, or a bot connects to `/mcp` with OAuth. It reads projects and threads, and starts, messages, and stops threads up to the permission that the person grants.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/outside-agents.md`
    - `.repos/t3code/apps/server/src/mcp/McpHttpServer.ts`
- **AU-10** (feature, Later, AFK, proof: none, the answer is Later) Events for bots · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A bot polls, streams, or gets webhooks for turn, approval, and workflow events.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/outside-agents.md`
    - `.repos/t3code/apps/server/src/mcp/McpWebhookTransport.ts`
- **AU-11** (feature, Later, AFK, proof: none, the answer is Later) Setup dialog for another app · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A palette command shows the steps to connect each app to the MCP server.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/outside-agents.md`
    - `.repos/t3code/apps/web/src/components/mcp/UseInAnotherAppDialog.tsx`
<!-- prettier-ignore-end -->
<!-- decisions:end -->
