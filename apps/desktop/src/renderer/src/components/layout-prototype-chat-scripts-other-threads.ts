// PROTOTYPE — throwaway. The scripted chats of the other threads of the chat home layout prototype
// (wayfinder ticket #1535), each in one state, and the details that a thread shows by default.
// Delete this file with the other layout-prototype files.

import { createChat, type TanStackChat } from "@shadcn/helpers/tanstack-ai";

import type { ThreadDetails, ThreadNotice, ThreadScript } from "./layout-prototype-chat-scripts";
import { at, tool } from "./layout-prototype-chat-scripts-steps";
import type { Thread } from "./layout-prototype-data";
import { markdownShowcase } from "./layout-prototype-markdown-showcase";

export const defaultDetails: ThreadDetails = {
  changes: { files: 3, additions: 58, deletions: 12 },
  contextWindow: { usedTokens: 41_000, maxTokens: 200_000 },
  usageLimits: [
    { label: "5-hour limit", usedPercent: 34, resets: "4:10 PM" },
    { label: "Weekly limit", usedPercent: 61, resets: "Mon 9:00 AM" },
  ],
};

// ---------------------------------------------------------------------------------------------
// The other threads, each in one state
// ---------------------------------------------------------------------------------------------

/** A thread that opens with all of its messages. */
const settledScript = (chat: TanStackChat, extra: Partial<ThreadScript> = {}): ThreadScript => ({
  chat,
  openWith: chat.get().length,
  shownTurns: 10,
  annotations: {},
  notices: [],
  details: defaultDetails,
  ...extra,
});

const openingTurn = (thread: Thread, chat: TanStackChat) =>
  chat.user(thread.title, { id: `${thread.id}-u1`, metadata: at(0) }).assistant(
    ({ writer }) => {
      tool(writer, "read_file", {
        input: { path: "packages/engine/src/control-store-schema.ts", startLine: 1, endLine: 30 },
        output: {
          content: 'export const threads = sqliteTable("threads", {\n  id: text("id").primaryKey(),\n});',
        },
      });
      tool(writer, "bash", {
        input: { command: "pnpm --filter @cogwork/engine test" },
        output: { exitCode: 0, output: " ✓ 214 tests passed\n", durationMs: 21_000 },
      });
      writer.text("Found the cause. Here's the change I'm going to make.");
    },
    { id: `${thread.id}-a1`, metadata: at(3) },
  );

export const approvalScript = (thread: Thread) => {
  const chat = openingTurn(
    thread,
    createChat({ messageIdPrefix: thread.id, toolCallIdPrefix: `${thread.id}-call` }),
  )
    .user("Push it.", { id: `${thread.id}-u2`, metadata: at(5) })
    .assistant(
      ({ writer }) => {
        tool(writer, "request_approval", {
          input: {
            kind: "command",
            detail: "git push --force-with-lease origin HEAD",
            reason: "Rewrites a remote branch.",
            why: "Your permission mode is Supervised, so a command that writes outside the worktree asks first. The agent's own safety check also flagged a force push.",
            supportsFeedback: true,
          },
        });
      },
      { id: `${thread.id}-a2`, metadata: at(6) },
    )
    .user("", { id: `${thread.id}-continue`, metadata: at(7) })
    .assistant(
      ({ writer }) => {
        tool(writer, "request_approval", {
          input: {
            kind: "push-hooks",
            detail: "Run this repository's push hooks?",
            pushHooks: {
              branch: "paused-banner-fix",
              hookFiles: [".husky/pre-push"],
              hooks: ["pnpm format-and-lint", "pnpm typecheck"],
            },
          },
          output: { decision: "approved" },
        });
        tool(writer, "bash", {
          input: { command: "git push --force-with-lease origin HEAD" },
          output: {
            exitCode: 0,
            output:
              "To github.com:audio-dog/cogwork.git\n + 3f1c2a9...8be04d1 HEAD -> paused-banner-fix (forced update)\n",
            durationMs: 4200,
          },
          runMs: 1400,
        });
        writer.text("Pushed. The branch is up to date with the remote.");
      },
      { id: `${thread.id}-a3`, metadata: at(8) },
    );
  return settledScript(chat, {
    openWith: 4,
    annotations: { [`${thread.id}-continue`]: { hidden: true }, [`${thread.id}-a1`]: { workedMs: 160_000 } },
  });
};

