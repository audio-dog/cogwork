# Audit: browser, pull requests and hosts, issue trackers (BR, SC, IS)

Labels: **[S]** read in source, **[D]** read in docs. Paths use the index prefixes (`web/` = `apps/web/src`, `desk/` = `apps/desktop/src`, `srv/` = `apps/server/src`, `con/` = `packages/contracts/src`, `pkg/` = `packages`, `user/` = `docs/user`).

Main result: the code of these areas changed little after the old commit. Most new rows are features that the inventory missed. "Missed" means that I found the UI string or the file at the old commit also.

## 1. New features

| ID | Feature | The person sees and does | Agents | Evidence | Added or missed | Out of scope |
|---|---|---|---|---|---|---|
| BR-13 | Screenshot of a browser tab | A camera button captures the tab. A toast gives **Attach to chat** and **Copy path**. `Shift`-click records. | all | [S] `web/components/preview/PreviewChromeRow.tsx`, `PreviewView.tsx` | missed | — |
| BR-14 | Style editor on a picked element | The annotation editor (desktop) changes font, colours, opacity, radius, border, size, padding, margin and gap of the element live. The changes go with the annotation (`styleChanges`). | all | [S] `desk/preview/PickPreload.ts`, `PickedElementPayload.ts` | missed | — |
| BR-15 | Annotation tools | Tools Select, Region, Draw (freehand), Erase. The comment can be dictated. `Enter` attaches the annotation and a screenshot. `Cmd/Ctrl+Enter` sends. | all | [S] `desk/preview/PickPreload.ts`; `web/components/preview/PreviewAnnotationSpeech.tsx` | missed | — |
| BR-16 | Browser tools menu | The **⋮** menu has Hard reload, Open DevTools, Clear cookies, Clear cache, zoom, and the profile name. Commands `preview.toggle`, `.refresh`, `.focusUrl`, `.zoomIn/Out`, `.resetZoom` have keybindings. | all | [S] `web/components/preview/PreviewMoreMenu.tsx`; `con/keybindings.ts` | missed | — |
| BR-17 | Separate preview window | A tab or the floating preview moves into its own window (**Open separate preview window**, **Pop into separate window**). | all | [S] `PreviewMoreMenu.tsx`, `ThreadPreviewMiniPlayer.tsx`, `web/browser/serverPictureInPicture.ts` | missed | — |
| BR-18 | New-tab page | An empty tab lists the live local servers and the recently used URLs. The person removes a URL from the history. | all | [S] `web/components/preview/PreviewEmptyState.tsx`, `PreviewRecentUrlCard.tsx` | missed | — |
| BR-19 | Page dialogs, sign-in, files | The panel shows a page dialog, an HTTP sign-in form, a file chooser, select options, and a download card. On a tab of the agent the person clicks Take control first. The agent answers a dialog with `preview_dialog`. HTTP sign-in is for the person only. | all. Agent part: agents with t3code MCP tools | [S] `web/browser/ServerBrowserSurface.tsx`, `web/components/preview/PreviewUnreachable.tsx`, `srv/mcp/toolkits/preview/tools.ts` | missed | — |
| BR-20 | Agent cursor | A pointer on the page shows where the agent clicks. | agents with t3code MCP tools | [S] `web/components/preview/AgentBrowserCursor.tsx` | missed | — |
| BR-21 | More browser tools for the agent | The agent runs JavaScript (`preview_evaluate`), records the tab (`preview_recording_start/stop`), resizes it, sets light or dark, uploads files, drags, waits, opens a dev server by port, and lists and closes tabs (`t3_preview_list`, `t3_preview_close`). | Claude, Codex, Cursor SDK (each gets the `t3-code` MCP server) | [S] `srv/mcp/toolkits/preview/tools.ts`, `previewControls/tools.ts`; `pkg/provider-cursor/src/server/adapter.ts` | missed | — |
| BR-22 | HTML preview width | **Settings → Appearance** lets a visual reply grow wider than the chat (match chat, wide, full). The full-screen view has zoom. | — | [S] `web/components/settings/AppearanceSettingsPanel.tsx`, `con/settings.ts` (`htmlPreviewWidth`), `web/components/chat/HtmlRenderDialog.tsx` | missed | — |
| SC-17 | Sign in with GitHub (app) | A button starts a device-code sign-in (**Copy code & open GitHub**). The person installs the app on an organization and signs out. The text promises a higher API rate limit than a token. | — | [S] `web/components/settings/SourceControlAppSignInSettings.tsx`, `pkg/source-control-github/src/server/GitHubAppSignIn.ts` | missed | — |
| SC-18 | Pull request actions on the thread details card | The row shows one action for the state: **Resolve** (conflicts), **Ready**, **Fix** (failed checks), **Merge** (with confirm). Resolve and Fix put a task in the composer of the thread, or start a thread. A popover lists the checks. An eye icon stops the watch. | all | [S] `web/components/chat/ThreadDetailsPrRow.tsx`, `web/components/pullRequest/pullRequestDetail.logic.ts` | missed | — |
| SC-19 | Give a pull request to an agent | On the pull request: **Ask a question**, **Explain this PR**, fix the findings, **Resolve conflicts**. On a comment: **Fix in a thread**, **Add to chat**. On diff lines: **Add to agent**. On a guide stop: **Ask agent**. Each opens a thread with the context, or fills the composer. | all | [S] `web/components/pullRequest/PullRequestActionsMenu.tsx`, `PullRequestReviewAnnotation.tsx`, `PullRequestCodeTab.tsx`, `pullRequestDetail.logic.ts` | missed | PR review |
| SC-20 | Hover cards on links | A pull request link or an issue link in a message shows a card with its state. A click opens it in the app. | all | [S] `web/components/ChatMarkdown.tsx`, `pullRequest/PullRequestLinkPreview.tsx`, `issue/IssueLinkPreview.tsx` | missed | — |
| SC-21 | Link a review on a host with no integration | The agent links a custom HTTP(S) review URL with a repository path and a number. The link is saved. No status shows. | agents with t3code MCP tools | [D] `user/source-control.md`; [S] `srv/pullRequest/pullRequestTarget.ts` | added | — |
| SC-22 | Default merge method | A setting gives the default (merge, squash, rebase, fast-forward) for an environment, with a project override. | — | [S] `web/components/settings/ProjectDefaultsSettings.tsx`, `con/settings.ts` | missed | PR review |

