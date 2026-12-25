# Schedules and Triggers

This area is how work starts in Cogwork with no person there. A **Workflow** has one or more
**Triggers**, and each Trigger is an entry of the Trigger catalog. The area has the schedules, the
message that a schedule sends to a chat thread, the place where a chat thread shows its schedules, and
the Tool with which an agent makes a schedule. It also has the section "When" of the Workflow editor.

In t3code, a scheduled task and a workflow are two things. In Cogwork they are one thing (WM-04). The
other parts of the Workflow editor, the life of a Run, and the queue "Needs you" are in the other areas
of this spec. The words are those of the glossaries.

## Scheduled tasks

A person wants the same work each morning, or one time at a later moment. This feature is the Workflow
that has a schedule, in its two forms, and the acts of a person on it.

<!-- decisions:features AU-01 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AU-01** (feature, In, AFK, proof: scenario) Scheduled tasks · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: Settings make a task: a prompt, a schedule (recurring or once), and a destination (new thread each run, one thread, or one thread with a new session). The person pauses, resumes, runs now, or deletes it.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/project-settings.md`
    - `.repos/t3code/apps/web/src/components/settings/ScheduledTasksSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/scheduledTasksSettings.logic.ts`
    - `.repos/t3code/apps/server/src/scheduledTasks/ScheduledTaskService.ts`
    - `.repos/t3code/apps/server/src/scheduledTasks/Schedule.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadManagementService.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderRuntimeRecoveryService.ts`
    - `.repos/t3code/apps/web/src/components/chat/V2LifecycleRow.tsx`
  - Acceptance lines
    - In [automation-schedule-triggers-2.md](automation-schedule-triggers-2.md): AU-01.1, AU-01.2, AU-01.3, AU-01.4, AU-01.5, AU-01.6, AU-01.7, AU-01.8, AU-01.9, AU-01.10, AU-01.11, AU-01.12, AU-01.13, AU-01.14, AU-01.15, AU-01.16, AU-01.17, AU-01.18, AU-01.19, AU-01.20, AU-01.21, AU-01.22, AU-01.23, AU-01.24, AU-01.25, AU-01.26, AU-01.27, AU-01.28, AU-01.29, AU-01.30, AU-01.31, AU-01.81, AU-01.32, AU-01.33, AU-01.34, AU-01.35, AU-01.36, AU-01.37, AU-01.38, AU-01.39, AU-01.40, AU-01.41, AU-01.42, AU-01.43, AU-01.44, AU-01.45, AU-01.46, AU-01.47, AU-01.48, AU-01.49, AU-01.50, AU-01.51, AU-01.52, AU-01.53
    - In [automation-schedule-triggers-3.md](automation-schedule-triggers-3.md): AU-01.54, AU-01.55, AU-01.56, AU-01.57, AU-01.58, AU-01.59, AU-01.60, AU-01.61, AU-01.62, AU-01.63, AU-01.64, AU-01.65, AU-01.66, AU-01.67, AU-01.68, AU-01.69, AU-01.70, AU-01.71, AU-01.72, AU-01.73, AU-01.74, AU-01.75, AU-01.76, AU-01.77, AU-01.78, AU-01.79, AU-01.80
  - Rows that bear on it
    - In [automation-schedule-triggers-3.md](automation-schedule-triggers-3.md): WM-04, WM-36, WM-60, WM-32, WE-4, WE-6, WE-11, WE-12, WE-16, WE-19, WE-72, WE-73, WE-74, WE-97, WE-Q8
    - In [automation-schedule-triggers-4.md](automation-schedule-triggers-4.md): WE-Q9, WM-20, WM-21, WM-26, WM-A12, NW-33, MA-511, MA-513, MA-537, PM-15, PM-26, PM-31, SL-03, HI-26, SL-10, SL-33, CM-08, HI-55, CM-05, CM-22
    - In [app-control-4.md](app-control-4.md): WM-07, WM-47, HI-25, CM-11, AS-2920, AS-2921
    - In [app-control-3.md](app-control-3.md): WM-22, WM-35
    - In [automation-schedule-triggers-5.md](automation-schedule-triggers-5.md): PH-12, PO-04, LO-14, RD-1206, AS-2901, AS-2902, AS-2903, AS-2904, AS-2905, AS-2906, AS-2910, AS-2915, AS-2919, AS-2922, AS-2924, WE-10, WE-13, WE-15, WE-87, MA-520, MA-519, WE-5, WE-Q1, SP-GE-35, AS-2925
    - In [app-control-9.md](app-control-9.md): WE-14
    - In [automation-schedule-triggers-6.md](automation-schedule-triggers-6.md): RD-2104, MA-328, SP-A2, AS-7008
    - In [app-control-5.md](app-control-5.md): AS-7009
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Scheduled tasks of a thread

A person who opens a chat thread sees which Workflows send a message to it, and which message came from
a Workflow.

<!-- decisions:features AU-03 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AU-03** (feature, In, AFK, proof: scenario) Scheduled tasks of a thread · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A panel in the thread lists the scheduled tasks that send to this thread.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/ThreadAutomationsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/chat/TimelineUserMessageRow.tsx`
    - `.repos/t3code/apps/web/src/components/chat/QueuedRunsControl.tsx`
    - `.repos/t3code/apps/web/src/components/settings/scheduledTasksSettings.logic.ts`
  - Acceptance lines
    - In [automation-schedule-triggers-6.md](automation-schedule-triggers-6.md): AU-03.1, AU-03.2, AU-03.3, AU-03.4, AU-03.5, AU-03.6, AU-03.7, AU-03.8, AU-03.9, AU-03.10, AU-03.11, AU-03.12, AU-03.13, AU-03.14, AU-03.15, AU-03.16, AU-03.17
  - Rows that bear on it
    - In [automation-schedule-triggers-4.md](automation-schedule-triggers-4.md): CM-08, HI-26, SL-10
    - In [automation-schedule-triggers-3.md](automation-schedule-triggers-3.md): WM-04, WM-60
    - In [automation-schedule-triggers-6.md](automation-schedule-triggers-6.md): LP-132, LP-234, WE-106, WE-107, WR-79, LP-227, WM-30, AS-2907, AS-2908, AS-2909, SP-AP-45, AS-303
    - In [app-control-4.md](app-control-4.md): CM-11, AS-2920
    - In [automation-schedule-triggers-5.md](automation-schedule-triggers-5.md): WE-5, SP-GE-35
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The agent schedules a task