export const questionScript = (thread: Thread) => {
  const chat = openingTurn(
    thread,
    createChat({ messageIdPrefix: thread.id, toolCallIdPrefix: `${thread.id}-call` }),
  )
    .user("Rename Workspace to Project everywhere.", { id: `${thread.id}-u2`, metadata: at(9) })
    .assistant(
      ({ writer }) => {
        tool(writer, "search_files", {
          input: { pattern: "Workspace" },
          output: {
            files: [
              {
                path: "packages/engine/src/workspace.ts",
                matches: [{ line: 1, preview: "export interface Workspace {" }],
              },
              {
                path: "apps/desktop/src/renderer/src/components/workspace-settings.tsx",
                matches: [{ line: 22, preview: "<h2>Workspace</h2>" }],
              },
            ],
          },
        });
        tool(writer, "ask_user", {
          input: {
            dismissible: true,
            questions: [
              {
                id: "alias",
                header: "Old name",
                question: "Keep the old name as an alias for one release?",
                options: [
                  { label: "No alias", description: "Rename it everywhere now." },
                  {
                    label: "Keep an alias",
                    description: "Export `Workspace` as a deprecated alias of `Project`.",
                  },
                ],
                allowCustom: true,
              },
              {
                id: "scope",
                header: "Scope",
                question: "Which parts should I rename?",
                multiple: true,
                options: [
                  { label: "Engine types" },
                  { label: "Control store columns" },
                  { label: "Desktop UI copy" },
                  { label: "Docs and ADRs" },
                ],
              },
              {
                id: "when",
                header: "Migration",
                question: "When should the column rename run?",
                options: [
                  {
                    label: "At the next boot",
                    preview: "Boot converges the store to `control-store-schema.ts`.",
                  },
                  { label: "In a separate PR" },
                ],
              },
            ],
          },
        });
      },
      { id: `${thread.id}-a2`, metadata: at(10) },
    );
  return settledScript(chat, { annotations: { [`${thread.id}-a1`]: { workedMs: 160_000 } } });
};

export const forkScript = (thread: Thread) =>
  settledScript(
    openingTurn(thread, createChat({ messageIdPrefix: thread.id, toolCallIdPrefix: `${thread.id}-call` }))
      .user("Keep the minimap on the left.", {
        id: `${thread.id}-u2`,
        metadata: at(5),
      })
      .assistant(
        ({ writer }) => {
          tool(writer, "lifecycle", {
            input: {
              kind: "harness-switch",
              text: "Continued on Claude",
              detail: "Portable handoff from Codex",
            },
            output: {},
          });
          writer.text("The minimap stays on the left edge, as in t3code.");
        },
        { id: `${thread.id}-a2`, metadata: at(6) },
      ),
    {
      annotations: { [`${thread.id}-a1`]: { workedMs: 160_000 } },
      details: {
        ...defaultDetails,
        contextWindow: { usedTokens: 214_000, maxTokens: 1_000_000 },
        promptCacheExpired: true,
      },
    },
  );

export const backgroundScript = (thread: Thread) =>
  settledScript(
    createChat({ messageIdPrefix: thread.id, toolCallIdPrefix: `${thread.id}-call` })
      .user("Bisect the Electron cache regression.", { id: `${thread.id}-u1`, metadata: at(0) })
      .assistant(
        ({ writer }) => {
          tool(writer, "bash", { input: { command: "git bisect run ./measure-cache.sh", background: true } });
          tool(writer, "subagent", {
            input: {
              agents: [{ id: "sa-b1", title: "Read the Electron 43 release notes", agent: "explore" }],
            },
          });
          writer.text("The bisect is running in the background. I'll report back when it's done.");
        },
        { id: `${thread.id}-a1`, metadata: at(1) },
      ),
    {
      annotations: { [`${thread.id}-a1`]: { workedMs: 64_000 } },
      notices: [
        {
          kind: "child-waiting",
          childTitle: "Read the Electron 43 release notes",
          childId: "sa-b1",
          relation: "Subagent",
          request: "question",
        },
        {
          kind: "child-approval",
          childTitle: "Measure the cache size",
          childId: "sa-b2",
          approval: {
            kind: "command",
            detail: "rm -rf ~/Library/Caches/cogwork-dev",
            reason: "Deletes files outside the worktree.",
          },
        },
      ],
    },
  );

export const failedScript = (thread: Thread) =>
  settledScript(
    openingTurn(thread, createChat({ messageIdPrefix: thread.id, toolCallIdPrefix: `${thread.id}-call` }))
      .user("Publish it with the Cursor tool.", { id: `${thread.id}-u2`, metadata: at(5) })
      .assistant(
        ({ writer }) => {
          tool(writer, "request_approval", {
            input: {
              kind: "file-change",
              detail: "packages/harness-cursor/src/publish.ts",
              providerGone: true,
            },
          });
          tool(writer, "lifecycle", {
            input: {
              kind: "interrupted",
              text: "Run interrupted",
              detail: "Agent process exited (code 1)",
              retry: true,
            },
            output: {},
          });
        },
        { id: `${thread.id}-a2`, metadata: at(6) },
      ),
    {
      annotations: {
        [`${thread.id}-a2`]: { interrupted: "failed" },
        [`${thread.id}-a1`]: { workedMs: 160_000 },
      },
      notices: [
        {
          kind: "error",
          title: "The Cursor agent stopped unexpectedly",
          detail: "cursor-agent exited with code 1: ECONNRESET while it read the response stream.",
        },
      ],
    },
  );

