// PROTOTYPE — throwaway. The scripted chat of the main thread, "Chat Home Layout", of the chat home
// layout prototype (wayfinder ticket #1535).
// Delete this file with the other layout-prototype files.

import { createChat } from "@shadcn/helpers/tanstack-ai";

import type { ThreadScript } from "./layout-prototype-chat-scripts";
import {
  implementationMarkdown,
  layoutAnswerMarkdown,
  placeholderImage,
  planMarkdown,
  sidebarComparisonMarkdown,
} from "./layout-prototype-chat-scripts-layout-markdown";
import { defaultDetails } from "./layout-prototype-chat-scripts-other-threads";
import { at, tool } from "./layout-prototype-chat-scripts-steps";

// ---------------------------------------------------------------------------------------------
// The main thread: "Chat Home Layout"
// ---------------------------------------------------------------------------------------------

const layoutChat = createChat({
  now: "2026-12-14T17:00:00.000Z",
  messageIdPrefix: "layout",
  toolCallIdPrefix: "layout-call",
})
  .user(
    "Build three layout options for the chat home screen. Use t3code as the reference and stick to @cogwork/ui components.",
    { id: "layout-u1", metadata: at(0) },
  )
  .assistant(
    ({ writer }) => {
      writer.reasoning(
        "I should read the t3code shell first: the sidebar, the chat header, and the right panel tabs. Then compare them with the Cogwork primitives.",
      );
      tool(writer, "read_file", {
        input: { path: ".repos/t3code/apps/web/src/components/Sidebar.tsx", startLine: 1, endLine: 40 },
        output: {
          content:
            'import { SidebarMenuButton } from "~/components/ui/sidebar";\nimport { ThreadStatusDot } from "./ThreadStatusIndicators";\n\nexport function Sidebar() {\n  const threads = useSidebarThreads();\n  return (\n    <SidebarContent>\n      {threads.map((thread) => (\n        <ThreadRow key={thread.id} thread={thread} />\n      ))}\n    </SidebarContent>\n  );\n}',
        },
      });
      tool(writer, "read_file", {
        input: {
          path: ".repos/t3code/apps/web/src/components/chat/ChatHeader.tsx",
          startLine: 260,
          endLine: 300,
        },
        output: {
          content:
            '<header className="drag-region flex h-[var(--workspace-topbar-height)] items-center px-3 sm:px-5">\n  <nav aria-label="Thread breadcrumb">…</nav>\n</header>',
        },
      });
      tool(writer, "search_files", {
        input: { pattern: "isListedThreadLineage", path: ".repos/t3code/apps/web/src" },
        output: {
          files: [
            {
              path: "apps/web/src/sidebarProjectGrouping.ts",
              matches: [
                { line: 41, preview: "export function isListedThreadLineage(thread: Thread) {" },
                { line: 58, preview: "  .filter(isListedThreadLineage)" },
              ],
            },
            {
              path: "apps/web/src/components/Sidebar.logic.ts",
              matches: [{ line: 112, preview: "if (!isListedThreadLineage(thread)) return false;" }],
            },
          ],
        },
      });
      tool(writer, "mcp_sign_in", { input: { server: "Linear" }, output: { signedIn: true } });
      writer.text(layoutAnswerMarkdown);
    },
    { id: "layout-a1", metadata: at(2) },
  )
  .user("Here's the t3code sidebar. Match its row spacing.", {
    id: "layout-u2",
    metadata: at(4),
    files: [
      {
        mediaType: "image/svg+xml",
        url: placeholderImage("t3code sidebar", 30),
        filename: "t3code-sidebar.png",
      },
      {
        mediaType: "text/plain",
        url: "data:text/plain;base64,LnNpZGViYXItcm93IHsgaGVpZ2h0OiAyOHB4OyB9",
        filename: "Pasted text",
      },
    ],
  })
  .assistant(
    ({ writer }) => {
      writer.reasoning(
        "Compare the row height and the title size with the screenshot, then edit the sidebar rows.",
      );
      tool(writer, "view_image", {
        input: { path: "t3code-sidebar.png" },
        output: { url: placeholderImage("t3code sidebar", 30) },
      });
      tool(writer, "edit_file", {
        input: { path: "apps/desktop/src/renderer/src/components/layout-prototype-sidebar.tsx" },
        output: {
          additions: 14,
          deletions: 6,
          diff: '-        className="h-8 gap-2 px-2 text-sm"\n+        className="h-7 gap-2 px-2 text-[13px]"',
        },
      });
      tool(writer, "edit_file", {
        input: { path: "apps/desktop/src/renderer/src/components/layout-prototype.css" },
        output: {
          additions: 3,
          deletions: 1,
          diff: "-  --thread-row-height: 2rem;\n+  --thread-row-height: 1.75rem;",
        },
      });
      tool(writer, "bash", {
        input: { command: "pnpm --filter @cogwork/desktop typecheck:web" },
        output: {
          exitCode: 0,
          output: "$ tsc --noEmit -p tsconfig.web.json --composite false\n",
          durationMs: 8400,
        },
      });
      writer.text(sidebarComparisonMarkdown);
    },
    { id: "layout-a2", metadata: at(7) },
  )
  .user("List the pull requests of this Project that wait for my review.", {
    id: "layout-u3",
    metadata: at(30),
  })
  .assistant(
    ({ writer }) => {
      tool(writer, "bash", {
        input: { command: "gh pr list --search 'review:required' --json number,title" },
        output: {
          exitCode: 0,
          output:
            '[{"number":1722,"title":"engine: converge the control store at boot"},{"number":1723,"title":"docs: ADR 0055 conversation model"}]',
          durationMs: 1300,
        },
      });
      writer.text(
        "Two are waiting:\n\n- [#1722](https://github.com/audio-dog/cogwork/pull/1722) engine: converge the control store at boot\n- [#1723](https://github.com/audio-dog/cogwork/pull/1723) docs: ADR 0055 conversation model",
      );
    },
    { id: "layout-a3", metadata: at(31) },
  )
  .user("Write a plan for the timeline before you build it.", { id: "layout-u4", metadata: at(34) })
  .assistant(
    ({ writer }) => {
      writer.reasoning("The person wants a plan first. Keep it to the timeline.");
      tool(writer, "web_search", {
        input: { query: "content-visibility auto virtualized chat list scroll anchoring" },
        output: {
          results: [
            {
              title: "content-visibility — MDN",
              url: "https://developer.mozilla.org/en-US/docs/Web/CSS/content-visibility",
            },
            { title: "Scroll anchoring explained", url: "https://drafts.csswg.org/css-scroll-anchoring/" },
          ],
        },
      });
      tool(writer, "plan", { input: { markdown: planMarkdown }, output: {} });
      writer.text("Here is the plan. Tell me what to change, or say go.");
    },
    { id: "layout-a4", metadata: at(36) },
  )
  .user("Go. Start with step 1.", { id: "layout-u5", metadata: at(40) })
  .assistant(
    ({ writer }) => {
      tool(writer, "compaction", { input: { beforeTokens: 182_000 }, output: { afterTokens: 24_000 } });
      tool(writer, "todo_write", {
        input: {
          tasks: [
            { title: "Group tool calls", status: "completed" },
            { title: "Fold completed turns", status: "completed" },
            { title: "Follow new output", status: "running" },
            { title: "Approvals and questions", status: "pending" },
            { title: "Minimap", status: "pending" },
          ],
        },
        output: {},
      });
      tool(writer, "subagent", {
        input: {
          agents: [
            { id: "sa-1", title: "Find the timeline fold rules in t3code", agent: "explore" },
            { id: "sa-2", title: "List the scroll behaviours of MessagesTimeline", agent: "explore" },
            { id: "sa-3", title: "Check MessageScroller anchoring", agent: "explore" },
          ],
        },
        output: {
          agents: [
            { id: "sa-1", status: "completed", elapsedMs: 48_000, summary: "Found 6 fold labels." },
            { id: "sa-2", status: "completed", elapsedMs: 71_000, summary: "Listed 14 behaviours." },
            {
              id: "sa-3",
              status: "failed",
              elapsedMs: 12_000,
              summary: "The package docs were not reachable.",
            },
          ],
        },
      });
      tool(writer, "edit_file", {
        input: { path: "apps/desktop/src/renderer/src/components/layout-prototype-timeline.tsx" },
        output: { additions: 212, deletions: 0, diff: "+export function Timeline() {\n+  …\n+}" },
      });
      tool(writer, "bash", {
        input: { command: "pnpm --filter @cogwork/desktop typecheck:web" },
        output: {
          exitCode: 2,
          output:
            "src/renderer/src/components/layout-prototype-timeline.tsx(14,10): error TS2305: Module '\"./layout-prototype-chat-tools\"' has no exported member 'workTools'.\n",
          durationMs: 7900,
        },
      });
      tool(writer, "send_to_user", {
        input: { markdown: "Typecheck failed on one import. Fixing it now; no action needed from you." },
        output: {},
      });
      tool(writer, "edit_file", {
        input: { path: "apps/desktop/src/renderer/src/components/layout-prototype-timeline.tsx" },
        output: {
          additions: 1,
          deletions: 1,
          diff: "-import { workTools } from\n+import { workToolNames } from",
        },
      });
      tool(writer, "bash", {
        input: { command: "pnpm --filter @cogwork/desktop typecheck:web" },
        output: {
          exitCode: 0,
          output: "$ tsc --noEmit -p tsconfig.web.json --composite false\n",
          durationMs: 8100,
        },
      });
      tool(writer, "html_render", {
        input: {
          title: "Fold states",
          html: '<div style="font-family:system-ui;padding:16px;display:grid;gap:8px"><div style="padding:8px 12px;border:1px solid #ddd;border-radius:8px">Worked for 2m 10s ▸</div><div style="padding:8px 12px;border:1px solid #ddd;border-radius:8px">You stopped after 41s ▸</div></div>',
        },
        output: {},
      });
      writer.text(implementationMarkdown);
    },
    { id: "layout-a5", metadata: at(52) },
  )
  .user("Use the wider content width.", { id: "layout-u6", metadata: at(55) })
  .assistant(
    ({ writer }) => {
      writer.reasoning("Change the max width of the chat lane from 46rem to 48rem.");
      tool(writer, "read_file", {
        input: {
          path: "apps/desktop/src/renderer/src/components/layout-prototype-composer.tsx",
          startLine: 30,
          endLine: 36,
        },
        output: { content: 'export const chatLaneContent = "mx-auto w-full max-w-[46rem]";' },
      });
      writer.text("I'll change the lane to 48rem, the width that t3code uses. Then I'll check the composer");
    },
    { id: "layout-a6", metadata: at(56) },
  )
  .user("Show worktree groups in the sidebar too.", { id: "layout-u7", metadata: at(56) })
  .assistant(
    ({ writer }) => {
      tool(writer, "lifecycle", {
        input: { kind: "model-switch", text: "Switched to Opus 5", detail: "From Sonnet 5.5" },
        output: {},
      });
      tool(writer, "edit_file", {
        input: { path: "apps/desktop/src/renderer/src/components/layout-prototype-sidebar-views.ts" },
        output: {
          additions: 38,
          deletions: 4,
          diff: '+  worktree: { label: "Worktree", group: byWorktree },',
        },
      });
      writer.text(
        "The View menu now has a Worktree grouping. Each worktree is a folder, and the current checkout is first.",
      );
    },
    { id: "layout-a7", metadata: at(58) },
  )
  // The turn below plays live with "Play next turn".
  .user("Now add the minimap on the left edge.", { id: "layout-u8", metadata: at(60) })
  .assistant(
    ({ writer }) => {
      writer.reasoning(
        "The minimap of t3code shows one mark for each user turn. It shows at two turns or more, and it opens a preview on hover. I should read TimelineMinimap.tsx first.",
      );
      writer.sleep(400);
      tool(writer, "read_file", {
        input: {
          path: ".repos/t3code/apps/web/src/components/chat/TimelineMinimap.tsx",
          startLine: 120,
          endLine: 180,
        },
        output: {
          content: "const TIMELINE_MINIMAP_MIN_ITEMS = 2;\nconst TIMELINE_MINIMAP_TARGET_OFFSET = 24;",
        },
        runMs: 900,
      });
      tool(writer, "search_files", {
        input: { pattern: "fisheye", path: ".repos/t3code/apps/web/src/components/chat" },
        output: {
          files: [
            {
              path: "MessagesTimeline.tsx",
              matches: [{ line: 974, preview: "const scale = fisheyeScale(distance, hoverIndex);" }],
            },
          ],
        },
        runMs: 700,
      });
      tool(writer, "bash", {
        input: { command: "pnpm --filter @cogwork/desktop test -- minimap", background: true },
        runMs: 0,
      });
      tool(writer, "edit_file", {
        input: { path: "apps/desktop/src/renderer/src/components/layout-prototype-minimap.tsx" },
        output: { additions: 96, deletions: 0, diff: "+export function TimelineMinimap() {\n+  …\n+}" },
        runMs: 2200,
      });
      writer.text(
        "The minimap is in. It has one mark for each turn, a preview on hover, and Previous turn and Next turn buttons. The test run continues in the background; I'll report when it ends.",
      );
    },
    { id: "layout-a8", metadata: at(62) },
  );

