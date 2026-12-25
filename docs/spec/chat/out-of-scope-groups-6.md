# Out of scope groups: the next sections of the area (part 6)

This file continues [out-of-scope-groups.md](out-of-scope-groups.md). It holds the next sections of that
file.

## Not in this spec: the built-in browser and MCP Apps

<!-- decisions:out-of-scope BR-01, BR-02, BR-03, BR-04, BR-05, BR-06, BR-07, BR-08, BR-09, BR-11, BR-13, BR-14, BR-15, BR-16, BR-17, BR-18, BR-19, BR-20, BR-21 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **BR-01** (feature, Later, chat only, proof: none, the answer is Later) Built-in browser tab: address bar, find, zoom · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A browser tab opens beside the thread. It has an address bar, find on page, zoom, a search engine setting, and an "open links in" setting.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/browser.md`
    - `.repos/t3code/apps/web/src/components/preview/PreviewPanel.tsx`
  - Rows that bear on it
    - In [diffs-files-4.md](diffs-files-4.md): FS-A2
- **BR-02** (feature, Later, chat only, proof: none, the answer is Later) Browser profiles and cookie import · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: Profiles keep cookies apart. On desktop the person copies signed-in cookies from Chrome, Safari, Firefox, Zen, or Helium.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/browser-import.md`
    - `.repos/t3code/apps/web/src/components/settings/BrowserImportWizard.tsx`
- **BR-03** (feature, Later, chat only, proof: none, the answer is Later) Viewport sizes and appearance · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: Fill, freeform, or phone and tablet sizes with rotation. Light, dark, or system.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/browser.md`
    - `.repos/t3code/apps/web/src/browser/BrowserDeviceToolbar.tsx`
- **BR-04** (feature, Later, chat only, proof: none, the answer is Later) Element picker and annotations · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The person picks an element or marks an area of the page. It goes to the composer as a chip.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/browser.md`
    - `.repos/t3code/apps/desktop/src/preview/PickPreload.ts`
- **BR-05** (feature, Later, chat only, proof: none, the answer is Later) Screen recording · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A toolbar button records the browser tab. Settings set the frame rate and show key and mouse presses.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/browser.md`
    - `.repos/t3code/apps/web/src/browser/browserRecording.ts`
- **BR-06** (feature, Later, chat only, proof: none, the answer is Later) The agent controls the browser (T) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The agent opens tabs, navigates, clicks, types, reads a snapshot, and takes screenshots with `preview_*` tools. The person clicks Take control before they use the tab of the agent.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/browser.md`
    - `.repos/t3code/apps/server/src/mcp/PreviewAutomationBroker.ts`
  - Rows that bear on it
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
- **BR-07** (feature, Later, chat only, proof: none, the answer is Later) Floating preview · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A tab that the agent opens floats over the chat as a small player.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/browser.md`
    - `.repos/t3code/apps/web/src/components/preview/ThreadPreviewMiniPlayer.tsx`
- **BR-08** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Browser on a remote machine · Reason: Remote access · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: Web and mobile get a video stream of a headless Chromium on the host. Desktop loads the page locally through a preview tunnel. The person forwards ports.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/remote-access.md`
    - `.repos/t3code/apps/web/src/browser/ServerBrowserSurface.tsx`
- **BR-09** (feature, Later, chat only, proof: none, the answer is Later) Default browser on macOS · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The desktop app can be the default web browser. A link opens in the browser panel of the active thread or in a new thread.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/default-browser.md`
    - `.repos/t3code/apps/desktop/src/ipc/methods/preview.ts`
  - Rows that bear on it
    - In [diffs-files-4.md](diffs-files-4.md): FS-A2
- **BR-11** (feature, Later, chat only, proof: none, the answer is Later) MCP Apps · Reason: Claude, Codex only · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: An MCP server shows an interactive UI under its tool call. t3code asks before the app runs a tool that writes, posts a message, or saves a file.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/html-renders.md`
    - `.repos/t3code/apps/web/src/components/chat/McpAppFrame.tsx`