No new IS row. See IS-03 below.

## 2. Changed rows (after the old commit)

- **BR-10**: only a Full access thread can name a local image by path. Other threads embed a `data:` URI. [D] `user/html-renders.md`; [S] `srv/mcp/toolkits/html/handlers.ts`.
- **BR-01**: a popup that closes goes back to the tab that opened it. The desktop asks before it leaves a page with unsaved changes. [S] `con/preview.ts`, `desk/preview/Manager.ts`.
- **BR-05**: a recording larger than the upload limit attaches by path when the agent can read local files. [S] `web/components/preview/PreviewView.tsx`.
- **BR-06**: the tab status tells the agent why a tab is not visible and when a tab has no browser profile. [S] `con/previewAutomation.ts`.
- **SC-10**: `unwatch_pull_request` tells the agent that the thread stays snoozed. The `link_pull_request` text no more says that the thread settles on merge; the setting `sidebarAutoSettleOnMerge` is still there (TH-19). [S] `srv/mcp/toolkits/pullRequests/tools.ts`.
- **SC-11**: in a multi-repository project, `pull_request_create` opens the pull request from the one repository the thread works in, and fails if there are several. [S] `srv/mcp/toolkits/pullRequests/handlers.ts`.
- **SC-12**: the dialog takes a URL of a second host (a TanStack Source pull request in a GitHub checkout) and the `cafe pr checkout` command. [S] `web/components/PullRequestThreadDialog.tsx`, `pkg/source-control-gitcafe/src/shared/definition.ts`.
- **SC-15**: the trailer of the GitHub Copilot bot is removed also. [S] `pkg/source-control-core/src/server/mergeMessage.ts`.
- **SC-01**: a `cursor.com/codebase/<owner>/<repo>` page URL resolves to a Cursor Origin repository. GitHub errors name the account and the credential in use. [S] `pkg/source-control-cursor-origin/src/shared/definition.ts`, `pkg/source-control-github/src/server/GitHubCredentials.ts`.
- **IS-03**: GitCafe issue URLs are recognised. **IS-06**: `link_issue` refuses a project that has no tracker for the issue. [S] `pkg/source-control-gitcafe/src/shared/definition.ts`, `srv/mcp/toolkits/issues/handlers.ts`.
- No row was removed. No MCP tool name changed in `preview`, `html`, `pullRequests`, `issues`, `device`.

## 3. Rows that are wrong, incomplete, or not confirmed

