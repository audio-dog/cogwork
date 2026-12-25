# Secrets

A secret is a value that Cogwork uses and that is private to the person: an API key, a token, a password. This area is
about three ways in which a secret comes into Cogwork. An agent asks for it in a card of the thread. A
person marks an environment variable of a Harness account as sensitive. A person or an agent saves a
key for an MCP server, for GitHub or for Linear.

The Settings pages that hold the fields are in other files of this folder. This file has what those
fields do with a secret. The last section has the rows about the Data folder, which holds the
Credential store.

## Secret request card

An agent asks for a secret that only the person has.

<!-- decisions:features SE-01 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SE-01** (feature, In, chat only, proof: scenario) Secret request card (T) · Reason: `request_secret` · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: The agent asks for a secret. A private card shows in the thread. The person types the value and clicks Save securely, or declines. The value is not in the history.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/secrets.md`
    - `.repos/t3code/apps/web/src/components/chat/SecretRequestCard.tsx`
    - `.repos/t3code/apps/web/src/components/chat/composerFocusRedirect.ts`
    - `.repos/t3code/packages/client-runtime/src/secretRequest.ts`
    - `.repos/t3code/packages/contracts/src/secretRequest.ts`
    - `.repos/t3code/packages/contracts/src/orchestratorMcp.ts`
    - `.repos/t3code/packages/shared/src/turnFoldReplies.ts`
    - `.repos/t3code/packages/provider-core/src/server/orchestrationInstructions.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/orchestrator/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/OrchestratorMcpService.ts`
    - `.repos/t3code/apps/server/src/secrets/SecretRequests.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/Orchestrator.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ProviderRuntimeRecoveryService.ts`
  - Acceptance lines
    - In [secrets-2.md](secrets-2.md): SE-01.1, SE-01.2, SE-01.3, SE-01.4, SE-01.5, SE-01.6, SE-01.7, SE-01.8, SE-01.9, SE-01.10, SE-01.11, SE-01.12, SE-01.13, SE-01.14, SE-01.15, SE-01.16, SE-01.17, SE-01.18, SE-01.19, SE-01.20, SE-01.21, SE-01.22, SE-01.23, SE-01.24, SE-01.25, SE-01.26, SE-01.27
  - Rows that bear on it
    - In [approvals-questions-9.md](approvals-questions-9.md): AM-10, EN-23, MA-1030, HT-821, MA-910
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11, TO-21
    - In [secrets-2.md](secrets-2.md): LP-263, WR-53, AS-6703, WR-42
    - In [approvals-questions-4.md](approvals-questions-4.md): PO-60, MA-407, MA-406, PO-61
    - In [approvals-questions-3.md](approvals-questions-3.md): HI-44, SP-12, SL-19, HI-02
    - In [approvals-questions-2.md](approvals-questions-2.md): LP-219, HI-40
    - In [approvals-questions-6.md](approvals-questions-6.md): SP-13, WR-64, RD-2102
    - In [requests-other-4.md](requests-other-4.md): PO-41
    - In [search-activity-3.md](search-activity-3.md): SS-56
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): SP-D12
    - In [issues-4.md](issues-4.md): DA-07
    - In [process-rules-4.md](process-rules-4.md): DF-01, DF-03
    - In [requests-other-5.md](requests-other-5.md): AS-6701
    - In [mcp-settings-agent-11.md](mcp-settings-agent-11.md): AS-6702
    - In [requests-other-3.md](requests-other-3.md): SL-21
    - In [notifications-3.md](notifications-3.md): SP-GE-35, CM-04
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Sensitive environment variables

A Harness account can need an API key as an environment variable, and the person marks that variable as
sensitive.

<!-- decisions:features SE-04 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SE-04** (feature, In, chat only, proof: scenario) Sensitive environment variables · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: An environment variable of a provider instance can be marked sensitive, so the app hides it.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/install.md`
    - `.repos/t3code/apps/web/src/components/settings/ProviderInstanceCard.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SecretInput.tsx`
    - `.repos/t3code/packages/contracts/src/providerInstance.ts`
    - `.repos/t3code/apps/server/src/settingsSecrets.ts`
    - `.repos/t3code/apps/server/src/serverSettings.ts`
    - `.repos/t3code/apps/server/src/auth/ServerSecretStore.ts`
    - `.repos/t3code/apps/server/src/provider/ProviderInstanceRegistry.ts`
  - Acceptance lines
    - In [secrets-2.md](secrets-2.md): SE-04.1, SE-04.2, SE-04.3, SE-04.4, SE-04.5, SE-04.6, SE-04.7, SE-04.8, SE-04.9, SE-04.10, SE-04.11, SE-04.12, SE-04.13, SE-04.14, SE-04.15, SE-04.16, SE-04.17
    - In [secrets-3.md](secrets-3.md): SE-04.18, SE-04.19, SE-04.20, SE-04.21, SE-04.22, SE-04.23, SE-04.24, SE-04.25, SE-04.26, SE-04.27, SE-04.28, SE-04.29, SE-04.30, SE-04.31
  - Rows that bear on it
    - In [issues-4.md](issues-4.md): DA-07
    - In [harness-setup-accounts-17.md](harness-setup-accounts-17.md): HA-04, SP-HA-253
    - In [harness-setup-accounts-22.md](harness-setup-accounts-22.md): SP-HA-309, SP-HA-139, SP-HA-140, SP-HA-141, SP-HA-142, MA-749, AS-6704, SP-HA-327, AS-3513, AS-3514
    - In [harness-setup-accounts-12.md](harness-setup-accounts-12.md): SP-HA-115, SP-HA-116
    - In [harness-setup-accounts-21.md](harness-setup-accounts-21.md): SP-HA-133, SP-HA-134, SP-HA-138, SP-HA-137, SP-HA-259
    - In [harness-setup-accounts-19.md](harness-setup-accounts-19.md): SP-HA-251
    - In [harness-setup-accounts-20.md](harness-setup-accounts-20.md): SP-HA-60
    - In [harness-setup-accounts-13.md](harness-setup-accounts-13.md): SP-HA-285
    - In [harness-setup-accounts-9.md](harness-setup-accounts-9.md): HA-08, HA-09
    - In [process-rules-3.md](process-rules-3.md): DL-17
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): SP-D12
    - In [process-rules-2.md](process-rules-2.md): CS-06
    - In [secrets-3.md](secrets-3.md): RD-1428
    - In [harness-setup-accounts-16.md](harness-setup-accounts-16.md): SP-HA-61
    - In [harness-setup-accounts-6.md](harness-setup-accounts-6.md): SP-HA-240
    - In [harness-test-recordings-3.md](harness-test-recordings-3.md): MA-1110
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Keys in the Credential store