export const layoutScript: ThreadScript = {
  chat: layoutChat,
  openWith: 14,
  // The fifth turn from the end is the message that the Trigger of Morning summary sent (WM-60).
  shownTurns: 5,
  annotations: {
    "layout-u2": {
      contextChips: [
        {
          kind: "file",
          label: "layout-prototype-sidebar.tsx",
          detail: "apps/desktop/src/renderer/src/components",
        },
        { kind: "skill", label: "impeccable" },
      ],
    },
    "layout-a2": { workedMs: 182_000 },
    "layout-u3": { automation: { trigger: "Each weekday at 09:00", workflow: "Morning summary" } },
    "layout-a3": { workedMs: 41_000 },
    "layout-a1": { workedMs: 130_000 },
    "layout-a4": { workedMs: 96_000 },
    "layout-u5": {
      contextChips: [
        { kind: "thread", label: "Minimap Left Side" },
        { kind: "pull-request", label: "#1724", detail: "prototype(desktop): the chat home layout" },
      ],
    },
    "layout-a5": { workedMs: 714_000 },
    "layout-a6": { interrupted: "steered", workedMs: 38_000 },
    "layout-u7": { steer: true },
    "layout-a7": { workedMs: 95_000 },
  },
  notices: [],
  details: {
    changes: { files: 7, additions: 412, deletions: 38 },
    pullRequest: { number: 1724, title: "prototype(desktop): the chat home layout", state: "draft" },
    contextWindow: { usedTokens: 62_000, maxTokens: 200_000 },
    usageLimits: defaultDetails.usageLimits,
  },
};