export const steerScenarioScript = (thread: Thread) => {
  const chat = createChat({ messageIdPrefix: thread.id, toolCallIdPrefix: `${thread.id}-call` })
    .user("Write a Scenario that proves a steer arrives during a turn.", {
      id: `${thread.id}-u1`,
      metadata: at(0),
    })
    .assistant(
      ({ writer }) => {
        tool(writer, "worktree_setup", {
          input: {
            branch: "steer-scenario",
            stages: [
              { label: "Create worktree", status: "done" },
              { label: "Copy .env files", status: "done" },
              { label: "Run setup script", status: "done" },
            ],
            script: "pnpm install --frozen-lockfile",
            outputTail: ["Packages: +0", "Done in 3.1s"],
          },
          output: { outcome: "ready" },
        });
        tool(writer, "read_file", {
          input: { path: "packages/scenarios/AGENTS.md", startLine: 1, endLine: 20 },
          output: { content: "# Scenarios\n\nA Scenario starts the built desktop app on a new Data folder." },
        });
        writer.text("The worktree is ready. I'll write the Scenario next.");
      },
      { id: `${thread.id}-a1`, metadata: at(2) },
    )
    .user("Go ahead.", { id: `${thread.id}-u2`, metadata: at(3) })
    .assistant(
      ({ writer }) => {
        writer.reasoning("A steer must arrive while a tool runs. Start a long command, then send the steer.");
        tool(writer, "edit_file", {
          input: { path: "packages/scenarios/src/steer.scenario.ts" },
          output: {
            additions: 64,
            deletions: 0,
            diff: '+scenario("a steer arrives during a turn", async ({ app }) => {',
          },
          runMs: 1600,
        });
        tool(writer, "bash", {
          input: { command: "pnpm scenarios steer" },
          output: { exitCode: 0, output: "✓ a steer arrives during a turn (14.2s)\n", durationMs: 14_200 },
          runMs: 3200,
        });
        writer.text(
          "The Scenario passes. It sends the steer while `pnpm scenarios` runs, and checks the reply.",
        );
      },
      { id: `${thread.id}-a2`, metadata: at(5) },
    );
  return settledScript(chat, {
    openWith: 2,
    annotations: { [`${thread.id}-a1`]: { workedMs: 120_000 } },
    notices: [{ kind: "goal", objective: "Every steer Scenario passes on Claude, Codex and Cursor." }],
  });
};

export const secretScript = (thread: Thread) =>
  settledScript(
    openingTurn(thread, createChat({ messageIdPrefix: thread.id, toolCallIdPrefix: `${thread.id}-call` }))
      .user("Add the Linear lint rule; it needs the API key.", { id: `${thread.id}-u2`, metadata: at(5) })
      .assistant(
        ({ writer }) => {
          tool(writer, "request_secret", {
            input: {
              name: "LINEAR_API_KEY",
              label: "Linear API key",
              host: "linear.app",
              url: "https://linear.app/settings/account/security",
            },
          });
        },
        { id: `${thread.id}-a2`, metadata: at(6) },
      ),
    {
      annotations: { [`${thread.id}-a1`]: { workedMs: 160_000 } },
      notices: [{ kind: "usage-limit", resetsAt: "3:00 PM", fallbackModel: "Sonnet 5.5" }],
    },
  );

export const worktreeSetupScript = (thread: Thread) =>
  settledScript(
    createChat({ messageIdPrefix: thread.id, toolCallIdPrefix: `${thread.id}-call` })
      .user("Address the review comments on #3361.", { id: `${thread.id}-u1`, metadata: at(0) })
      .assistant(
        ({ writer }) => {
          tool(writer, "worktree_setup", {
            input: {
              branch: "rec-4506",
              stages: [
                { label: "Create worktree", status: "done" },
                { label: "Copy .env files", status: "done" },
                { label: "Run setup script", status: "running" },
              ],
              script: "pnpm install --frozen-lockfile",
              outputTail: [
                "Lockfile is up to date, resolution step is skipped",
                "Progress: resolved 1284, reused 1280, downloaded 4, added 0",
                "Packages: +4",
                "++++",
              ],
            },
          });
        },
        { id: `${thread.id}-a1`, metadata: at(1) },
      ),
  );

/** Every format that a reply can use, as t3code renders them. */
export const formattingScript = (thread: Thread) =>
  settledScript(
    createChat({ messageIdPrefix: thread.id, toolCallIdPrefix: `${thread.id}-call` })
      .user("Where is the timeline prototype? Give me the full status.", {
        id: `${thread.id}-u1`,
        metadata: at(0),
      })
      .assistant(({ writer }) => writer.text(markdownShowcase), { id: `${thread.id}-a1`, metadata: at(1) }),
    { annotations: { [`${thread.id}-a1`]: { workedMs: 48_000 } } },
  );

export const idleScript = (thread: Thread, notices: ReadonlyArray<ThreadNotice> = []) =>
  settledScript(
    openingTurn(thread, createChat({ messageIdPrefix: thread.id, toolCallIdPrefix: `${thread.id}-call` })),
    {
      annotations: { [`${thread.id}-a1`]: { workedMs: 160_000 } },
      notices,
    },
  );