A person or an agent gives Cogwork a key for an MCP server, for GitHub or for Linear.

<!-- decisions:features SE-05 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SE-05** (feature, In, chat only, proof: scenario) Keys for MCP servers go to the Credential store · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A key that an agent saves for an MCP server goes to the secret store. `settings.json` shows it as redacted.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/tools.md`
    - `.repos/t3code/apps/server/src/mcpServerSecrets.ts`
    - `.repos/t3code/apps/server/src/serverSettings.ts`
    - `.repos/t3code/apps/server/src/auth/ServerSecretStore.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/environment/tools.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/environment/handlers.ts`
    - `.repos/t3code/apps/server/src/secrets/SecretRequests.ts`
    - `.repos/t3code/packages/contracts/src/agentTools.ts`
    - `.repos/t3code/apps/web/src/components/settings/McpServerDialog.tsx`
    - `.repos/t3code/apps/web/src/components/settings/mcpServerForm.logic.ts`
    - `.repos/t3code/apps/web/src/components/settings/SecretInput.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SourceControlTokenSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/IssueTrackerSettings.tsx`
    - `.repos/t3code/apps/server/src/issue/IssueTrackerConnections.ts`
    - `.repos/t3code/apps/server/src/settingsSecrets.ts`
  - Acceptance lines
    - In [secrets-3.md](secrets-3.md): SE-05.1, SE-05.2, SE-05.3, SE-05.4, SE-05.5, SE-05.6, SE-05.7, SE-05.8, SE-05.9, SE-05.10, SE-05.11, SE-05.12, SE-05.13, SE-05.14, SE-05.15, SE-05.16, SE-05.17, SE-05.18, SE-05.19, SE-05.20, SE-05.21, SE-05.22, SE-05.23, SE-05.24, SE-05.25, SE-05.26, SE-05.27, SE-05.28, SE-05.29, SE-05.30, SE-05.31, SE-05.32, SE-05.33, SE-05.34, SE-05.35
  - Rows that bear on it
    - In [issues-4.md](issues-4.md): DA-07, SP-SC-53, SP-SC-55, SP-SC-88, SP-SC-90, SP-Q304, SP-SC-56, SP-SC-123
    - In [process-rules-3.md](process-rules-3.md): DL-04
    - In [pull-requests-link-3.md](pull-requests-link-3.md): SP-SC-29, SP-SC-30
    - In [diffs-files-4.md](diffs-files-4.md): SET-07
    - In [mcp-settings-agent-5.md](mcp-settings-agent-5.md): SP-TO-17
    - In [mcp-settings-agent-6.md](mcp-settings-agent-6.md): SP-TO-58, SP-TO-61, SP-TO-62, SP-TO-69, SP-TO-63
    - In [mcp-settings-agent-7.md](mcp-settings-agent-7.md): SP-TO-87, SP-TO-88, SP-TO-110
    - In [pull-requests-link-4.md](pull-requests-link-4.md): SP-SC-32, SP-SC-85, SP-SC-116
    - In [issues-5.md](issues-5.md): SP-SC-108, AS-5106
    - In [harness-setup-accounts-5.md](harness-setup-accounts-5.md): SP-D12
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
    - In [harness-setup-accounts-19.md](harness-setup-accounts-19.md): AM-02
    - In [process-rules-2.md](process-rules-2.md): CS-06
    - In [secrets-3.md](secrets-3.md): RD-1428, RD-1429, RD-106, RD-111, RD-205, RD-232, RD-237, RD-1430
    - In [mcp-settings-agent-11.md](mcp-settings-agent-11.md): AS-6702
    - In [secrets-2.md](secrets-2.md): AS-6703
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): MA-302, MA-303
    - In [mcp-settings-agent-9.md](mcp-settings-agent-9.md): RD-119, RD-124, AS-6613
    - In [issues-6.md](issues-6.md): AS-4904
    - In [mcp-settings-agent-10.md](mcp-settings-agent-10.md): AS-6610
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The Data folder: the rows of no feature

These rows are about the folder that holds what Cogwork writes on a machine, and about how a process
finds it. They bear on how the app starts and how a test starts it, and on no feature of the chat spec.

<!-- decisions:rows DA-03, DA-04, DA-05, DA-06, DA-08 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **DA-03** (decision, shared, proof: structure-check) **The per-path flags `--socket`, `--control-store`, `--credentials` are removed.** · Reason: A per-path flag splits one instance across two folders, and this already occurred: the telemetry store ignored `--control-store` (read in source). _Heuristic: Fix the class, not the instance._ · Sources: [1](https://github.com/audio-dog/cogwork/issues/1513#issuecomment-7559843578)
- **DA-04** (decision, shared, proof: module-test) **Electron's `userData` moves into the Data folder for every instance, also the default one.** · Reason: t3code does not do this: it keeps `userData` in the platform folder, named by dev or packaged build (read in source, `DesktopUserData.ts`), so two t3code instances of one build share a lock. VS Code's `--user-data-dir` moves `userData`. One rule for the default and the override also means a scenario test runs the same code path as a person's app. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1513#issuecomment-7559843578)
- **DA-05** (finding, shared, proof: module-test) **Electron facts (ran, Electron 43.3.0, throwaway scripts):** `setPath("userData")` before `requestSingleInstanceLock()` gives one lock per folder: two processes on two folders both got the lock, a third on a shared folder did not. `sessionData` and `crashDumps` follow `userData`. `setPath` accepts a folder that does not exist yet. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1513#issuecomment-7559843578)
- **DA-06** (decision, shared, proof: module-test) A relative or `~` path stops the start. A socket path longer than 103 bytes stops the start: Node on macOS listens and connects on a 115-byte path without an error, but makes the socket at a truncated path (ran), so two folders could share one socket. An empty value means the default (XDG Base Directory spec; Effect's environment `ConfigProvider` does the same, read in source). · Reason: Change (2026-12-09): the reason to refuse a relative `COGWORK_HOME` is not the desktop app and the daemon, because the desktop app passes an absolute folder to the daemon. The reason is that two CLI commands run from two working folders would reach two instances. t3code resolves a relative path and expands `~` (read in source, `apps/server/src/os-jank.ts`); Cogwork refuses both. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1513#issuecomment-7559843578) [2](https://github.com/audio-dog/cogwork/issues/1513#issuecomment-7559870017)
- **DA-08** (finding, shared, proof: module-test) A test or an agent starts an isolated instance with `COGWORK_HOME=<short absolute temp path>`. The desktop app passes the folder to the daemon as `COGWORK_HOME`. A Harness does not get it, because the Harness environment is an allowlist without it, so an agent that runs Cogwork's own tests cannot reach the parent instance. · Sources: [1](https://github.com/audio-dog/cogwork/issues/1513#issuecomment-7559843578)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this spec

<!-- decisions:out-of-scope SE-02, SE-03, SE-06 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SE-02** (feature, Later, chat only, proof: none, the answer is Later) 1Password provider · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: Settings connect the 1Password CLI of the server machine.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/secrets.md`
    - `.repos/t3code/packages/secret-provider-onepassword/package.json`
    - `.repos/t3code/packages/secret-provider-onepassword/src/server/driver.ts`
    - `.repos/t3code/packages/secret-provider-onepassword/src/shared/definition.ts`
    - `.repos/t3code/packages/secret-provider-onepassword/tsconfig.json`
- **SE-03** (feature, Later, chat only, proof: none, the answer is Later) Secret references in settings · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A credential field has a source picker: a literal value, or a 1Password reference (`op://…`) with a check button.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/secrets.md`
    - `.repos/t3code/apps/web/src/components/settings/SecretSourceInput.tsx`
  - Rows that bear on it
    - In [diffs-files-4.md](diffs-files-4.md): SET-07
- **SE-06** (feature, Later, chat only, proof: none, the answer is Later) 1Password for a server with no screen (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