- **BR-13** (feature, Later, chat only, proof: none, the answer is Later) Screenshot of a browser tab (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A camera button captures the tab. A toast gives **Attach to chat** and **Copy path**. `Shift`-click records.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/preview/PreviewChromeRow.tsx`
    - `.repos/t3code/apps/web/src/components/preview/PreviewView.tsx`
- **BR-14** (feature, Later, chat only, proof: none, the answer is Later) Style editor on a picked element (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The annotation editor (desktop) changes font, colours, opacity, radius, border, size, padding, margin and gap of the element live. The changes go with the annotation (`styleChanges`).
  - Files of t3code to read before the build
    - `.repos/t3code/apps/desktop/src/preview/PickPreload.ts`
    - `.repos/t3code/apps/desktop/src/preview/PickedElementPayload.ts`
- **BR-15** (feature, Later, chat only, proof: none, the answer is Later) Annotation tools: select, region, draw, erase (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: Tools Select, Region, Draw (freehand), Erase. The comment can be dictated. `Enter` attaches the annotation and a screenshot. `Cmd/Ctrl+Enter` sends.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/desktop/src/preview/PickPreload.ts`
    - `.repos/t3code/apps/web/src/components/preview/PreviewAnnotationSpeech.tsx`
- **BR-16** (feature, Later, chat only, proof: none, the answer is Later) Browser tools menu: reload, DevTools, clear cookies and cache (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The **⋮** menu has Hard reload, Open DevTools, Clear cookies, Clear cache, zoom, and the profile name. Commands `preview.toggle`, `.refresh`, `.focusUrl`, `.zoomIn/Out`, `.resetZoom` have keybindings.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/preview/PreviewMoreMenu.tsx`
    - `.repos/t3code/packages/contracts/src/keybindings.ts`
- **BR-17** (feature, Later, chat only, proof: none, the answer is Later) Separate preview window (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A tab or the floating preview moves into its own window (**Open separate preview window**, **Pop into separate window**).
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/preview/PreviewMoreMenu.tsx`
    - `.repos/t3code/apps/web/src/components/preview/ThreadPreviewMiniPlayer.tsx`
    - `.repos/t3code/apps/web/src/browser/serverPictureInPicture.ts`
- **BR-18** (feature, Later, chat only, proof: none, the answer is Later) New-tab page with local servers and recent URLs (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: An empty tab lists the live local servers and the recently used URLs. The person removes a URL from the history.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/preview/PreviewEmptyState.tsx`
    - `.repos/t3code/apps/web/src/components/preview/PreviewRecentUrlCard.tsx`
- **BR-19** (feature, Later, chat only, proof: none, the answer is Later) Page dialogs, HTTP sign-in, file chooser, downloads (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The panel shows a page dialog, an HTTP sign-in form, a file chooser, select options, and a download card. On a tab of the agent the person clicks Take control first. The agent answers a dialog with `preview_dialog`. HTTP sign-in is for the person only.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/browser/ServerBrowserSurface.tsx`
    - `.repos/t3code/apps/web/src/components/preview/PreviewUnreachable.tsx`
    - `.repos/t3code/apps/server/src/mcp/toolkits/preview/tools.ts`
- **BR-20** (feature, Later, chat only, proof: none, the answer is Later) Agent cursor on the page (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A pointer on the page shows where the agent clicks.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/preview/AgentBrowserCursor.tsx`
- **BR-21** (feature, Later, chat only, proof: none, the answer is Later) More browser Tools for the agent (N) (T) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The agent runs JavaScript (`preview_evaluate`), records the tab (`preview_recording_start/stop`), resizes it, sets light or dark, uploads files, drags, waits, opens a dev server by port, and lists and closes tabs (`t3_preview_list`, `t3_preview_close`).
  - Files of t3code to read before the build
    - `.repos/t3code/apps/server/src/mcp/toolkits/preview/tools.ts`
    - `.repos/t3code/packages/provider-cursor/src/server/adapter.ts`
  - Rows that bear on it
    - In [approvals-questions-8.md](approvals-questions-8.md): TO-11
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this spec: a custom frontend

<!-- decisions:out-of-scope CF-01, CF-02, CF-03, CF-04, CF-05 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **CF-01** (feature, Later, chat only, proof: none, the answer is Later) Custom frontend: the desktop app loads a different web UI (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: **View → Use Custom Frontend…**. The person pastes a dev server URL (live edits) or a build folder (reload on change), then **Trust and Use**. The device remembers it. Servers and agents continue.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/custom-frontends.md`
    - `.repos/t3code/apps/desktop/src/app/DesktopCustomFrontend.ts`
    - `.repos/t3code/apps/desktop/src/window/DesktopFrontendPicker.ts`
- **CF-02** (feature, Later, chat only, proof: none, the answer is Later) Restore the bundled frontend; recovery (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: **View → Restore Bundled Frontend**. The error page and the crash screen have Try again and Use bundled frontend. The window reloads when the source returns. Startup uses the bundled frontend if the source is missing or its identity changed.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/desktop/src/window/DesktopFrontendPages.ts`
    - `.repos/t3code/apps/desktop/src/window/DesktopApplicationMenu.ts`
- **CF-03** (feature, Later, chat only, proof: none, the answer is Later) Procedures for a fork of the UI (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: The doc gives a prompt for an agent to show its UI edits live, the steps to build a fork, and a prompt for an agent to rebase the fork on the tag of the installed version.
- **CF-04** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Custom frontend from a dev server on a second machine (N) · Reason: Remote access · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: The person pastes a Tailscale or LAN URL and compares a fingerprint.
- **CF-05** (feature, Out (map), chat only, proof: none, the answer is Out (map)) Remote sign-in stays with a custom frontend (N) · Reason: Remote access · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: The sign-in stays when the frontend changes.
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Not in this spec: other features

<!-- decisions:out-of-scope XX-5, XX-6, XX-7 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **XX-5** (feature, Never, chat only, proof: none, the answer is Never) Move threads from version 1 of t3code (N) · Reason: Only t3code has a version 1 · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: First start of version 2 copies and migrates the old database. Messages migrate; sessions, diffs, and tool activity do not.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/thread-migration.md`
- **XX-6** (feature, Later, chat only, proof: none, the answer is Later) Open source licences page (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: Settings → About → View licenses, with search.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/open-source-licenses.md`
    - `.repos/t3code/apps/web/src/routes/_chat.settings.open-source-licenses.tsx`
- **XX-7** (feature, Never, chat only, proof: none, the answer is Never) "Star us on GitHub" prompt (N) · Reason: Marketing · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-other.md) [2](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697)
  - In t3code: A prompt asks the person to star the repository.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/GitHubStarPrompt.tsx`
<!-- prettier-ignore-end -->
<!-- decisions:end -->
