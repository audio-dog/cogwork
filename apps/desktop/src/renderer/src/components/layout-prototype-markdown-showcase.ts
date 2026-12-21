// PROTOTYPE — throwaway. One agent reply of the chat home layout prototype (wayfinder ticket #1535)
// that uses every reply format that `ChatMarkdown.tsx` of t3code renders and the
// `layout-prototype-markdown*` files support: headings, emphasis, lists, task lists, quotes, GitHub
// alerts, the `★ Insight` block, rules, code fences, a markdown fence, Mermaid, math, a table,
// `<details>`, an image, links, chips, and footnotes.
// Delete this file with the other layout-prototype files.

const timelineImage = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360"><rect width="640" height="360" fill="hsl(250 30% 94%)"/><rect x="24" y="24" width="592" height="56" rx="10" fill="hsl(250 25% 86%)"/><rect x="24" y="100" width="420" height="40" rx="10" fill="hsl(250 25% 89%)"/><rect x="24" y="156" width="592" height="40" rx="10" fill="hsl(250 25% 89%)"/><rect x="24" y="212" width="300" height="40" rx="10" fill="hsl(250 25% 89%)"/><text x="320" y="320" font-family="sans-serif" font-size="20" text-anchor="middle" fill="hsl(250 20% 40%)">Folded turn, expanded</text></svg>`,
)}`;

export const markdownShowcase = `# Timeline polish: what changed

