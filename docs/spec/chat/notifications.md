# Notifications

This area is how Cogwork tells a person about work that they do not look at. A person starts work in many
threads and goes to a different thread or a different app. It has three parts: the notification of the
operating system, the count on the icon of the app, and the toast in the window. The two settings of the
page General are here also. The status on the row of a thread and the list "Needs you" are in other areas.

The words are those of the glossaries. A **Run** is work that a Workflow started, and its thread is a
thread as each other.

## System notifications

A person works in a different app, or closed the window. The notification brings them back to the thread
that ended or that waits for them.

<!-- decisions:features NO-01 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **NO-01** (feature, In, chat only, proof: scenario) System notifications · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: The desktop or the browser shows a system alert when a thread finishes, fails, or needs input or approval. A setting selects alerts, sound only, or off.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/NotificationSettings.tsx`
    - `.repos/t3code/apps/web/src/components/ThreadNotificationCoordinator.tsx`
    - `.repos/t3code/apps/web/src/components/ThreadNotificationCoordinator.logic.ts`
    - `.repos/t3code/apps/web/src/components/backgroundThreadAnnouncement.ts`
    - `.repos/t3code/apps/web/src/threadNotifications.ts`
    - `.repos/t3code/apps/web/src/assets/notification-completion.mp3`
    - `.repos/t3code/apps/web/src/assets/notification-input.mp3`
    - `.repos/t3code/apps/desktop/src/ipc/methods/window.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadStatus.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadShell.ts`
    - `.repos/t3code/packages/shared/src/orchestrationV2PendingBackgroundWork.ts`
  - Acceptance lines
    - In [notifications-2.md](notifications-2.md): NO-01.1, NO-01.2, NO-01.3, NO-01.4, NO-01.5, NO-01.6, NO-01.7, NO-01.8, NO-01.9, NO-01.10, NO-01.11, NO-01.12, NO-01.13, NO-01.14, NO-01.15, NO-01.16, NO-01.17, NO-01.18, NO-01.19, NO-01.20, NO-01.21, NO-01.22, NO-01.23, NO-01.24, NO-01.25, NO-01.26, NO-01.27, NO-01.28, NO-01.29, NO-01.30, NO-01.31, NO-01.32, NO-01.33, NO-01.34, NO-01.35, NO-01.36, NO-01.37, NO-01.38, NO-01.39, NO-01.40, NO-01.41, NO-01.42, NO-01.43, NO-01.44, NO-01.45, NO-01.46, NO-01.47, NO-01.48, NO-01.49, NO-01.50, NO-01.51, NO-01.52, NO-01.53
    - In [notifications-3.md](notifications-3.md): NO-01.54, NO-01.55, NO-01.56, NO-01.57, NO-01.58, NO-01.59
  - Rows that bear on it
    - In [approvals-questions-3.md](approvals-questions-3.md): SP-12
    - In [notifications-3.md](notifications-3.md): TO-A6, WM-51, SP-GE-14, SP-GE-15, SL-37, SL-24, SP-GE-35, SP-GE-36, SP-GE-37, SP-GE-49, SP-GE-50, SP-GE-51, SP-GE-56, SP-GE-59, SP-GE-60, SET-01, HI-04, HI-61, HI-62, AM-13, CM-04, WM-06
    - In [diffs-files-7.md](diffs-files-7.md): SP-GE-45
    - In [approvals-questions-2.md](approvals-questions-2.md): HI-40
    - In [approvals-questions-4.md](approvals-questions-4.md): PO-05
    - In [approvals-questions-9.md](approvals-questions-9.md): AM-10
    - In [git-guards-4.md](git-guards-4.md): CM-02
    - In [notifications-4.md](notifications-4.md): WM-41, WM-45, WM-A10, HA-27, HA-28, HA-32, SL-31, RD-815, RD-1004, AS-5201, AS-5202, AS-5203, AS-5205, AS-5206, AS-5207, AS-5208, AS-5209, MA-325, AS-5212
    - In [git-branches-commit-3.md](git-branches-commit-3.md): PF-15
    - In [harness-setup-accounts-3.md](harness-setup-accounts-3.md): HA-14
    - In [harness-setup-accounts-13.md](harness-setup-accounts-13.md): HA-15
    - In [harness-setup-accounts-6.md](harness-setup-accounts-6.md): NW-07, SP-HA-328, AS-3518
    - In [harness-setup-accounts-4.md](harness-setup-accounts-4.md): SP-HA-245, SP-HA-246
    - In [verification-proof.md](verification-proof.md): MA-801
    - In [verification-proof-4.md](verification-proof-4.md): AS-2321
    - In [harness-setup-accounts-7.md](harness-setup-accounts-7.md): AS-5204
    - In [verification-proof-12.md](verification-proof-12.md): AS-2341
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The count on the app icon

A person who missed a notification sees on the icon that something is there.

<!-- decisions:features NO-02 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **NO-02** (feature, In, chat only, proof: scenario) Count on the app icon · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: The app icon shows the count of notifications that the person did not read.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/desktop/src/ipc/methods/notificationBadge.ts`
    - `.repos/t3code/apps/web/src/components/ThreadNotificationCoordinator.tsx`
    - `.repos/t3code/apps/web/src/threadNotifications.ts`
  - Acceptance lines
    - In [notifications-4.md](notifications-4.md): NO-02.1, NO-02.2, NO-02.3, NO-02.4, NO-02.5
    - In [notifications-5.md](notifications-5.md): NO-02.6, NO-02.7, NO-02.8
  - Rows that bear on it
    - In [verification-proof-4.md](verification-proof-4.md): AS-2321
    - In [notifications-4.md](notifications-4.md): AS-5209
    - In [notifications-5.md](notifications-5.md): AS-5210
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The toast for a different thread