A person can ask the agent of a chat thread for a schedule, in place of the editor. The agent uses the
Tool `workflows`, and the thread shows what the agent changed.

<!-- decisions:features AU-04 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AU-04** (feature, In, AFK, proof: scenario) The agent schedules a task (T) · Reason: Change (2026-12-14): A schedule is a Workflow, so the `workflows` Tool does it. A change needs Full access outside plan mode (TO-09). · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697) [3](https://github.com/audio-dog/cogwork/issues/1527#issuecomment-7717873928) [4](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7717884709)
  - In t3code: The agent makes, lists, runs, and deletes scheduled tasks with tools (`schedule_task`).
  - Files of t3code to read before the build
    - `.repos/t3code/apps/server/src/scheduledTasks/ScheduledTaskService.ts`
    - `.repos/t3code/apps/server/src/mcp/OrchestratorMcpService.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/orchestrator/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/orchestrator/handlers.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/thread/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/thread/handlers.ts`
    - `.repos/t3code/packages/contracts/src/orchestratorMcp.ts`
  - Acceptance lines
    - In [automation-schedule-triggers-6.md](automation-schedule-triggers-6.md): AU-04.49, AU-04.50, AU-04.51, AU-04.52
    - In [automation-schedule-triggers-7.md](automation-schedule-triggers-7.md): AU-04.53, AU-04.1, AU-04.2, AU-04.3, AU-04.4, AU-04.5, AU-04.6, AU-04.7, AU-04.8, AU-04.9, AU-04.10, AU-04.11, AU-04.12, AU-04.13, AU-04.14, AU-04.15, AU-04.16, AU-04.17, AU-04.18, AU-04.19, AU-04.20, AU-04.21, AU-04.22, AU-04.23, AU-04.24, AU-04.25, AU-04.26, AU-04.27, AU-04.28, AU-04.29, AU-04.30, AU-04.31, AU-04.32, AU-04.33, AU-04.34, AU-04.35, AU-04.36, AU-04.37, AU-04.38, AU-04.39, AU-04.40, AU-04.41, AU-04.42, AU-04.43, AU-04.44, AU-04.45, AU-04.46, AU-04.47, AU-04.48
  - Rows that bear on it
    - In [app-control-3.md](app-control-3.md): TO-09, TO-11, WM-70, WM-22, WM-35, AM-02, AM-03
    - In [automation-schedule-triggers-3.md](automation-schedule-triggers-3.md): WM-04, WM-60
    - In [automation-schedule-triggers-7.md](automation-schedule-triggers-7.md): WM-A13, SP-11, WE-100, WE-101
    - In [automation-schedule-triggers-8.md](automation-schedule-triggers-8.md): WE-102, WE-103, WE-104, WE-105, WE-G4, WE-Q3, WE-Q12, AS-2911, AS-2914, AS-2916, WE-18, WE-84, WE-Q4, AS-2923, WE-95, AS-7015
    - In [automation-schedule-triggers-6.md](automation-schedule-triggers-6.md): WR-79
    - In [automation-schedule-triggers-4.md](automation-schedule-triggers-4.md): WM-20, WM-21, MA-511, MA-513, MA-537
    - In [app-control-4.md](app-control-4.md): TO-22, TO-23, AS-2921, AS-7302
    - In [automation-schedule-triggers-5.md](automation-schedule-triggers-5.md): WE-Q1, MA-520, SP-GE-35, AS-2924, AS-2925
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The Triggers of a Workflow

The Triggers decide when a Workflow starts a Run, and for which Work item. This feature has the
section "When" of the editor and the observation of each Trigger source.

<!-- decisions:features AU-07a -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AU-07a** (feature, In, AFK, proof: scenario) Triggers: interval, time of day, new issue, new pull request · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A workflow starts on an interval, at a time of day, on a webhook, or on a new issue or pull request.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/workflows.md`
    - `.repos/t3code/apps/server/src/workflows/triggers.ts`
    - `.repos/t3code/apps/server/src/workflows/WorkflowEngine.ts`
    - `.repos/t3code/apps/server/src/workflows/WorkflowForge.ts`
    - `.repos/t3code/apps/server/src/scheduledTasks/Schedule.ts`
    - `.repos/t3code/apps/server/src/scheduledTasks/ScheduledTaskService.ts`
  - Acceptance lines
    - In [automation-schedule-triggers-8.md](automation-schedule-triggers-8.md): AU-07a.116, AU-07a.117, AU-07a.118, AU-07a.119, AU-07a.120, AU-07a.121, AU-07a.122, AU-07a.123, AU-07a.124, AU-07a.125, AU-07a.126, AU-07a.127, AU-07a.128, AU-07a.129, AU-07a.130, AU-07a.131, AU-07a.132, AU-07a.133, AU-07a.134, AU-07a.135, AU-07a.136, AU-07a.137
    - In [automation-schedule-triggers-9.md](automation-schedule-triggers-9.md): AU-07a.138, AU-07a.139, AU-07a.1, AU-07a.2, AU-07a.3, AU-07a.4, AU-07a.5, AU-07a.6, AU-07a.7, AU-07a.8, AU-07a.9, AU-07a.10, AU-07a.11, AU-07a.12, AU-07a.13, AU-07a.14, AU-07a.15, AU-07a.16, AU-07a.17, AU-07a.18, AU-07a.19, AU-07a.20, AU-07a.21, AU-07a.22, AU-07a.23, AU-07a.24, AU-07a.25, AU-07a.26, AU-07a.27, AU-07a.28, AU-07a.29, AU-07a.30, AU-07a.31, AU-07a.32, AU-07a.33, AU-07a.34, AU-07a.35, AU-07a.36, AU-07a.37, AU-07a.38, AU-07a.39, AU-07a.40, AU-07a.41, AU-07a.42, AU-07a.43, AU-07a.44, AU-07a.45, AU-07a.46, AU-07a.47
    - In [automation-schedule-triggers-10.md](automation-schedule-triggers-10.md): AU-07a.48, AU-07a.49, AU-07a.50, AU-07a.51, AU-07a.52, AU-07a.53, AU-07a.54, AU-07a.55, AU-07a.56, AU-07a.57, AU-07a.58, AU-07a.59, AU-07a.60, AU-07a.61, AU-07a.62, AU-07a.63, AU-07a.64, AU-07a.65, AU-07a.66, AU-07a.67, AU-07a.68, AU-07a.69, AU-07a.70, AU-07a.71, AU-07a.72, AU-07a.73, AU-07a.74, AU-07a.75, AU-07a.76, AU-07a.77, AU-07a.78, AU-07a.79, AU-07a.80, AU-07a.81, AU-07a.82, AU-07a.83, AU-07a.84, AU-07a.85, AU-07a.86, AU-07a.87, AU-07a.88, AU-07a.89, AU-07a.90, AU-07a.91, AU-07a.92, AU-07a.93, AU-07a.94, AU-07a.95, AU-07a.96, AU-07a.97
    - In [automation-schedule-triggers-11.md](automation-schedule-triggers-11.md): AU-07a.98, AU-07a.99, AU-07a.100, AU-07a.101, AU-07a.102, AU-07a.103, AU-07a.104, AU-07a.105, AU-07a.106, AU-07a.107, AU-07a.108, AU-07a.109, AU-07a.110, AU-07a.111, AU-07a.112, AU-07a.113, AU-07a.114, AU-07a.115
  - Rows that bear on it
    - In [automation-schedule-triggers-3.md](automation-schedule-triggers-3.md): WM-32, WM-36, WE-19, WM-04
    - In [automation-schedule-triggers-11.md](automation-schedule-triggers-11.md): NW-30, SP-08, WE-30, WE-31, WE-32, WE-33, WE-34, WE-35, WE-36, WE-37, WE-38, WE-39, WE-40, WE-41, WE-42, WE-25, WE-27, WE-G8, WE-Q11, MA-322
    - In [automation-schedule-triggers-12.md](automation-schedule-triggers-12.md): MA-518, MA-508, WM-02, WM-08, WM-27, WM-31, WM-33, WM-37, WM-38, WM-39, WM-A15, MA-510, MA-514, NW-01, NW-20, NW-21, NW-23, NW-25, NW-31, NW-32, NW-42, NW-50, NW-60, NW-61, NW-A2, NW-A3
    - In [automation-schedule-triggers-4.md](automation-schedule-triggers-4.md): MA-537, MA-513, WM-A12, NW-33, PM-26, CM-08, WM-20
    - In [app-control-3.md](app-control-3.md): WM-22, NW-08
    - In [automation-schedule-triggers-6.md](automation-schedule-triggers-6.md): WM-30, RD-2104, MA-328, SP-A2
    - In [app-control-8.md](app-control-8.md): WM-34, TO-51
    - In [automation-schedule-triggers-13.md](automation-schedule-triggers-13.md): MA-523, MA-528, MA-529, MA-531, OS-01, MA-702, MA-1107, MA-1108, MA-1132, TO-07, TO-32, SL-11, PM-25, PM-27, PM-34, PD-16, GC-72, CS-11, CS-12, CS-15, DL-07, DL-15
    - In [automation-schedule-triggers-14.md](automation-schedule-triggers-14.md): FG-05, RD-324, RD-521, RD-721, RD-1201, RD-1202, RD-1203, RD-1204, RD-1205, RD-1207, RD-1208, RD-1209, RD-1210, RD-1211, RD-1212, RD-1213, RD-1214, RD-1215, RD-1216, RD-1217, RD-1218, RD-1243, RD-1255, RD-1508, RD-1509, RD-1510, RD-1724, RD-1738, RD-1742, RD-1746, RD-1747, RD-1812, AS-2912, AS-2913, AS-2918, MA-1308, WE-26, AS-2917, OS-02
    - In [automation-schedule-triggers-5.md](automation-schedule-triggers-5.md): RD-1206, MA-519, AS-2904, AS-2919, SP-GE-35
    - In [app-control-9.md](app-control-9.md): WE-14, WR-54
    - In [app-control-5.md](app-control-5.md): WR-65, AS-7010
    - In [automation-schedule-triggers-15.md](automation-schedule-triggers-15.md): MA-536, NW-A1, NW-03, AS-7402, RD-731, RD-111, RD-139, RD-213, RD-215, RD-233, RD-306, RD-404, RD-509, RD-544, RD-545, GC-74, MA-Q2, AS-7709, HT-1105, PM-20, PM-22, PM-23, AS-5101, WI-02, CM-07, CS-14, MA-526
    - In [app-control-4.md](app-control-4.md): WM-07, NW-22
    - In [automation-schedule-triggers-16.md](automation-schedule-triggers-16.md): NW-11, NW-24, NW-43, NW-62, OS-03, OS-06, MA-530, RD-1501, RD-1511, RD-1702, RD-1709, RD-1714, RD-1716, RD-1721, RD-1722, RD-1723, RD-1737, RD-1739, RD-1741, RD-1743, RD-1745, RD-1801, RD-1219, RD-1220, RD-1222, RD-1223, RD-1225, RD-1226, RD-1431, RD-1432, AS-7023, AS-7122
    - In [deletion-engine.md](deletion-engine.md): RD-1717, RD-1749, AS-7502
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this spec

These features have a different answer than In.

<!-- decisions:out-of-scope AU-02, AU-07b -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AU-02** (feature, Later, AFK, proof: none, the answer is Later) Webhook automations · Reason: A public URL needs a relay · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A task runs when an HTTP request arrives. It has a URL that rotates, prompt placeholders, a signature check, filters, duplicate keys, and a deliveries log.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/project-settings.md`
    - `.repos/t3code/apps/server/src/scheduledTasks/webhookRoute.ts`
- **AU-07b** (feature, Later, AFK, proof: none, the answer is Later) Trigger: webhook · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A workflow starts on an interval, at a time of day, on a webhook, or on a new issue or pull request.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/workflows.md`
    - `.repos/t3code/apps/server/src/workflows/triggers.ts`
<!-- prettier-ignore-end -->
<!-- decisions:end -->
