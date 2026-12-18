// PROTOTYPE — throwaway. The Markdown replies and the placeholder image of the main thread, "Chat
// Home Layout", of the chat home layout prototype (wayfinder ticket #1535).
// Delete this file with the other layout-prototype files.

export const placeholderImage = (label: string, hue: number) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400"><rect width="640" height="400" fill="hsl(${hue} 30% 92%)"/><rect x="24" y="24" width="180" height="352" rx="12" fill="hsl(${hue} 25% 84%)"/><rect x="228" y="24" width="388" height="64" rx="12" fill="hsl(${hue} 25% 86%)"/><text x="422" y="240" font-family="sans-serif" font-size="22" text-anchor="middle" fill="hsl(${hue} 20% 40%)">${label}</text></svg>`,
  )}`;

export const layoutAnswerMarkdown = `t3code's shell has three regions: the thread sidebar, the chat column, and a tabbed right panel. I'll start with the sidebar, then the chat column.

> [!NOTE]
> The chat column caps its width at \`--chat-content-max-width\` (48rem), and the composer shares that lane.

The row spacing comes from \`apps/web/src/components/Sidebar.tsx\`:

\`\`\`tsx title="Sidebar.tsx"
<SidebarMenuButton
  size="sm"
  className="h-7 gap-2 px-2 text-[13px] data-[active=true]:bg-accent"
>
  <ThreadStatusDot status={thread.status} />
  <span className="truncate">{thread.title}</span>
</SidebarMenuButton>
\`\`\`

See [the t3code repository](https://github.com/pingdotgg/t3code) for the source, and [the minimap thread](thread:t-fork) for the follow-up.`;

export const sidebarComparisonMarkdown = `The rows now match. Here is what changed:

| Part | Before | After |
| --- | --- | --- |
| Row height | 32px | 28px |
| Title size | 14px | 13px |
| Status dot | 8px | 6px |
| Hover surface | \`bg-muted\` | \`bg-accent\` |

The flow of a thread row click:

\`\`\`mermaid
flowchart LR
  Row[Thread row] -->|click| Route[/thread route/]
  Route --> Chat[Chat column]
  Route --> Details[Details card]
\`\`\`

> [!TIP]
> Hold Shift and click a row to open it in the right panel.`;

export const planMarkdown = `# Timeline plan

1. Render each turn as a person message, a work group, and the reply.
2. Fold the work of a completed turn into one line: "Worked for 2m 10s".
3. Follow new output while the reader is at the end; show "Scroll to end" when not.
4. Put approvals in the work log, and questions in a panel above the composer.
5. Add the minimap on the left edge, one mark for each turn.

## Rules for each row

- A row of the person is a bubble at the right, at most 80% of the lane.
- A reply is Markdown at the left, with no bubble.
- A work group is one line while it is closed. It shows the count of each kind of call.
- A live tool call shimmers until its output arrives.
- An approval shows in the work log; a question shows above the composer.
- A steer cuts off the attempt before it. The attempt shows in a box with "Cut off by a steer".

## Scroll

- The view follows new output only while the reader is at the end.
- A new turn starts 24px below the top of the view, so the reader sees the question and the answer.
- "Scroll to end" shows when the reader scrolls up, with the count of queued messages.
- When the person comes back to a thread, it opens where they left it.

## Out of scope

- The right panel tabs (their own prototype).
- Settings for tool call visibility.`;

export const implementationMarkdown = `Step 1 is in. The timeline groups the tool calls of a turn and folds them when the turn ends.

The fold label comes from the elapsed time of the turn:

\`\`\`ts
export function foldLabel(turn: Turn) {
  if (turn.interrupted) return \`You stopped after \${formatDuration(turn.workedMs)}\`;
  return \`Worked for \${formatDuration(turn.workedMs)}\`;
}
\`\`\`

The time to scan a turn grows with its rows: $t = n \\cdot \\bar{h} / v$, where $n$ is the row count.

$$
\\text{fold height} = \\min\\left(18\\text{rem},\\ 50\\text{dvh}\\right)
$$

> [!WARNING]
> \`pnpm typecheck\` failed once on a missing import in \`layout-prototype-timeline.tsx\`. I fixed it and ran it again.

<details>
<summary>Files that changed</summary>

- \`apps/desktop/src/renderer/src/components/layout-prototype-timeline.tsx\`
- \`apps/desktop/src/renderer/src/components/layout-prototype-chat-tools.ts\`

</details>

- [x] Group tool calls
- [x] Fold completed turns
- [ ] Minimap

![The timeline with a folded turn](${placeholderImage("Folded turn", 220)})`;
