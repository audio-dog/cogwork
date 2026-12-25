# Threads start: the next sections of the area (part 8)

This file continues [threads-start.md](threads-start.md). It holds the next sections of that file.

## The sections of the thread list

The sections are how a person finds a thread in a long list.

<!-- decisions:features TH-08 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-08** (feature, In, chat only, proof: scenario) Sidebar sections: Pinned, Active, Working, Snoozed, Settled · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Threads are in Pinned, Active, Working, Snoozed, and Settled groups.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/Sidebar.tsx`
    - `.repos/t3code/apps/web/src/components/Sidebar.logic.ts`
    - `.repos/t3code/apps/web/src/components/Sidebar.motion.ts`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarListMarkers.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarThreadRow.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarChrome.tsx`
    - `.repos/t3code/apps/web/src/components/ui/collapsible-section-header.tsx`
    - `.repos/t3code/apps/web/src/components/ui/sidebar.tsx`
    - `.repos/t3code/apps/web/src/state/olderSettledShelf.ts`
    - `.repos/t3code/apps/web/src/hooks/useShownThreadRouteTarget.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadList.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadInbox.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadSettled.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadSort.ts`
  - Acceptance lines
    - In [threads-start-5.md](threads-start-5.md): TH-08.1, TH-08.2, TH-08.6, TH-08.7, TH-08.8, TH-08.9, TH-08.10, TH-08.11, TH-08.12, TH-08.14, TH-08.16, TH-08.17, TH-08.18, TH-08.19, TH-08.20, TH-08.21, TH-08.22, TH-08.23, TH-08.24, TH-08.25, TH-08.26
    - In [threads-start-6.md](threads-start-6.md): TH-08.27, TH-08.28, TH-08.29, TH-08.30, TH-08.31, TH-08.32, TH-08.33, TH-08.34, TH-08.36, TH-08.40, TH-08.41, TH-08.42, TH-08.43, TH-08.44, TH-08.45, TH-08.46, TH-08.57, TH-08.58, TH-08.59, TH-08.60, TH-08.61, TH-08.62, TH-08.63, TH-08.56, TH-08.47, TH-08.48, TH-08.49, TH-08.50, TH-08.51, TH-08.52, TH-08.53, TH-08.54, TH-08.55
  - Rows that bear on it
    - In [threads-lifecycle-2.md](threads-lifecycle-2.md): CM-40, CM-21, LP-31, LP-32, LP-D5, LP-48
    - In [threads-lifecycle-5.md](threads-lifecycle-5.md): LP-34, LP-35, LP-36, LP-37, CM-23, LP-106, SP-GE-19, MA-532
    - In [threads-start-6.md](threads-start-6.md): LP-47, LP-55, LP-12, LP-G1, WR-1, WR-3, WR-D2, SL-35, RD-647, RD-2101, MA-617, RD-901, RD-561
    - In [notifications-3.md](notifications-3.md): HI-04
    - In [requests-other-5.md](requests-other-5.md): LP-33
    - In [settings-frame-8.md](settings-frame-8.md): LP-9
    - In [threads-sidebar-tools-15.md](threads-sidebar-tools-15.md): LP-10, LP-164, LP-Q2, WR-30
    - In [projects-add-13.md](projects-add-13.md): LP-30, LP-G6, MA-619, AS-3705
    - In [threads-sidebar-tools-6.md](threads-sidebar-tools-6.md): LP-44, LP-D6
    - In [threads-panel-3.md](threads-panel-3.md): LP-49, LP-58, LP-65, LP-163, LP-D7, LP-G8
    - In [threads-lifecycle-7.md](threads-lifecycle-7.md): LP-52, LP-162, LP-104, LP-105, LP-112, LP-108, LP-110, LP-111, LP-113
    - In [settings-appearance-4.md](settings-appearance-4.md): LP-171
    - In [threads-lifecycle-6.md](threads-lifecycle-6.md): LP-107, LP-109, LP-Q1, WR-44, LP-46, AS-218, MA-629
    - In [terminal-actions-3.md](terminal-actions-3.md): WR-31, WR-Q12
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): WR-D8
    - In [plan-mode-3.md](plan-mode-3.md): WR-Q3, MA-323
    - In [threads-panel-11.md](threads-panel-11.md): CM-06
    - In [subagents-5.md](subagents-5.md): HI-11
    - In [settings-frame-9.md](settings-frame-9.md): RD-1032, WR-70
    - In [threads-sidebar-tools-2.md](threads-sidebar-tools-2.md): LP-D3, LP-D8
    - In [threads-sidebar-tools-5.md](threads-sidebar-tools-5.md): LP-D4
    - In [composer-commands-drafts-8.md](composer-commands-drafts-8.md): AS-219
    - In [pull-requests-link-7.md](pull-requests-link-7.md): MA-620
    - In [approvals-questions-6.md](approvals-questions-6.md): MA-622
    - In [threads-panel-4.md](threads-panel-4.md): MA-324, AS-104
    - In [notifications-4.md](notifications-4.md): MA-325
    - In [approvals-questions-11.md](approvals-questions-11.md): MA-1004
    - In [threads-lifecycle-14.md](threads-lifecycle-14.md): LP-53
    - In [threads-start-2.md](threads-start-2.md): LP-56
    - In [deletion-desktop.md](deletion-desktop.md): MA-328, MA-305
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The width of the sidebar

