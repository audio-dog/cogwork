# Composer input mentions: the next sections of the area (part 6)

This file continues [composer-input-mentions.md](composer-input-mentions.md). It holds the next sections
of that file.

## Pull request reference

A person can name a pull request of the Repository with its number or with a word of its title.

<!-- decisions:features CO-09 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-09** (feature, In, chat only, proof: scenario) Pull request reference (`#`) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: `#` lists recent pull requests. Digits match a number. A word searches.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/packages/shared/src/composerTrigger.ts`
    - `.repos/t3code/apps/web/src/components/chat/useComposerMenuItems.ts`
    - `.repos/t3code/packages/shared/src/composerPullRequestMatches.ts`
    - `.repos/t3code/apps/web/src/components/pullRequest/pullRequestList.logic.ts`
    - `.repos/t3code/apps/web/src/components/chat/ComposerCommandMenu.tsx`
    - `.repos/t3code/apps/web/src/components/chat/ChatComposer.tsx`
    - `.repos/t3code/apps/web/src/components/pullRequest/pullRequestDetail.logic.ts`
    - `.repos/t3code/apps/web/src/lib/composerContextRecords.ts`
    - `.repos/t3code/apps/web/src/components/composerContextPresentation.tsx`
    - `.repos/t3code/apps/web/src/components/PullRequestContextDetails.tsx`
    - `.repos/t3code/apps/web/src/components/chat/UserMessageContextChips.tsx`
    - `.repos/t3code/apps/web/src/components/contextChipParts.tsx`
  - Acceptance lines
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): CO-09.1, CO-09.2, CO-09.3, CO-09.4
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): CO-09.5, CO-09.6, CO-09.7, CO-09.8, CO-09.9, CO-09.10, CO-09.11, CO-09.12, CO-09.13, CO-09.14, CO-09.15, CO-09.16
  - Rows that bear on it
    - In [composer-commands-drafts-2.md](composer-commands-drafts-2.md): LP-289
    - In [composer-commands-drafts-4.md](composer-commands-drafts-4.md): LP-233, LP-290, MA-434, AS-4101, AS-4202
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): MA-905, PM-24, GC-70, GC-72, AS-4105, AS-4605
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in the first build

<!-- decisions:out-of-scope CO-08 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CO-08** (feature, Later, chat only, proof: none, the answer is Later) Model mention (`@opus`) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: `@opus` names a model in the prompt (for delegation). The thread model does not change.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/composer.md`
    - `.repos/t3code/apps/web/src/components/chat/ModelMentionChip.tsx`
  - Rows that bear on it
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): HA-03
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A row that a later row replaced

This row belongs to no feature. Its words name the row that has its place.

<!-- decisions:rows LP-122 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **LP-122** (prototype item, words, chat only, proof: none, replaced by LP-287) Replaced by LP-287. · Reason: the t3code app (the vendored source has "Ask anything...") | W | Serves: CO · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/chat-home-layout-prototype-catalog-home-and-first-pass.md) [2](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715376958)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
