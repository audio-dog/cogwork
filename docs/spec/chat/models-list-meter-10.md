# Models list meter: the next sections of the area (part 10)

This file continues [models-list-meter.md](models-list-meter.md). It holds the next sections of that
file.

## The texts that a Harness writes

A person does not have to write the name of each thread and branch, or each commit message. A Harness
writes them, with a model that the person can select.

<!-- decisions:features MO-11a -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MO-11a** (feature, In, chat only, proof: scenario) A Harness writes titles, branch names, commit and pull request text · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: A second model writes thread titles, branch names, commit messages, and pull request text. It is a coding agent, or a "text generator" API (OpenAI, Anthropic, OpenRouter, OpenAI-compatible).
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/text-generation.md`
    - `.repos/t3code/apps/web/src/components/settings/SourceControlWritingSettings.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SettingsPanels.tsx`
    - `.repos/t3code/apps/server/src/textGeneration/TextGeneration.ts`
    - `.repos/t3code/apps/server/src/textGeneration/TextGenerationPresets.ts`
    - `.repos/t3code/apps/server/src/textGeneration/ClaudeTextGeneration.ts`
    - `.repos/t3code/apps/server/src/textGeneration/CodexTextGeneration.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/textGeneration.ts`
    - `.repos/t3code/packages/provider-core/src/server/textGenerationOperations.ts`
    - `.repos/t3code/packages/provider-core/src/server/textGenerationPrompts.ts`
    - `.repos/t3code/packages/shared/src/serverSettings.ts`
    - `.repos/t3code/apps/server/src/git/GitManager.ts`
    - `.repos/t3code/apps/server/src/orchestration-v2/ThreadLaunchService.ts`
  - Acceptance lines
    - In [models-list-meter-7.md](models-list-meter-7.md): MO-11a.1, MO-11a.2, MO-11a.3, MO-11a.4, MO-11a.5, MO-11a.6, MO-11a.7, MO-11a.8, MO-11a.9, MO-11a.10, MO-11a.11, MO-11a.12, MO-11a.13, MO-11a.14, MO-11a.15, MO-11a.16, MO-11a.17, MO-11a.18, MO-11a.19, MO-11a.20, MO-11a.21, MO-11a.22, MO-11a.23, MO-11a.24, MO-11a.25, MO-11a.26, MO-11a.27, MO-11a.28, MO-11a.29, MO-11a.30, MO-11a.31, MO-11a.32, MO-11a.33, MO-11a.34, MO-11a.35, MO-11a.36, MO-11a.37, MO-11a.38, MO-11a.39, MO-11a.40, MO-11a.41, MO-11a.42, MO-11a.43, MO-11a.44, MO-11a.45, MO-11a.46, MO-11a.47, MO-11a.48, MO-11a.49, MO-11a.50, MO-11a.51, MO-11a.52, MO-11a.53
    - In [models-list-meter-8.md](models-list-meter-8.md): MO-11a.54, MO-11a.55, MO-11a.56, MO-11a.57
  - Rows that bear on it
    - In [process-rules-3.md](process-rules-3.md): DL-01
    - In [git-workspace-worktrees-6.md](git-workspace-worktrees-6.md): GC-14, SP-SC-121, GC-A2
    - In [git-branches-commit-12.md](git-branches-commit-12.md): GC-61, SP-SC-120
    - In [models-list-meter-8.md](models-list-meter-8.md): SP-SC-61, SP-SC-62, SP-SC-63, SP-SC-67, SP-SC-70, SP-SC-72, SP-SC-73, SP-SC-74, SP-TH-121, SP-TH-67, SP-TH-68, SP-TH-69, SP-TH-89, SP-TH-114, SP-TH-118, SP-SC-94, SP-SC-96, SP-SC-97, SP-SC-110, SP-SC-111, SP-MP-36
    - In [git-branches-commit-9.md](git-branches-commit-9.md): SP-SC-115
    - In [models-list-meter-9.md](models-list-meter-9.md): SP-MP-37, SP-MP-48, SP-MP-64, SP-MP-71, MA-718, MA-733, MA-760, MA-1145, LO-30, AS-211, AS-212, AS-4006, AS-4007, AS-4009, SP-MP-23, SP-MP-24, SP-SC-69, SP-SC-95, AS-4905, SP-SC-122, SP-D6, RD-2114
    - In [models-list-meter-4.md](models-list-meter-4.md): SP-HA-320
    - In [git-workspace-worktrees-8.md](git-workspace-worktrees-8.md): LO-41
    - In [verification-proof-11.md](verification-proof-11.md): AS-2313
    - In [git-workspace-worktrees-9.md](git-workspace-worktrees-9.md): AS-4906
    - In [harness-setup-accounts-14.md](harness-setup-accounts-14.md): SP-HA-324
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-116
    - In [git-guards-6.md](git-guards-6.md): SP-SC-100
    - In [git-guards-5.md](git-guards-5.md): SP-SC-125
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
    - In [harness-test-recordings-3.md](harness-test-recordings-3.md): CU-01
<!-- prettier-ignore-end -->
<!-- decisions:end -->

### A row that a later row replaces

This row bears on no feature. The row that replaces it is with the texts that a Harness writes.

<!-- decisions:rows SP-MP-70 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SP-MP-70** (decision, shared, proof: none, replaced by SP-MP-71) Replaced by SP-MP-71. · Reason: Not confirmed as on purpose: see SP-MP-71. · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/settings-pages-catalog-model-picker-audit-additions-sp-mp-58-to-sp-mp-71.md) [2](https://github.com/audio-dog/cogwork/issues/1764#issuecomment-7849488052)
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this area

<!-- decisions:out-of-scope MO-11b -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **MO-11b** (feature, Out (map), chat only, proof: none, the answer is Out (map)) A "text generator" API writes them · Reason: Model provider API · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-agent-control.md)
  - In t3code: A second model writes thread titles, branch names, commit messages, and pull request text. It is a coding agent, or a "text generator" API (OpenAI, Anthropic, OpenRouter, OpenAI-compatible).
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/text-generation.md`
    - `.repos/t3code/apps/web/src/components/settings/TextGeneratorsSettings.tsx`
  - Rows that bear on it
    - In [process-rules-3.md](process-rules-3.md): DL-01
    - In [models-list-meter-8.md](models-list-meter-8.md): SP-TH-114
<!-- prettier-ignore-end -->
<!-- decisions:end -->