A person looks at one thread while a second thread ends or waits for them.

<!-- decisions:features NO-04 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **NO-04** (feature, In, chat only, proof: scenario) Toast in the app for a different thread (N) (S) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A toast shows when a different thread finishes, fails, or needs input or approval while the app has focus. A switch turns it off.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/apps/web/src/components/ThreadNotificationCoordinator.tsx`
    - `.repos/t3code/apps/web/src/components/ThreadNotificationCoordinator.logic.ts`
    - `.repos/t3code/apps/web/src/components/backgroundThreadAnnouncement.ts`
    - `.repos/t3code/apps/web/src/components/ui/toast.tsx`
    - `.repos/t3code/apps/web/src/components/ui/toast.logic.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadStatus.ts`
    - `.repos/t3code/packages/client-runtime/src/state/threadShell.ts`
    - `.repos/t3code/packages/shared/src/orchestrationV2PendingBackgroundWork.ts`
  - Acceptance lines
    - In [notifications-5.md](notifications-5.md): NO-04.1, NO-04.2, NO-04.3, NO-04.4, NO-04.5, NO-04.6, NO-04.7, NO-04.8, NO-04.9, NO-04.10, NO-04.11, NO-04.12, NO-04.13, NO-04.14, NO-04.15, NO-04.16, NO-04.17, NO-04.18, NO-04.19, NO-04.20, NO-04.21, NO-04.22, NO-04.23, NO-04.24, NO-04.25, NO-04.26, NO-04.27, NO-04.28, NO-04.29, NO-04.30, NO-04.31, NO-04.32, NO-04.33, NO-04.34, NO-04.35
  - Rows that bear on it
    - In [notifications-3.md](notifications-3.md): SET-01, SP-GE-14, SP-GE-35, SP-GE-50, SP-GE-51, SL-24, SL-37, WM-51, TO-A6, HI-04, HI-61, HI-62, AM-13
    - In [notifications-5.md](notifications-5.md): SP-GE-16, SP-GE-57, SP-FR-215
    - In [diffs-files-7.md](diffs-files-7.md): SP-GE-45
    - In [approvals-questions-2.md](approvals-questions-2.md): HI-40
    - In [approvals-questions-4.md](approvals-questions-4.md): PO-05
    - In [approvals-questions-9.md](approvals-questions-9.md): AM-10
    - In [harness-setup-accounts-13.md](harness-setup-accounts-13.md): HA-15
    - In [notifications-4.md](notifications-4.md): HA-32, AS-5201, AS-5202, AS-5203, AS-5205, AS-5206, AS-5208, AS-5209, AS-5212
    - In [harness-setup-accounts-6.md](harness-setup-accounts-6.md): NW-07, AS-3518
    - In [harness-setup-accounts-4.md](harness-setup-accounts-4.md): SP-HA-246
    - In [harness-setup-accounts-7.md](harness-setup-accounts-7.md): AS-5204
    - In [harness-setup-accounts-3.md](harness-setup-accounts-3.md): HA-14
    - In [verification-proof-12.md](verification-proof-12.md): AS-2341
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Out of scope

<!-- decisions:out-of-scope NO-03 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **NO-03** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Mobile push · Reason: Mobile · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: The phone gets push alerts, iOS Live Activities, Android Live Updates, and widgets.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/mobile-notifications.md`
    - `.repos/t3code/packages/contracts/src/relay.ts`
<!-- prettier-ignore-end -->
<!-- decisions:end -->
