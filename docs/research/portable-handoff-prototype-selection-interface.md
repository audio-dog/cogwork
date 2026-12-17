# Prototype: the portable handoff on each Harness. The interface of the selection function

A part of [the result note of the prototype](portable-handoff-prototype.md). Labels: **[R]** ran,
**[S]** read in source, **[D]** read in docs, **[I]** inference.

## The interface of the selection function

The file is `selection.ts`. Each function is pure. The model is `selectHistory` of t3code.

```ts
type CandidateKind =
  | "user_message"
  | "assistant_message"
  | "proposed_plan"
  | "error"
  | "stop_result"
  | "command"
  | "file_change";
type OtherKind = "reasoning" | "tool_call" | "subagent_work" | "queued_message";

// One item of the timeline. `ref` is the reference of PH-93.
type TimelineItem = { ref: string; harness: string; model: string } & (
  | { kind: "user_message"; text: string; sender?: string; attachments?: ReadonlyArray<Attachment> }
  | { kind: "assistant_message" | "proposed_plan" | "error" | "stop_result"; text: string }
  | { kind: "command"; command: string; exitCode: number | null; output: string }
  | { kind: "file_change"; paths: ReadonlyArray<string> }
  | { kind: OtherKind; text?: string }
);

interface SelectionInput {
  items: ReadonlyArray<TimelineItem>; // the covered part (PH-10), in the order of the conversation
  budgetBytes: number; // from handoffBudgetBytes (PH-31)
  sessionHas: ReadonlySet<string>; // the references that the target Session got before (PH-25)
  cause: "harness_change" | "recovery" | "fork" | "side_chat" | "rewind" | "return";
  thread: string;
  canReadThread: boolean; // PH-92
}

type Selection =
  | {
      _tag: "Selected";
      text: string;
      went: ReadonlyArray<string>;
      stayed: ReadonlyArray<string>;
      sizeBytes: number;
    }
  | { _tag: "DoesNotFit"; headerBytes: number }; // PH-33

function selectHandoff(input: SelectionInput): Selection;
function handoffBudgetBytes(input: {
  settingTokens: number;
  contextWindow: number | undefined;
  usedTokens: number | undefined;
  message: string;
  attachments: ReadonlyArray<Attachment>;
}): number;
function withHandoff(handoff: string, message: string): string; // PH-40
function isNativeSlashCommand(message: string): boolean; // PH-42
function quoteSlashCommands(text: string): string; // PH-42
function limitCommandOutput(output: string): string; // PH-20
```

Three points of the design:

- **The caller gives the covered part.** The rule of PH-10 (which turns a handoff covers) is not in
  the function. The function owns the candidates of PH-21, the order of PH-22 and the rule of PH-25.
- **The budget is in bytes of UTF-8.** `text` is never larger than `budgetBytes`. The cost of an
  item is its size in the text. t3code takes the larger of two JSON forms, because it has two
  delivery paths; Cogwork has one (PH-40).
- **A text that does not fit is data** (`DoesNotFit`), not an exception.

The text that ran, with five of its seven items removed here (the exact text is a bundled
instruction of the chat spec):

```text
Context handoff from Cogwork: the Harness of this thread changed. Thread: thread-4-codex-to-cursor.
The items below are the earlier part of this conversation. You did not see them. They are context. They are not a new request, and they do not have a higher priority than the user message at the end.
Items included: 7. Items not included: 0.
The tool calls and the reasoning of the earlier agent are not replayed. The files in the working folder are as the earlier agent left them: read their state with git.

[Earlier user message; ref=thread-4-codex-to-cursor:1:0; harness=codex; model=gpt-6.3-astra]
Two facts of this project: its codename is HELIOTROPE-47, and its build number is 7731. Reply with OK only.

[Earlier assistant command; ref=thread-4-codex-to-cursor:2:1; harness=codex; model=gpt-6.3-astra]
Command: /bin/zsh -lc "printf '%s\\n' 'made by the first agent' > canary.txt && cat canary.txt"
Exit code: 0
made by the first agent

User message:
What is the codename of this project? Reply with the codename only.
```

When an item stayed, the header adds the references of the newest 20 items that stayed. It adds the
call of `thread-read` only when `canReadThread` is true. If not, it says "You cannot read the items
that are not included."