The width of the sidebar decides how much space the main view has.

<!-- decisions:features TH-09 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-09** (feature, In, chat only, proof: scenario) Resize or hide the sidebar · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The person drags the edge. A handle brings the sidebar back.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/threadSidebarWidth.ts`
    - `.repos/t3code/apps/web/src/components/AppSidebarLayout.tsx`
    - `.repos/t3code/apps/web/src/components/ui/sidebar.tsx`
    - `.repos/t3code/apps/web/src/hooks/useResizeDrag.ts`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarChrome.tsx`
    - `.repos/t3code/apps/web/src/index.css`
    - `.repos/t3code/packages/shared/src/keybindings.ts`
  - Acceptance lines
    - In [threads-start-6.md](threads-start-6.md): TH-09.1, TH-09.2, TH-09.3, TH-09.4, TH-09.5, TH-09.6, TH-09.7
    - In [threads-start-7.md](threads-start-7.md): TH-09.8, TH-09.9, TH-09.10, TH-09.11, TH-09.12, TH-09.13, TH-09.14, TH-09.15, TH-09.16, TH-09.17, TH-09.18, TH-09.19, TH-09.20, TH-09.21, TH-09.22, TH-09.23, TH-09.35, TH-09.36, TH-09.37, TH-09.38, TH-09.25, TH-09.26, TH-09.27, TH-09.28, TH-09.29, TH-09.30, TH-09.31, TH-09.32, TH-09.33, TH-09.34
  - Rows that bear on it
    - In [diffs-files-4.md](diffs-files-4.md): SET-07
    - In [threads-start-7.md](threads-start-7.md): LP-4, LP-5, LP-7, LP-3, LP-6, WR-4, WR-80, RD-714, RD-909, AS-102
    - In [threads-panel-6.md](threads-panel-6.md): LP-1, RD-932
    - In [threads-panel-10.md](threads-panel-10.md): LP-8, RD-639
    - In [settings-frame-6.md](settings-frame-6.md): SP-FR-7, SP-FR-9, SP-FR-10, SP-FR-11
    - In [settings-frame-8.md](settings-frame-8.md): SP-FR-239, SP-D9, SP-FR-259
    - In [composer-send-5.md](composer-send-5.md): SP-KB-224
    - In [threads-sidebar-tools-2.md](threads-sidebar-tools-2.md): LP-D3, LP-D8
    - In [threads-sidebar-tools-5.md](threads-sidebar-tools-5.md): LP-D4
    - In [settings-frame-9.md](settings-frame-9.md): AS-106
    - In [settings-keybindings-app-12.md](settings-keybindings-app-12.md): KB-11
    - In [approvals-questions-6.md](approvals-questions-6.md): MA-622
    - In [process-rules-4.md](process-rules-4.md): MA-1101
    - In [threads-sidebar-tools-6.md](threads-sidebar-tools-6.md): LP-D6
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this spec

<!-- decisions:out-of-scope TH-05, TH-06 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **TH-05** (feature, Later, chat only, proof: none, the answer is Later) Same prompt to many models, one thread each · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The person `Shift`-clicks models. One thread and one worktree start for each model.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/apps/web/src/components/chat/useMultipleModelSend.ts`
  - Rows that bear on it
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): HA-03
- **TH-06** (feature, Later, chat only, proof: none, the answer is Later) Move a thread to a different Project · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The menu moves an idle thread. The next message runs in the new folder.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-sidebar.md`
    - `.repos/t3code/packages/contracts/src/orchestrationV2.ts`
  - Rows that bear on it
    - In [threads-lifecycle-4.md](threads-lifecycle-4.md): LP-89
    - In [projects-add-2.md](projects-add-2.md): PM-04
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Rows with no feature

These rows come from the catalogs of the chat home prototype. Newer rows replace two of them.

<!-- decisions:rows LP-D1, LP-Q3, LP-45 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **LP-D1** (decision, shared, proof: none, replaced by WE-D5 and WE-D8) Replaced by WE-D5 and WE-D8. · Reason: The maintainer chose it from three. Rejected: one sidebar list for chat threads and Runs; a rail of modes with an icon strip for the panel. Change (2026-12-17): The maintainer, after the Workflow editor prototype: "actual running workflows are going to live in the main view", and "this feels like being sent to a different page, but in reality it actually has the same structure of the main view". · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-decisions.md) [2](https://github.com/audio-dog/cogwork/issues/1536#issuecomment-7816062907) [3](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7816077395)
- **LP-Q3** (assumption, open, AFK, proof: none, an open question: the prototype's behaviour is the default) CM-52: the Activity tab goes. | No Activity tab. The thread of a Run is the record of its work. · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-decisions.md)
- **LP-45** (prototype item, behaviour, AFK, proof: none, replaced by WR-D8) Replaced by WR-D8. · Reason: Cogwork. t3code never lists it. | W | Serves: CM-06, CM-A3 Change (2026-12-18): this should overwrite the old rule. I quite like this experience of being able to see runs in the sidebar much more, it's much more intuitive. · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-thread-list.md) [2](https://github.com/audio-dog/cogwork/issues/1755#issuecomment-7850258144) [3](https://github.com/audio-dog/cogwork/issues/1755#issuecomment-7851161102)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