- **BR-04**: "all" is too wide. The picker is a desktop preload (`desk/preview/PickPreload.ts`); [D] `user/remote-access.md` says that it works on tabs that load locally. I did not confirm it on streamed web tabs.
- **BR-05**: the agent records also (BR-21).
- **BR-10**: the agent has a second tool, `html_preview`, which returns a PNG and the console output before `html_render`. [S] `srv/mcp/toolkits/html/tools.ts`.
- **BR-11**: confirmed. Only the Codex and Claude adapters supply `mcpApps`. Cursor SDK has none. [S] `srv/orchestration-v2/Adapters/`.
- **SC-01**: not only CLI login or token. Also the GitHub app (SC-17), an account picker for several `gh` logins, environment variables, and "Offer when adding or publishing a project" for each host. [S] `web/components/settings/SourceControlAccountSettings.tsx`, `SourceControlSettings.tsx`.
- **SC-02**: omits **Follow pull request templates**, the **Source control writer model**, and the styles Conventional Commits, Repository conventions, Custom. [S] `web/components/settings/SourceControlWritingSettings.tsx`.
- **SC-04, SC-05, SC-08**: omit Update branch, Update with rebase, Convert to draft, Ready for review, Delete branch, Close or Reopen with comment, Allow edits from maintainers, reactions, Resolve and Unresolve, a bot-comment filter, and **Auto-merge stack**. [S] `web/components/pullRequest/PullRequestActionsMenu.tsx`, `PullRequestBaseBranch.tsx`, `PullRequestStackMenu.tsx`.
- **SC-07**: confirmed, Codex and Claude only (`INVESTIGATING_DRIVERS`). [S] `srv/textGeneration/TextGeneration.ts`.
- **SC-10**: the wake list is short. Also: required checks passed, a merge-queue drop, a close. The watch stops after 10 comment-only wakes or 8 failed reads. The person toggles it in Linked items. [D] `user/source-control.md`.
- **SC-11**: omits `pull_request_review` (approve, request changes, line comments), `pull_request_respond` (reply, resolve), `ci_rerun`, the guide tools, and a stack merge. [S] `srv/mcp/toolkits/pullRequests/tools.ts`.
- **SC-12**: not only a worktree. The dialog and **Check out** on the pull request offer "In this repository" or "In a separate worktree". [S] `web/components/pullRequest/PullRequestDetailActions.tsx`.
- **IS-02**: omits labels, assignees, and the Jira Service Management choice Internal note or Reply to customer. [S] `web/components/issue/IssueDetailPanel.tsx`, `IssueCommentComposer.tsx`.
- **IS-03**: the source has two more trackers at both commits: GitCafe and TanStack Source. [S] `pkg/source-control-gitcafe/src/server/GitCafeIssueTracker.ts`, `pkg/source-control-tanstack-source/src/server/TanStackSourceIssueTracker.ts`.
- **Not found**: a control that starts a thread from an issue. `web/components/issue` has only **Link to this thread** and a thread picker.
- **Not verified**: which hosts support auto-merge, and the Bitbucket and Azure DevOps limits. They are from the docs only.

## 4. Open items resolved

- "Work on PR" (mobile): the label is built from a template in `apps/mobile/src/features/pull-requests/PullRequestControls.tsx` ("Work on" + PR, MR, or change request). [S]
- The old commit is not an ancestor of the latest commit in the vendored repository (shallow history). The diffs are tree to tree.

## 5. Coverage

- **Read completely**: the part file; `docs/user/browser.md`, `browser-import.md`, `default-browser.md`, `html-renders.md`, `source-control.md`, `triage.md`; the diffs of `html-renders.md`, `source-control.md`, `thread-sidebar.md`, `tools.md`, `diffs.md`; the diffs of the five toolkits; the tool names and descriptions of `preview`, `previewControls`, `html`, `pullRequests`, `issues`.
- **Read as diff, by changed lines and comments**: `web/components/preview`, `web/browser`, `web/components/pullRequest`, `web/components/issue`, `desk/preview`, `srv/preview`, `srv/pullRequest`, `srv/issue`, `srv/sourceControl`, `con/pullRequest.ts`, `con/preview*.ts`, and the non-test source of `pkg/source-control-*` and `pkg/issue-tracker-*`.
- **Swept by UI string at the latest commit**: all files of `web/components/preview`, `web/browser`, `web/components/pullRequest`, `web/components/issue`, the source control and issue tracker settings files; the keys of `con/settings.ts`, `con/keybindings.ts`, `con/orchestrationV2.ts` for these areas; the command palette titles.
- **Not read**: most component files in full; `apps/mobile` and `apps/mobile-nitro` (one label only); the test files; `srv/device` and the device UI (RM-14 is not in my areas; its toolkit diff changes error text only); `srv/mcpApps/McpSignIn.ts` (MCP sign-in, area MS); the GraphQL files; the Jira package beyond its file list. I did not run t3code.
