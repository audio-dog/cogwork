# The commands of the CLI

`cogwork` is the command line tool of Cogwork. This area has its commands for Workflows and Runs, for
threads, and for the daemon and the Projects. A person uses them in a terminal.

The CLI has no UI prototype. Its commands, its flags and its words come from the rows, and then from the
CLI of t3code. The command that drafts a bug report, the daemon as a service, and the flag for structured
output are in the area of the control of the app. The words are those of the glossaries.

## Workflow commands

A person or a script reads and changes the Workflows, starts and stops a Run, follows a Run, and starts a
Work item over, with no window.

<!-- decisions:features AU-08 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AU-08** (feature, In, AFK, proof: scenario) Workflow commands in the CLI · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: `t3 workflow start`, `list`, `show`, `resume`, `cancel`, `questions`, `signal`, `withdraw`, `hooks`, `store`.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/workflows.md`
    - `.repos/t3code/apps/server/src/cli/workflow.ts`
    - `.repos/t3code/apps/server/src/cli/thread.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/workflow/handlers.ts`
    - `.repos/t3code/apps/server/src/workflows/Workflows.ts`
  - Acceptance lines
    - In [cli-commands-2.md](cli-commands-2.md): AU-08.1, AU-08.2, AU-08.3, AU-08.4, AU-08.5, AU-08.6, AU-08.7, AU-08.8, AU-08.9, AU-08.10, AU-08.11, AU-08.12, AU-08.13, AU-08.14, AU-08.15, AU-08.16, AU-08.17, AU-08.18, AU-08.19, AU-08.20, AU-08.21, AU-08.22, AU-08.23, AU-08.24, AU-08.25, AU-08.26, AU-08.27, AU-08.28, AU-08.29, AU-08.30, AU-08.31, AU-08.32, AU-08.33, AU-08.34, AU-08.35, AU-08.36, AU-08.37, AU-08.38, AU-08.39, AU-08.40, AU-08.41, AU-08.42, AU-08.43, AU-08.44, AU-08.45, AU-08.46, AU-08.47, AU-08.48, AU-08.49, AU-08.50, AU-08.51, AU-08.52, AU-08.53, AU-08.54, AU-08.55, AU-08.56, AU-08.57, AU-08.58, AU-08.59, AU-08.60
    - In [cli-commands-3.md](cli-commands-3.md): AU-08.61, AU-08.62, AU-08.63, AU-08.64, AU-08.65, AU-08.66, AU-08.67, AU-08.68, AU-08.69, AU-08.70, AU-08.71, AU-08.72, AU-08.73, AU-08.74, AU-08.75, AU-08.76, AU-08.77, AU-08.78, AU-08.79, AU-08.80, AU-08.81
  - Rows that bear on it
    - In [app-control-3.md](app-control-3.md): WM-70, WM-35, WM-A11, WM-22
    - In [app-control-6.md](app-control-6.md): CS-06
    - In [cli-commands-3.md](cli-commands-3.md): WM-05, WM-01, WM-46, WR-Q2, MA-323, WE-112, WE-115, WE-118, WE-119, WE-Q13, WE-Q14, DL-06, MA-517
    - In [automation-schedule-triggers-3.md](automation-schedule-triggers-3.md): WM-04, WM-32
    - In [automation-schedule-triggers-12.md](automation-schedule-triggers-12.md): WM-08, WM-37
    - In [automation-schedule-triggers-4.md](automation-schedule-triggers-4.md): WM-20, WM-21, MA-511, MA-513
    - In [app-control-4.md](app-control-4.md): WM-41, WM-47, WM-55, CM-03, AS-2920, AS-2921
    - In [app-control-9.md](app-control-9.md): WM-52
    - In [cli-commands-4.md](cli-commands-4.md): GC-32, SS-51, SS-52, SS-58, DA-02, RD-101, RD-134, RD-137, RD-140, RD-147, RD-148, RD-149, RD-511, RD-513, RD-515, RD-516, RD-519, RD-520, RD-522, RD-524, RD-525, RD-531, RD-552, RD-555, RD-556, RD-557, RD-558, RD-562, RD-563, AS-7201, AS-7202
    - In [automation-schedule-triggers-15.md](automation-schedule-triggers-15.md): GC-74
    - In [automation-schedule-triggers-14.md](automation-schedule-triggers-14.md): RD-521
    - In [automation-schedule-triggers-8.md](automation-schedule-triggers-8.md): AS-2911, AS-2914, AS-2916
    - In [cli-commands-5.md](cli-commands-5.md): AS-7203, AS-7204, RD-102, RD-112, RD-135, RD-1637, RD-1828, DL-14, CS-05, AS-7002, AS-7003, NW-06, WM-50, AS-7119, AS-7212, AS-7213, AS-7214, AS-2337
    - In [app-control-5.md](app-control-5.md): AS-7009, WR-65, AS-7010, AS-7011
    - In [automation-schedule-triggers-6.md](automation-schedule-triggers-6.md): AS-7008
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Thread commands

A script gives work to an agent and gets the reply. It starts a thread, sends a message, and reads the
threads of a Project.

<!-- decisions:features AU-12 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AU-12** (feature, In, AFK, proof: scenario) Thread commands in the CLI · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: On the host: `t3 thread start`, `send`, `show`, `list`, with `--wait`, `--json`, `--worktree`, `--provider`, `--model`.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/outside-agents.md`
    - `.repos/t3code/apps/server/src/cli/thread.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/project/handlers.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/orchestrator/handlers.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/thread/handlers.ts`
    - `.repos/t3code/apps/server/src/mcp/OrchestratorMcpService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadLaunchService.ts`
  - Acceptance lines
    - In [cli-commands-5.md](cli-commands-5.md): AU-12.1, AU-12.2, AU-12.3
    - In [cli-commands-6.md](cli-commands-6.md): AU-12.4, AU-12.5, AU-12.6, AU-12.7, AU-12.8, AU-12.9, AU-12.10, AU-12.11, AU-12.12, AU-12.13, AU-12.14, AU-12.15, AU-12.16, AU-12.17, AU-12.18, AU-12.19, AU-12.20, AU-12.21, AU-12.22, AU-12.23, AU-12.24, AU-12.25, AU-12.26, AU-12.27, AU-12.28, AU-12.29, AU-12.30, AU-12.31, AU-12.32, AU-12.33, AU-12.34, AU-12.35, AU-12.36, AU-12.37, AU-12.38, AU-12.39, AU-12.40, AU-12.41, AU-12.42, AU-12.43, AU-12.44, AU-12.45, AU-12.46, AU-12.47, AU-12.48
    - In [cli-commands-7.md](cli-commands-7.md): AU-12.49, AU-12.50, AU-12.51, AU-12.52, AU-12.53, AU-12.54, AU-12.55, AU-12.56, AU-12.57, AU-12.58, AU-12.59, AU-12.60, AU-12.61, AU-12.62, AU-12.63, AU-12.64, AU-12.65, AU-12.66, AU-12.67, AU-12.68, AU-12.69, AU-12.70, AU-12.71, AU-12.72, AU-12.73, AU-12.74, AU-12.75, AU-12.76, AU-12.77, AU-12.78, AU-12.79, AU-12.80, AU-12.81, AU-12.82, AU-12.83
  - Rows that bear on it
    - In [app-control-6.md](app-control-6.md): CS-06
    - In [cli-commands-3.md](cli-commands-3.md): WM-01, WR-Q2, MA-323
    - In [cli-commands-7.md](cli-commands-7.md): CM-02, CM-10, CM-30, HI-46, HI-A8, HA-02, HA-03, HA-22
    - In [app-control-4.md](app-control-4.md): CM-03, CM-11, HI-02, HI-25
    - In [app-control-9.md](app-control-9.md): CM-12, AS-7313
    - In [app-control-3.md](app-control-3.md): TO-10
    - In [cli-commands-8.md](cli-commands-8.md): HA-23, SP-03, SET-20, PM-04, PM-07, PM-21, PM-28, PF-05, GC-01, GC-06, GC-13, GC-14, GC-19, SP-WT-83, SP-TH-88, MA-1004, DA-08, AS-7205, AS-7206, AS-7215, AS-7216
    - In [cli-commands-4.md](cli-commands-4.md): SS-51, DA-02
    - In [cli-commands-5.md](cli-commands-5.md): AS-7204, CS-05, AS-2337
    - In [automation-schedule-triggers-4.md](automation-schedule-triggers-4.md): PM-31
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Daemon and Project commands

