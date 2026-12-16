# Desktop app — agent guide

Applies to everything under `apps/desktop/`. Read the root `AGENTS.md` first; this only adds the
UI rules for this app.

## UI: always build on the `@cogwork/ui` design system

The desktop UI is React + Tailwind v4 + shadcn (style `base-nova`, icons `remixicon`). Shared
primitives and design tokens live in `packages/ui`; app-specific feature components live here in the
renderer (e.g. `src/renderer/src/components`). This split is set by product ADR 0009 — keep it.

When you create or change any UI element:

- **Invoke the `/shadcn` skill first.** It carries the non-obvious rules (Field/FieldGroup forms,
  `data-icon` on button icons, `gap-*` over `space-*`, semantic tokens, no manual `dark:` overrides)
  and the `docs` → `add` workflow. Follow it rather than guessing the shadcn API.
- **Reuse before you build.** Import existing primitives from `@cogwork/ui/components/*` and
  compose them. Never hand-roll a styled `div` when a primitive exists, and never redefine a
  primitive the UI package already ships.
- **Need a primitive the UI package doesn't have? Add it with the shadcn CLI — don't write it by
  hand.** Run the CLI from `packages/ui` so the primitive lands there:

  ```bash
  pnpm dlx shadcn@latest add <component>
  ```

  Then consume it from the desktop via `@cogwork/ui/components/<component>`. New primitives
  belong in `packages/ui`; only app-specific composites belong in `apps/desktop`. Confirm the
  registry before adding (never guess it), then read the generated file and fix any imports or icon
  usage to match this repo (`@remixicon/react`, alias `@cogwork/ui`).

- **Use semantic tokens** (`bg-background`, `text-muted-foreground`, `bg-primary`) — never raw
  colors. `className` is for layout, not for restyling primitives.
- **Compose variant styles with `cn()`, not lookup maps.** When an element's classes change by
  state (tone, outcome, active tab), put the shared base classes on the element and add each
  variant's classes as explicit `cn()` branches — duplicate the class strings per branch so you
  can see what applies where. Do not hoist variant class strings into `Record<Variant, string>`
  maps; Tailwind's own guidance treats that as the readable pattern for conditional styling.
  See [Reusing Styles](https://v3.tailwindcss.com/docs/reusing-styles).

Both `components.json` files are already wired for this: `apps/desktop` points its `ui` alias at
`@cogwork/ui`, and `packages/ui` keeps primitives local.

## React Compiler

The renderer runs with the React Compiler. Do not add manual memoization the compiler already handles
for you — no `useMemo`, `useCallback`, or `React.memo` unless you have a concrete reason the
compiler cannot (document that reason in the PR). Derive values inline during render; write event
handlers as plain functions inside the component.

## Looking at the running app

**Never load the renderer in a browser.** `electron-vite dev` serves it at `http://localhost:5173`,
so a browser tool can reach it — but that page has no preload script. `window.cogwork` is
`undefined` there, so the app shows no engine status and has no RPC to the daemon socket. What you
see is a dead shell, not the app.

Attach to the real Electron window over the Chrome DevTools Protocol instead.

1. **A human starts the app, never you** — the root `AGENTS.md` rule applies here in full. The
   command they run is:

   ```bash
   REMOTE_DEBUGGING_PORT=9333 pnpm --filter @cogwork/desktop dev
   ```

   `electron-vite` reads `REMOTE_DEBUGGING_PORT` and appends the switch to the Electron process, so
   nothing in `src/main` needs to change, and the port stays closed whenever the variable is unset.
   It is 9333 rather than the Chrome default 9222 because a developer's own Chrome debugging profile
   usually holds 9222; the app would then fail to bind, and the attach would land on Chrome without
   saying so.

   Check before you attach: `curl -s http://127.0.0.1:9333/json/version` names the Electron build
   when the app is up with the port open. If it does not answer, start an instance with
   `pnpm scenarios:open`, or ask for the app and wait. Starting the dev server yourself refocuses
   someone's window and attaches you to nothing.

   An instance is the built app on a new Data folder with the fake Harness CLIs, and its debug port
   is 9334. See "Look at an instance" in `packages/scenarios/AGENTS.md`.

2. Use the `cogwork-app` MCP server for the app of the person, and the `cogwork-instance` MCP server
   for an instance. Each runs `chrome-devtools-mcp`, against `http://127.0.0.1:9333` and
   `http://127.0.0.1:9334`, and gives you `take_snapshot`, `take_screenshot`, `click`, `wait_for`,
   `evaluate_script`, and the console and network readers — all against the live window, with the
   preload bridge intact.
   - **Act on a `uid` of the latest snapshot.** `take_snapshot` gives each control a `uid`. Set
     `includeSnapshot: true` on `click`, `fill`, and `hover`: the answer holds the next snapshot,
     so one call does the action and shows its result.
   - **Check in the snapshot, or with `wait_for`.** `wait_for` passes when its text is an
     accessible name or is in the DOM text, and it fails at its timeout.
   - **When `take_screenshot` refuses a `filePath`, use the OS temp folder** (`$TMPDIR`; on macOS,
     `/tmp` is a different folder). The server permits only the roots that the harness gives it.
   - **Read the main process and the engine daemon in `<Data folder>/desktop/logs/main.log`.** The
     MCP server reaches only the window.

   `.mcp.json` pins the version and sets `--no-page-id-routing` for the two servers: the app has
   one window, so a call needs no page id. Keep the two lines the same, except the port. With `@latest`, version 1.8.0 made the page id necessary on each call, and
   nothing in this repository changed. Read the release notes before you change the version.

   The server is declared once per harness, in each harness's own project scope. Only
   `<repo>/.mcp.json` exists, for Claude Code. `<repo>/.codex/config.toml` is the place for Codex,
   and that file does not exist yet. When a second harness gets the server, keep the files in
   step — there is no shared location, and `.agents/` is not one: nothing scans that tree for an
   MCP server yet.

   `.mcp.json` cannot move into `.claude/`. Project scope is that one path, no setting relocates it,
   and the `.claude` directory reference states the constraint outright: "Lives at the project root,
   not inside `.claude/`".

`chrome-devtools-mcp` supports Chrome officially, not Electron. It works here because Electron 43
ships Chromium 150, well clear of the Chromium 144 floor that its `Target.getDevToolsTarget` call
needs ([issue #1197](https://github.com/ChromeDevTools/chrome-devtools-mcp/issues/1197)). If an
Electron downgrade ever breaks the attach, that is the cause — fix the floor, and do not swap in one
of the single-author Electron MCP forks.

`electron-debug-mcp` (the repository `amafjarkasi/electron-mcp-server`) ran the same Scenario on the
same instance, and `chrome-devtools-mcp` stays
([the comparison](https://github.com/audio-dog/cogwork/issues/1534)). `chrome-devtools-mcp` needs 5
calls for it, and `electron-debug-mcp` needs 6. The tool list of `electron-debug-mcp` is 2.3 times
larger, and its snapshot of one view is 15 times larger. Its `start_app` tool gives the app the
environment of the MCP server: without `COGWORK_HOME` there, the app starts on the Data folder of
the person. Its main-process and IPC tools show the relay in the main process, and the desktop log
shows that relay and the engine daemon.

For a check that must run with no human-started app (CI, a `tester` agent), write a Scenario. It
drives the built app on a new Data folder with Playwright's
[`_electron`](https://playwright.dev/docs/api/class-electron) API. To find the controls for it, look
at an instance first. See `packages/scenarios/AGENTS.md`.
