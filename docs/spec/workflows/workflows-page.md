# The Runs, "Needs you" and the Workflows in the main layout

This area is where a person sees the work that Cogwork does with no person there. A **Run** has a
**thread**, and the threads of the Runs are in the one list of the left sidebar, together with the chat
threads. The filters of that list find the Runs and the things that wait for the person. The area also
has the Run banner above the thread of a Run, the page of one **Work item**, and the frame in which a
person opens the Workflows.

In t3code, the Workflows are a page with the tabs "Needs you", "All runs" and "Definitions". Cogwork has
no such page. The editor of a Workflow and the life of a Run are in the part "Workflow editor" of this
spec, and the start of a Run is in the part "Schedules and Triggers". The words are those of the
glossaries.

## The Runs and "Needs you"

A person wants to know two things: what the agents do now, and what waits for the person. This feature is
the filter row with its lists, the acts on a **Park** and on a shared problem, the Run banner, the frame
of the Workflows, and the page that says why a Work item gets no Run.

<!-- decisions:features AU-06 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **AU-06** (feature, In, AFK, proof: scenario) Workflows page with a "Needs you" queue · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A page lists runs under Needs you, Running, and All. The person opens the agent threads, answers questions, resumes, cancels, and edits definitions.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/workflows.md`
    - `.repos/t3code/apps/web/src/components/workflows/WorkflowsPage.tsx`
    - `.repos/t3code/apps/web/src/components/workflows/WorkflowInbox.tsx`
    - `.repos/t3code/apps/web/src/components/workflows/workflowInbox.logic.ts`
    - `.repos/t3code/apps/web/src/components/workflows/WorkflowRunFeed.tsx`
    - `.repos/t3code/apps/web/src/components/workflows/WorkflowRunsAbout.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPalette.tsx`
    - `.repos/t3code/apps/server/src/workflows/WorkflowEngine.ts`
    - `.repos/t3code/apps/web/src/components/workflows/WorkflowThreadPane.tsx`
    - `.repos/t3code/apps/web/src/components/workflows/WorkflowRunProgress.tsx`
    - `.repos/t3code/apps/web/src/components/workflows/WorkflowsEmpty.tsx`
  - Acceptance lines
    - In [workflows-page-2.md](workflows-page-2.md): AU-06.1, AU-06.2, AU-06.3, AU-06.4, AU-06.5, AU-06.6, AU-06.7, AU-06.8, AU-06.9, AU-06.10, AU-06.11, AU-06.12, AU-06.13, AU-06.14, AU-06.15, AU-06.16, AU-06.17, AU-06.18, AU-06.19, AU-06.20, AU-06.21, AU-06.22, AU-06.23, AU-06.24, AU-06.25, AU-06.26, AU-06.27, AU-06.28, AU-06.29, AU-06.30, AU-06.31, AU-06.32, AU-06.33, AU-06.34, AU-06.35, AU-06.36, AU-06.37, AU-06.38, AU-06.39, AU-06.40, AU-06.41, AU-06.42, AU-06.43, AU-06.44, AU-06.45, AU-06.46, AU-06.47, AU-06.48, AU-06.49, AU-06.50, AU-06.51, AU-06.52, AU-06.53, AU-06.54, AU-06.55, AU-06.56, AU-06.57, AU-06.58, AU-06.59, AU-06.60, AU-06.61, AU-06.62, AU-06.63, AU-06.64, AU-06.65, AU-06.66, AU-06.67, AU-06.68, AU-06.69, AU-06.70
    - In [workflows-page-3.md](workflows-page-3.md): AU-06.71, AU-06.72, AU-06.73, AU-06.74, AU-06.75, AU-06.76, AU-06.77, AU-06.78, AU-06.79, AU-06.80, AU-06.81, AU-06.82, AU-06.83, AU-06.84, AU-06.85, AU-06.86, AU-06.87, AU-06.88, AU-06.89, AU-06.90, AU-06.91, AU-06.92, AU-06.93, AU-06.94, AU-06.95, AU-06.96, AU-06.97, AU-06.98, AU-06.99, AU-06.100, AU-06.101, AU-06.102, AU-06.103, AU-06.104, AU-06.105, AU-06.106, AU-06.107, AU-06.108, AU-06.109, AU-06.110, AU-06.111, AU-06.112, AU-06.113, AU-06.114, AU-06.115, AU-06.116, AU-06.117, AU-06.118, AU-06.119, AU-06.120, AU-06.121, AU-06.122, AU-06.123, AU-06.124, AU-06.125, AU-06.126, AU-06.127, AU-06.128, AU-06.129, AU-06.130, AU-06.131, AU-06.132, AU-06.133, AU-06.134, AU-06.135, AU-06.136, AU-06.137, AU-06.138
    - In [workflows-page-4.md](workflows-page-4.md): AU-06.139, AU-06.140, AU-06.141, AU-06.142, AU-06.143, AU-06.144, AU-06.145, AU-06.146, AU-06.147, AU-06.148, AU-06.149, AU-06.150, AU-06.151, AU-06.152, AU-06.153, AU-06.154, AU-06.155, AU-06.156, AU-06.157, AU-06.158, AU-06.159, AU-06.160, AU-06.161, AU-06.162, AU-06.163, AU-06.164, AU-06.165, AU-06.166, AU-06.167, AU-06.168, AU-06.169, AU-06.170, AU-06.171, AU-06.172, AU-06.173, AU-06.174, AU-06.175, AU-06.176, AU-06.177, AU-06.179, AU-06.180, AU-06.182, AU-06.183, AU-06.184, AU-06.185, AU-06.186, AU-06.187, AU-06.188, AU-06.189, AU-06.190, AU-06.191, AU-06.192, AU-06.193, AU-06.194, AU-06.195, AU-06.196, AU-06.197, AU-06.198, AU-06.199, AU-06.200, AU-06.201, AU-06.202, AU-06.203, AU-06.204, AU-06.205, AU-06.206, AU-06.207, AU-06.208, AU-06.209, AU-06.210
    - In [workflows-page-5.md](workflows-page-5.md): AU-06.211, AU-06.212, AU-06.213, AU-06.214, AU-06.215, AU-06.216, AU-06.217, AU-06.218, AU-06.219, AU-06.220, AU-06.221, AU-06.222, AU-06.223, AU-06.224, AU-06.225, AU-06.226, AU-06.227, AU-06.228, AU-06.229, AU-06.230, AU-06.231, AU-06.232, AU-06.233, AU-06.234, AU-06.235, AU-06.236, AU-06.237, AU-06.238, AU-06.239, AU-06.240, AU-06.241, AU-06.242, AU-06.243, AU-06.244, AU-06.245, AU-06.246, AU-06.247, AU-06.248, AU-06.249, AU-06.250, AU-06.251, AU-06.252, AU-06.253, AU-06.254, AU-06.255
  - Rows that bear on it
    - In [workflows-page-5.md](workflows-page-5.md): WM-51, WM-A9, WR-D2, AS-222, CM-06, LP-164, MA-324, MA-524
    - In [app-control-4.md](app-control-4.md): WM-55, CM-03, WR-G2, HI-02, WM-07, WM-41, WM-47, NW-22, AS-2920
    - In [workflow-editor-12.md](workflow-editor-12.md): AM-10, CM-13, CM-A1, WM-06, WM-45, NW-04, WM-53
    - In [workflow-editor-8.md](workflow-editor-8.md): AS-221
    - In [app-control-9.md](app-control-9.md): AS-311, CM-15, MA-325, WM-52, WR-54, WM-43, TO-41
    - In [automation-schedule-triggers-5.md](automation-schedule-triggers-5.md): AS-2905
    - In [cli-commands-7.md](cli-commands-7.md): CM-02
    - In [cli-commands-3.md](cli-commands-3.md): MA-323, MA-517, WM-46, WR-Q2, DL-06
    - In [workflow-editor-16.md](workflow-editor-16.md): MA-516, WR-64, DL-13
    - In [automation-schedule-triggers-13.md](automation-schedule-triggers-13.md): MA-523, MA-531, OS-01, MA-1132
    - In [workflows-page-6.md](workflows-page-6.md): MA-532, MA-629, WM-A8, WM-A10, WR-D1, WR-D3, WR-D4, WR-D5, WR-A1, WR-A2, WR-A3, WR-A4, WR-A5, WR-A6, WR-A7, WR-A8, WR-A9, WR-A10, WR-1, WR-2, WR-3, WR-5, WR-10, WR-11, WR-12, WR-13, WR-14, WR-15, WR-16, WR-17
    - In [workflow-editor-22.md](workflow-editor-22.md): MA-611, WR-63, WR-74, WR-75, WR-G10, AS-7107, MA-305
    - In [workflow-editor-14.md](workflow-editor-14.md): MA-613, HA-27, HA-28, HA-32
    - In [automation-schedule-triggers-12.md](automation-schedule-triggers-12.md): NW-01, NW-50, NW-60, WM-37, WM-27, NW-20, NW-21, WM-31, NW-25
    - In [workflow-editor-13.md](workflow-editor-13.md): NW-05, SL-19, NW-40, SP-12, SP-13
    - In [cli-commands-5.md](cli-commands-5.md): NW-06, WM-50, AS-7119, RD-112
    - In [app-control-3.md](app-control-3.md): NW-08
    - In [workflow-editor-9.md](workflow-editor-9.md): SL-13
    - In [workflow-editor-10.md](workflow-editor-10.md): SL-36, WE-3
    - In [workflow-editor-15.md](workflow-editor-15.md): WR-D6, WR-D7, WR-60, WR-72, WR-76, WR-77, WR-78, WR-82, PF-15, MA-1106
    - In [app-control-11.md](app-control-11.md): WR-D8, WR-Q3, CM-14
    - In [workflows-page-7.md](workflows-page-7.md): WR-18, WR-19, WR-20, WR-21, WR-22, WR-23, WR-24, WR-25, WR-26, WR-28, WR-29, WR-30, WR-32, WR-33, WR-34, WR-35, WR-36, WR-37, WR-38, WR-39, WR-40, WR-41, WR-42, WR-43, WR-46
    - In [workflows-page-8.md](workflows-page-8.md): WR-47, WR-50, WR-51, WR-52, WR-53, WR-55, WR-56, WR-61, WR-62, WR-66, WR-70, WR-71, WR-73, WR-80, WR-83, WR-G1, WR-G4, WR-Q6, WR-Q1, WR-Q4, WR-Q5
    - In [app-control-5.md](app-control-5.md): WR-65, AS-7010, AS-7011
    - In [automation-schedule-triggers-6.md](automation-schedule-triggers-6.md): WR-79, AS-7008, MA-328
    - In [workflows-page-9.md](workflows-page-9.md): WR-Q7, WR-Q8, WR-Q9, WR-Q10, WR-Q11, WR-Q12, WR-Q13, WR-Q14, WR-Q15, WR-Q16, WR-Q18, WR-G3, WR-G5, WR-G6, WR-G7, WR-G8, WR-G9, WR-G11, WR-G12, LP-277, MA-605, LP-12
    - In [workflows-page-10.md](workflows-page-10.md): LP-44, LP-55, LP-98, LP-104, LP-105, LP-106, LP-107, MA-Q1, FS-A8, SL-35, NW-07, NW-63, HA-15, SP-PR-270, SP-HA-246, SP-HA-328, MA-617, RD-2103, RD-614, RD-704, RD-715, RD-817, RD-828, AS-7101, AS-7102
    - In [cli-commands-10.md](cli-commands-10.md): WM-28
    - In [automation-schedule-triggers-4.md](automation-schedule-triggers-4.md): CM-08
    - In [automation-schedule-triggers-15.md](automation-schedule-triggers-15.md): NW-03, GC-74, NW-A1, RD-306, RD-404
    - In [app-control-7.md](app-control-7.md): NW-09, NW-51
    - In [automation-schedule-triggers-11.md](automation-schedule-triggers-11.md): SP-08
    - In [cli-commands-4.md](cli-commands-4.md): GC-32, RD-524, RD-531, RD-511, RD-525, RD-557, RD-558
    - In [cli-commands-11.md](cli-commands-11.md): RD-532
    - In [workflow-editor-17.md](workflow-editor-17.md): RD-711, RD-837, RD-331, RD-401, RD-912
    - In [workflows-page-11.md](workflows-page-11.md): AS-7103, AS-7105, AS-7106, AS-7108, AS-7109, AS-7110, AS-7114, AS-7115, AS-7116, AS-7117, AS-7121, AS-3203, AS-3518, AS-5114, AS-5310, LP-Q2, NW-10, MA-527, RD-517, RD-518, RD-529, RD-530, RD-605, RD-606, RD-607, RD-608, RD-609
    - In [app-control-8.md](app-control-8.md): AS-7112
    - In [automation-schedule-triggers-16.md](automation-schedule-triggers-16.md): AS-7122, AS-7023
    - In [workflow-editor-18.md](workflow-editor-18.md): AS-7005, AS-7016
    - In [workflow-editor-11.md](workflow-editor-11.md): WE-D8
    - In [workflows-page-12.md](workflows-page-12.md): RD-610, RD-611, RD-612, RD-633, RD-642, RD-648, RD-710, RD-801, RD-802, RD-803, RD-804, RD-821, RD-844, RD-902, RD-925, RD-1258, RD-1318, RD-1320, RD-1420, RD-1759, WM-A16, WR-81, MD-07
    - In [workflow-editor-20.md](workflow-editor-20.md): RD-1518
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The tool for generated tests

One decision is about when an agent uses the tool TanStack Oracles. It bears on no feature.

<!-- decisions:rows OS-04 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **OS-04** (decision, AFK, proof: none, a process rule, nothing to build) The gap check is a tool that an agent runs when it writes or changes such a test. It is not in the check of each pull request. · Reason: One gap check of four files takes 4 minutes on 18 cores [R]. The package is at 0.0.7, it is 13 days old, and it released 5 versions in 8 days [R]. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1694#issuecomment-7785366437)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The rows that a newer row replaced

These rows are about the first prototype of the Workflows page and of the Run banner. They bear on no
feature.

<!-- decisions:rows LP-143, LP-144, LP-145, LP-146, LP-154, LP-155, LP-156, LP-157, LP-158, LP-159, LP-161, WE-D5, WE-G5, WE-1, WE-2 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **LP-143** (prototype item, layout, AFK, proof: none, replaced by LP-277) Replaced by LP-277. · Reason: Cogwork | "Open workflow" W, "Stop run" S | Serves: CM-02, CM-03 · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-home-and-first-pass.md) [2](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715376958)
- **LP-144** (prototype item, words, AFK, proof: none, replaced by LP-201 to LP-294) Replaced by LP-201 to LP-294. · Reason: Cogwork | W | Serves: CM-15 · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-home-and-first-pass.md) [2](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715376958)
- **LP-145** (prototype item, words, AFK, proof: none, replaced by LP-201 to LP-294) Replaced by LP-201 to LP-294. · Reason: LP-D4 | W | Serves: CM-02 · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-home-and-first-pass.md) [2](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715376958)
- **LP-146** (prototype item, behaviour, AFK, proof: none, replaced by LP-201 to LP-294) Replaced by LP-201 to LP-294. · Reason: Cogwork | S | Serves: CM-02, CM-03 · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-home-and-first-pass.md) [2](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715376958)
- **LP-154** (prototype item, layout, AFK, proof: none, replaced by WE-D8) Replaced by WE-D8. · Reason: `workflows/WorkflowsPage.tsx` | W | Serves: — Change (2026-12-17): They are the parts of LP-D1. · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-right-panel-and-workflows.md) [2](https://github.com/audio-dog/cogwork/issues/1536#issuecomment-7816062907) [3](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7816077395)
- **LP-155** (prototype item, layout, AFK, proof: none, replaced by WE-D5) Replaced by WE-D5. · Reason: same | W | Serves: AU-06 Change (2026-12-17): They are the parts of LP-D1. · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-right-panel-and-workflows.md) [2](https://github.com/audio-dog/cogwork/issues/1536#issuecomment-7816062907) [3](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7816077395)
- **LP-156** (prototype item, layout, AFK, proof: none, replaced by WE-D8) Replaced by WE-D8. · Reason: `workflows/WorkflowInbox.tsx` | W | Serves: — Change (2026-12-17): They are the parts of LP-D1. · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-right-panel-and-workflows.md) [2](https://github.com/audio-dog/cogwork/issues/1536#issuecomment-7816062907) [3](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7816077395)
- **LP-157** (prototype item, state, AFK, proof: none, replaced by WR-D2) Replaced by WR-D2. · Reason: `workflows/WorkflowInbox.tsx` | W | Serves: AU-06, CM-03 Change (2026-12-17): They are the parts of LP-D1. · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-right-panel-and-workflows.md) [2](https://github.com/audio-dog/cogwork/issues/1536#issuecomment-7816062907) [3](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7816077395) [4](https://github.com/audio-dog/cogwork/issues/1755#issuecomment-7850258144)
- **LP-158** (prototype item, state, AFK, proof: none, replaced by WR-D2) Replaced by WR-D2. · Reason: `workflows/WorkflowRunFeed.tsx` | W | Serves: — Change (2026-12-17): They are the parts of LP-D1. · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-right-panel-and-workflows.md) [2](https://github.com/audio-dog/cogwork/issues/1536#issuecomment-7816062907) [3](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7816077395) [4](https://github.com/audio-dog/cogwork/issues/1755#issuecomment-7850258144)
- **LP-159** (prototype item, behaviour, AFK, proof: none, replaced by WR-D7) Replaced by WR-D7. · Reason: `workflows/WorkflowThreadPane.tsx` | W | Serves: CM-06 Change (2026-12-17): They are the parts of LP-D1. · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-right-panel-and-workflows.md) [2](https://github.com/audio-dog/cogwork/issues/1536#issuecomment-7816062907) [3](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7816077395) [4](https://github.com/audio-dog/cogwork/issues/1755#issuecomment-7850258144)
- **LP-161** (prototype item, layout, AFK, proof: none, replaced by WE-D5) Replaced by WE-D5. · Reason: LP-D1 | W | Serves: CM-52, A8 Change (2026-12-17): They are the parts of LP-D1. · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-right-panel-and-workflows.md) [2](https://github.com/audio-dog/cogwork/issues/1536#issuecomment-7816062907) [3](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7816077395)
- **WE-D5** (decision, AFK, proof: none, replaced by WR-D6 and WR-D7) Replaced by WR-D6 and WR-D7. · Reason: The maintainer: "actual running workflows are going to live in the main view." · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/workflow-editor-prototype-catalog-decisions.md)
- **WE-G5** (finding, shared, proof: none, a fact of the prototype that a build ticket cites) **The main layout (WE-D8) and the Runs in the main view (WE-D5) have no prototype.** The page still has a "Back" button and its own top row. · Reason: Answered by WR-D6 and WR-D7 (#1755). · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/workflow-editor-prototype-catalog-open.md)
- **WE-1** (prototype item, layout, AFK, proof: none, replaced by WR-D6) Replaced by WR-D6. · Reason: `layout-prototype-shell.tsx` | W | Serves: WE-D5 · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/workflow-editor-prototype-catalog-page.md) [2](https://github.com/audio-dog/cogwork/issues/1755#issuecomment-7850258144)
- **WE-2** (prototype item, layout, shared, proof: none, replaced by WR-D6) Replaced by WR-D6. · Reason: `layout-prototype-shell.tsx`, `variant-d.tsx` | W | Serves: WE-D1, WE-D3, WE-D8 · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/workflow-editor-prototype-catalog-page.md) [2](https://github.com/audio-dog/cogwork/issues/1755#issuecomment-7850258144)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