I finished the second pass on the chat column. The work log now **folds by default**, replies stream *block by block*, and the old ~~blinking cursor~~ is gone. The main edits are in \`apps/desktop/src/renderer/src/components/layout-prototype-timeline.tsx\`, \`layout-prototype-work-log.tsx\`, and \`layout-prototype-markdown.tsx\`. I ran $review-pr on the branch before I wrote this, and it found nothing to block.

## Summary

- **Folding**
  - A completed turn folds into one line, such as "Worked for 2m 10s".
  - The fold keeps the choice of the reader for each turn.
    - That state lives in \`store/layout-prototype-chat.ts\`.
- **Streaming**
  - Only the last block of a reply renders again while it streams.
  - New paragraphs and code blocks fade in over \`600ms\`; *reduced motion* turns the fade off.
- **Chips**: file paths, threads, and skills now sit on the text baseline.

### Remaining steps

9. Add the minimap marks on the left edge.
10. Connect **Scroll to end** to the follow state.
11. Write the Scenario for the timeline.
    1. Start the built app on a new Data folder.
    2. Open a thread with a long turn.
       1. Fold it.
       2. Expand it again.
12. Ask for review.

#### Checklist

- [x] Group the tool calls of a turn
- [x] Fold completed turns
- [ ] Minimap
- [ ] Scenario coverage

---

## Before you merge

> A turn is the unit the reader scans. If a fold hides the reply, the fold is wrong.
>
> — from the review notes on the timeline

> [!NOTE]
> The chat column caps its width at \`--chat-content-max-width\` (48rem), and the composer shares that lane.

> [!TIP]
> Hold Shift and click a turn header to fold every turn above it.

> [!IMPORTANT]
> The fold state is per thread. A new thread starts with every turn expanded.

> [!WARNING]
> \`pnpm typecheck\` failed once on a missing import in \`layout-prototype-work-log.tsx\`. I fixed it and ran it again.

> [!CAUTION]
> Do not run \`pnpm dev\` to check this. Attach to the app that is already open.

\`★ Insight ─────────────────────────────────────\`
- t3code folds a turn only after it ends, so a running turn never jumps.
- The fold label reads the elapsed time once, when the turn ends, not on every tick.
\`─────────────────────────────────────────────────\`

## Code

The fold label comes from the elapsed time of the turn:

\`\`\`ts
export function foldLabel(turn: Turn): string {
  if (turn.interrupted) return \`You stopped after \${formatDuration(turn.workedMs)}\`;
  return \`Worked for \${formatDuration(turn.workedMs)}\`;
}
\`\`\`

The row that holds it:

\`\`\`tsx title="TurnFoldRow.tsx"
export function TurnFoldRow({ turn }: { turn: Turn }) {
  return (
    <button type="button" className="flex h-7 items-center gap-2 text-muted-foreground">
      <RiArrowRightSLine aria-hidden className="size-4" />
      <span>{foldLabel(turn)}</span>
    </button>
  );
}
\`\`\`

The settings that the prototype reads:

\`\`\`json
{
  "timeline": { "foldCompletedTurns": true, "followOutput": "at-end" },
  "chat": { "contentMaxWidth": "48rem", "streamFadeMs": 600 }
}
\`\`\`

The change to the work log:

\`\`\`diff
-  const expanded = useState(true);
+  const expanded = turn.status === "running" || foldsToggled.has(turn.id);
   return <WorkLogGroup expanded={expanded} rows={rows} />;
\`\`\`

A quick script to check the fold heights in the fixture:

\`\`\`python
import json

with open("fixtures/turns.json") as source:
    turns = json.load(source)

folded = [turn for turn in turns if turn["status"] == "completed"]
print(f"{len(folded)} of {len(turns)} turns fold")
\`\`\`

One log line is wide; use **Wrap lines** to read it:

\`\`\`text
2026-12-14T17:04:11.512Z timeline render turn=layout-t3 rows=42 folded=true height=28px anchor=end follow=true reason="turn completed" source=layout-prototype-timeline.tsx
\`\`\`

To run the timeline tests yourself:

\`\`\`bash
pnpm --filter @cogwork/desktop exec vitest run src/renderer/src/components/layout-prototype-timeline.test.ts
\`\`\`

The release note, as Markdown (toggle the preview):

\`\`\`md
## Timeline

- Completed turns fold into one line.
- Replies stream block by block, with a short fade.
- **Scroll to end** shows when you leave the end of the thread.
\`\`\`

The flow of a fold:

\`\`\`mermaid
flowchart LR
  Running[Turn running] -->|ends| Done[Turn completed]
  Done --> Fold[Fold into one line]
  Fold -->|click| Expand[Expand the work log]
  Expand -->|click| Fold
\`\`\`

## Measurements

| Part | Before | After | Change |
| :--- | :---: | ---: | ---: |
| Turn header | \`32px\` | \`28px\` | -12.5% |
| Folded turn | n/a | \`28px\` | new |
| Work log row | \`24px\` | \`22px\` | -8.3% |
| Reply gap | \`16px\` | \`12px\` | -25% |

The time to scan a turn grows with its rows: $t = n \\cdot \\bar{h} / v$, where $n$ is the row count and $v$ is the reading speed. A fold caps the height:

$$
h_{\\text{fold}} = \\min\\left(18\\,\\text{rem},\\ \\tfrac{1}{2}\\,\\text{dvh}\\right)
$$

<details>
<summary>Files that changed</summary>

- \`apps/desktop/src/renderer/src/components/layout-prototype-timeline.tsx\`
- \`apps/desktop/src/renderer/src/components/layout-prototype-work-log.tsx\`
- \`apps/desktop/src/renderer/src/store/layout-prototype-chat.ts\`

</details>

![The timeline with a folded turn](${timelineImage})

## Links

- The reference layout is [t3code on GitHub](https://github.com/pingdotgg/t3code); the change is in PR [#1722](https://github.com/audio-dog/cogwork/pull/1722), commit [\`9f3c2ab\`](https://github.com/audio-dog/cogwork/commit/9f3c2ab).
- The fade uses [@starting-style](https://developer.mozilla.org/en-US/docs/Web/CSS/@starting-style), and the follow state reads <https://drafts.csswg.org/css-scroll-anchoring/>. The spec draft is also at https://www.w3.org/TR/css-transitions-2/.
- The minimap continues in [the minimap thread](thread:t-fork). The old spike in [the archived spike](thread:t-gone) is gone.
- Read \`layout-prototype-timeline.tsx\`, then \`layout-prototype-work-log.tsx\`. The rest (\`README.md\`) did not change.

The fold height matches the turn header[^header], so a folded turn reads as one row.

[^header]: Both use \`h-7\` (28px), the row height of the sidebar.
`;
