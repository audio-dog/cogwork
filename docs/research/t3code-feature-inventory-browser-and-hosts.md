# t3code feature inventory: browser, pull requests, and issue trackers

Part of the [t3code feature inventory](./t3code-feature-inventory.md). Date: 2026-12-03. Resolves
[#1515](https://github.com/audio-dog/cogwork/issues/1515).

The index gives the terms, the evidence labels (**[S]**, **[D]**, **[I]**), and the path prefixes.

## Browser, preview, and HTML renders (12 features)

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| BR-01 | Built-in browser | A browser tab opens beside the thread. It has an address bar, find on page, zoom, a search engine setting, and an "open links in" setting. | all | `user/browser.md`; `web/components/preview/PreviewPanel.tsx` | none | — |
| BR-02 | Browser profiles and cookie import | Profiles keep cookies apart. On desktop the person copies signed-in cookies from Chrome, Safari, Firefox, Zen, or Helium. | all | `user/browser-import.md`; `web/components/settings/BrowserImportWizard.tsx` | none | — |
| BR-03 | Viewport and appearance | Fill, freeform, or phone and tablet sizes with rotation. Light, dark, or system. | all | `user/browser.md`; `web/browser/BrowserDeviceToolbar.tsx` | none | — |
| BR-04 | Element picker and annotations | The person picks an element or marks an area of the page. It goes to the composer as a chip. | all | `user/browser.md`; `desk/preview/PickPreload.ts` | none | — |
| BR-05 | Screen recording | A toolbar button records the browser tab. Settings set the frame rate and show key and mouse presses. | all | `user/browser.md`; `web/browser/browserRecording.ts` | none | — |
| BR-06 | Agent browser access | The agent opens tabs, navigates, clicks, types, reads a snapshot, and takes screenshots with `preview_*` tools. The person clicks Take control before they use the tab of the agent. | agents with t3code MCP tools | `user/browser.md`; `srv/mcp/PreviewAutomationBroker.ts` | none | — |
| BR-07 | Floating preview | A tab that the agent opens floats over the chat as a small player. | all | `user/browser.md`; `web/components/preview/ThreadPreviewMiniPlayer.tsx` | none | — |
| BR-08 | Browser on a remote machine | Web and mobile get a video stream of a headless Chromium on the host. Desktop loads the page locally through a preview tunnel. The person forwards ports. | all | `user/remote-access.md`; `web/browser/ServerBrowserSurface.tsx` | none | remote |
| BR-09 | Default browser (macOS) | The desktop app can be the default web browser. A link opens in the browser panel of the active thread or in a new thread. | all | `user/default-browser.md`; `desk/ipc/methods/preview.ts` | none | — |
| BR-10 | Visual replies (HTML renders) | The agent makes a chart, a diagram, or a mockup as an HTML page. The page shows above the reply in a sandbox, and opens full size. | agents with t3code MCP tools (`html_render`) | `user/html-renders.md`; `web/components/chat/HtmlRenderFrame.tsx` | none | — |
| BR-11 | MCP Apps | An MCP server shows an interactive UI under its tool call. t3code asks before the app runs a tool that writes, posts a message, or saves a file. | Codex, Claude Code 2.1.301+ | `user/html-renders.md`; `web/components/chat/McpAppFrame.tsx` | none | — |
| BR-12 | Diagrams and math in messages | Mermaid code blocks show as diagrams **[S]**. A setting renders LaTeX math. | all | `user/appearance.md`; `web/components/chat/MermaidDiagram.tsx` | Partial: Markdown with code highlight (`rend/components/markdown.tsx`) | — |

## Pull requests and source control hosts (16 features)

The map puts **pull request review inside the app** out of scope. The rows with that flag are the
review surface. The other rows are about how a thread makes, links, and follows a pull request.

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| SC-01 | Connect source control hosts | Settings connect GitHub, GitLab, Forgejo, Gitea, Bitbucket, Azure DevOps, GitCafe, Cursor Origin, and TanStack Source (beta), through a host CLI login or a token. Rescan finds logins. | all | `user/source-control.md`; `web/components/settings/SourceControlSettings.tsx` | GitHub only, as a Connection (`rend/components/connections-surface.tsx`; `eng/source-control.ts`) | — |
| SC-02 | Open a pull request from a thread | Git actions commit, push, and open the pull request. A model writes the title and the description. Settings give the writing style. | all | `user/source-control.md`; `web/components/settings/SourceControlWritingSettings.tsx` | The Engine opens it: an output action or the `publish-pull-request` Tool (`eng/pull-request-publication.ts`) | — |
| SC-03 | Pull requests page | A page lists pull requests with filters, sort, and saved views. `Shift`-drag closes many (GitHub). | all | `user/source-control.md`; `web/components/pullRequest/PullRequestsPage.tsx` | Partial: the Attention tab lists Ready to merge items (`rend/components/attention-board.tsx`) | PR review |
| SC-04 | Pull request detail and review | Summary, timeline, code, checks, and commits. The person comments on lines, submits a review, requests reviewers, sets labels, and edits the title. | all. GitCafe: no line comments | `user/source-control.md`; `web/components/pullRequest/PullRequestDetailPanel.tsx` | Partial: the Pull request section shows checks, reviews, and mergeable state, read-only (`rend/components/pull-request.tsx`) | PR review |
| SC-05 | Merge and related actions | Merge, auto-merge, open a revert pull request, approve fork workflows. | Auto-merge: GitHub, GitLab, Azure DevOps | `user/source-control.md`; `web/components/pullRequest/PullRequestDetailActions.tsx` | none. "No in-app merge" (`apps/desktop/GLOSSARY-surfaces.md`) | PR review |
| SC-06 | Mark files viewed | The person checks off files in the code tab. | all | `user/source-control.md`; `web/components/pullRequest/filesViewedStore.ts` | none | PR review |
| SC-07 | Review guides (beta) | An agent reads the pull request in a read-only checkout and writes an ordered tour of the change. | Claude, Codex | `user/source-control.md`; `web/components/pullRequest/PullRequestGuideTab.tsx` | none | PR review |
| SC-08 | GitHub stacks | The page shows the layers of a stack. Merge stack merges a pull request and the layers below. Rebase stack updates the remote branches. | all | `user/source-control.md`; `web/components/pullRequest/PullRequestStackMenu.tsx` | Partial: the Engine puts the pull request of a blocked Work item in a Stack (`eng/stack-selection.ts`) | PR review |
| SC-09 | Link a pull request to a thread | The server links an open pull request that matches the branch of the thread. The person links or unlinks by hand. A Linked items panel lists them. | all | `user/thread-sidebar.md`; `web/components/pullRequest/ThreadPullRequestsPanel.tsx` | The Link key resolves the pull request of a Work item (`eng/worktree-link-key.ts`) | — |
| SC-10 | Watch a pull request | The person asks the agent to watch a pull request. The server polls each 2 minutes and wakes the agent on a failed check, a new review, a conflict, or a merge. | all. A subagent cannot watch | `user/source-control.md`; `con/orchestrationV2.ts` (`thread.pull-request.watch`) | Partial: the source control Trigger source and a follow-up Operation react to pull request state (`eng/provider-trigger-source.ts`) | — |
| SC-11 | Pull request tools for the agent | The agent reads, opens, updates, comments on, and merges pull requests, and reads CI logs, with the sign-in of the person. | agents with t3code MCP tools | `user/source-control.md`; `srv/mcp/toolkits/pullRequests` | `publish-pull-request` Engine tool (`eng/publish-pull-request-tool.ts`); `gh` through a granted Connection | — |
| SC-12 | Start a thread on a pull request **[S]** | A dialog starts a worktree thread on the branch of a pull request. | all | `web/components/PullRequestThreadDialog.tsx` | Partial: a pull request Trigger starts a Run for that pull request | — |
| SC-13 | Pull request status on the thread | The thread row and the details card show the state and the checks of the linked pull request. | all | `user/thread-sidebar.md`; `web/components/chat/ThreadDetailsPrRow.tsx` | PR summary on the Item tab and the Attention card (`rend/components/pull-request.tsx`) | — |
| SC-14 | Open pull request links in the app | A setting opens pull request and commit links in t3code, not in the external browser. | all | `user/diffs.md`; `web/components/settings/SettingsPanels.logic.ts` | none. A button opens the code host (`rend/components/attention-board-card.tsx`) | PR review |
| SC-15 | Remove agent credits on merge | A setting removes agent co-author trailers from GitHub merge commits. | GitHub | `user/source-control.md`; `web/components/settings/ProjectDefaultsSettings.tsx` | none | PR review |
| SC-16 | Pull request sharing across machines | One machine reads or acts on pull requests through a second machine that has the sign-in. | all | `user/source-control.md`; `web/components/settings/PullRequestRoutingSettings.tsx` | none | remote |

## Issue trackers (7 features)

| ID | Feature | The person sees and does | Agents | t3code source | Cogwork today | Out of scope |
|---|---|---|---|---|---|---|
| IS-01 | Issues page | A page lists issues from all connected trackers, with filters, search, and saved views. | all | `user/source-control.md`; `web/components/issue/IssuesPage.tsx` | Partial: the Feed shows the Work items that Triggers admit. Open item resolves one reference (`rend/components/open-item-field.tsx`) | — |
| IS-02 | Issue detail | The person reads an issue, comments, edits it, and moves it to a new state. | all | `user/source-control.md`; `web/components/issue/IssueDetailPanel.tsx` | none in the app. Output actions write to the tracker (`eng/workflow-actions-issue.ts`) | — |
| IS-03 | Trackers on the code hosts | GitHub, GitLab, Azure DevOps, and Forgejo issues. | all | `user/source-control.md`; `con/issue.ts` | GitHub Issues (`eng/github`) | — |
| IS-04 | Linear | The person connects an API key and binds teams to a project. More than one account is possible. | all | `user/source-control.md`; `pkg/issue-tracker-linear` | Linear Connection and Linear teams on a Workspace (`eng/linear`) | — |
| IS-05 | Jira Cloud | The person connects a site, an email, and an API token, then binds Jira projects. | all | `user/source-control.md`; `pkg/issue-tracker-jira` | none | — |
| IS-06 | Link an issue to a thread | "Link to this thread" on an issue, or the agent calls `link_issue`. Linked items lists it. | all | `user/source-control.md`; `web/components/issue/IssueThreadLinks.tsx` | By design: each Run is about one Work item | — |
| IS-07 | Issue tools for the agent **[S]** | The agent lists, reads, creates, and comments on issues, and sets their state. | agents with t3code MCP tools | `srv/mcp/toolkits/issues`; `user/source-control.md` | Issue output actions and the issue search tool (`eng/issue-search-tool.ts`) | — |
