# Out of scope groups: the next sections of the area (part 5)

This file continues [out-of-scope-groups.md](out-of-scope-groups.md). It holds the next sections of that
file.

## Not in this spec: remote access, mobile and Windows backends

<!-- decisions:out-of-scope RM-21, RM-22, RM-24, RM-25, RM-26, RM-27, RM-28, RM-29, RM-30 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **RM-21** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Connection diagnosis (N) · Reason: Remote access · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: "Details" on an environment shows which of four stages failed, "What to try", "Retry now", and "Copy diagnostics". `t3 connect status` on the host.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/t3-connect-troubleshooting.md`
    - `.repos/t3code/apps/web/src/components/settings/ConnectionDiagnosisDetails.tsx`
- **RM-22** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Switch off, remove or pin an environment (N) · Reason: Remote access · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: For one device: switch an environment off, remove it, or pin it.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/remote-access.md`
    - `.repos/t3code/apps/web/src/components/settings/SavedEnvironmentRows.tsx`
    - `.repos/t3code/apps/web/src/hooks/useEnvironmentPin.ts`
- **RM-24** (feature, Later, chat only, proof: none, the answer is Later) Machine load in the thread details (N) · Reason: Local. With TH-31 · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: The thread details show memory, CPU, and disk load of the machine. The agent reads the same data with `t3_environment_read` and changes machine preferences with `t3_environment_preferences_update`.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/chat/ThreadDetailsMachineLoad.tsx`
    - `.repos/t3code/apps/server/src/mcp/toolkits/environment/tools.ts`
  - Rows that bear on it
    - **TH-31** (feature, Later, chat only, proof: none, the answer is Later) Warning for low memory, disk or CPU; force stop · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
- **RM-25** (feature, Later, chat only, proof: none, the answer is Later) Two local backends on Windows (N) · Reason: Local. With RM-12 · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: The WSL backend runs alongside the Windows backend, or alone ("WSL only"). Each is an environment in the pickers.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/ConnectionsSettings.tsx`
    - `.repos/t3code/apps/desktop/src/backend/DesktopBackendPool.ts`
  - Rows that bear on it
    - **RM-12** (feature, Later, chat only, proof: none, the answer is Later) WSL backend on Windows · Reason: Local · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
- **RM-26** (feature, Out (map), chat only, proof: none, the answer is Out (map)) The desktop app and a background service that owns the data folder (N) · Reason: Local in t3code. Cogwork has one lock on its Data folder · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: The app cannot use a T3 home that the background service owns. The message tells the person to stop the service, or to set a different `T3CODE_HOME` and pair with the server that runs.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/desktop/src/backend/DesktopHomeOwner.ts`
    - `.repos/t3code/docs/user/remote-access.md`
- **RM-27** (feature, Out (map), chat only, proof: none, the answer is Out (map)) CLI commands for remote access (N) · Reason: Remote access · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: `t3 up`, `t3 connect`, `t3 status`, `t3 pair`, `t3 auth`, `t3 environment link`.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/cli.md`
    - `.repos/t3code/apps/server/src/cli/up.ts`
    - `.repos/t3code/apps/server/src/cli/connect.ts`
- **RM-28** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Expo Simulators device source (N) · Reason: Mobile · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: "Add source → Expo Simulators" takes an Expo access token, a project, and session limits.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/settings/EasDeviceHostEditor.tsx`
- **RM-29** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Hold webhooks while the machine is offline (N) · Reason: Remote access · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A switch makes T3 Connect keep webhook requests for 24 hours at most while the machine is offline.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/project-settings.md`
    - `.repos/t3code/apps/web/src/components/settings/SavedEnvironmentRows.tsx`
- **RM-30** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Second mobile client (N) · Reason: Mobile · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: `apps/mobile-nitro` is a port of the mobile client to Nitro UI.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/mobile-nitro/README.md`
<!-- prettier-ignore-end -->
<!-- decisions:end -->