A person starts the daemon with no window, sees its state, adds and removes a Project, opens a folder in
the desktop app, and inspects the Data folder.

<!-- decisions:features AU-13 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AU-13** (feature, In, AFK, proof: scenario) Daemon and Project commands in the CLI · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: `t3`, `t3 serve`, `t3 app <path>`, `t3 project add`, `t3 doctor`, `t3 update`. Changed: `t3 project` also has `remove` and `rename`. They were in the old commit. Evidence: S `srv/cli/project.ts`.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/cli.md`
    - `.repos/t3code/apps/server/src/cli/server.ts`
    - `.repos/t3code/apps/server/src/serverOwnership.ts`
    - `.repos/t3code/apps/server/src/cli/project.ts`
    - `.repos/t3code/apps/server/src/cli/runningServer.ts`
    - `.repos/t3code/apps/server/src/project/ProjectService.ts`
    - `.repos/t3code/apps/server/src/cli/app.ts`
    - `.repos/t3code/apps/desktop/src/app/DesktopAppActivation.ts`
    - `.repos/t3code/apps/web/src/desktopAppActivation.ts`
    - `.repos/t3code/apps/web/src/hooks/useOpenLocalWorkspace.ts`
    - `.repos/t3code/apps/server/src/cli/doctor.ts`
    - `.repos/t3code/apps/server/src/persistence/DatabaseMaintenance.ts`
    - `.repos/t3code/apps/server/src/binCli.ts`
    - `.repos/t3code/apps/server/src/workspace/WorkspacePaths.ts`
    - `.repos/t3code/apps/server/src/workspace/WorkspaceFolders.ts`
    - `.repos/t3code/packages/shared/src/desktopAppControl.ts`
    - `.repos/t3code/apps/web/src/components/desktop/DesktopAppActivationCoordinator.tsx`
  - Acceptance lines
    - In [cli-commands-8.md](cli-commands-8.md): AU-13.1, AU-13.2, AU-13.3, AU-13.4, AU-13.5, AU-13.6, AU-13.7, AU-13.8, AU-13.9, AU-13.10, AU-13.11, AU-13.12, AU-13.13, AU-13.14, AU-13.15
    - In [cli-commands-9.md](cli-commands-9.md): AU-13.16, AU-13.17, AU-13.18, AU-13.19, AU-13.20, AU-13.21, AU-13.22, AU-13.23, AU-13.24, AU-13.25, AU-13.26, AU-13.27, AU-13.28, AU-13.29, AU-13.30, AU-13.31, AU-13.32, AU-13.33, AU-13.34, AU-13.35, AU-13.36, AU-13.37, AU-13.38, AU-13.39, AU-13.40, AU-13.41, AU-13.42, AU-13.43, AU-13.44, AU-13.45, AU-13.46, AU-13.47, AU-13.48, AU-13.49, AU-13.50, AU-13.51, AU-13.52, AU-13.53, AU-13.54, AU-13.55, AU-13.56, AU-13.57, AU-13.58, AU-13.59, AU-13.60, AU-13.61, AU-13.62, AU-13.63
    - In [cli-commands-10.md](cli-commands-10.md): AU-13.64, AU-13.65, AU-13.66, AU-13.67, AU-13.68, AU-13.69
  - Rows that bear on it
    - In [app-control-6.md](app-control-6.md): CS-06, AS-7306
    - In [cli-commands-10.md](cli-commands-10.md): PF-12, SP-PR-219, FS-D1, PM-01, PM-06, PM-18, PM-39, WM-28, MA-Q17, DA-01, DA-03, DA-06, SET-24, TM-05, SS-A7, GC-04, RD-103, RD-107, RD-108, RD-113, RD-116, RD-120, RD-136, RD-138, RD-141, RD-142, RD-143, RD-145, RD-146
    - In [app-control-3.md](app-control-3.md): PM-05, PM-09, PM-11, PM-12, PM-19, PM-A2
    - In [cli-commands-8.md](cli-commands-8.md): PM-07
    - In [automation-schedule-triggers-13.md](automation-schedule-triggers-13.md): PM-34
    - In [cli-commands-5.md](cli-commands-5.md): WM-50, DL-14, RD-102, AS-7212, AS-2337
    - In [app-control-7.md](app-control-7.md): PO-42
    - In [cli-commands-4.md](cli-commands-4.md): DA-02, GC-32, RD-137
    - In [cli-commands-11.md](cli-commands-11.md): RD-150, RD-151, RD-501, RD-503, RD-507, RD-532, RD-535, RD-539, RD-540, RD-550, RD-551, RD-1005, RD-2018, AS-7207, AS-7208, AS-7209, AS-7210, AS-7211, RD-104, RD-117, RD-132, RD-234, SET-02, SF-02, AS-3703, AS-3804, AS-3805, AS-3806
    - In [automation-schedule-triggers-6.md](automation-schedule-triggers-6.md): AS-7008
    - In [automation-schedule-triggers-8.md](automation-schedule-triggers-8.md): AS-7015
    - In [cli-commands-12.md](cli-commands-12.md): AS-7217, AS-7603
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this spec

These features have a different answer than In.

<!-- decisions:out-of-scope AU-20, AU-21 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AU-20** (feature, Later, AFK, proof: none, the answer is Later) Force stop from an outside client (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: An outside MCP client force stops a run that ignored Stop (`t3_thread_force_stop`).
  - Files of t3code to read before the build
    - `.repos/t3code/apps/server/src/mcp/toolkits/orchestrator/tools.ts`
- **AU-21** (feature, Later, AFK, proof: none, the answer is Later) Other CLI commands (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
