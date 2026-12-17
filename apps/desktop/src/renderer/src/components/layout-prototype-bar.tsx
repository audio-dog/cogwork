// PROTOTYPE — throwaway. The prototype bar of the chat home layout prototype (wayfinder ticket
// #1535): the notes of the decisions, and the controls that put the open thread in a state on demand.
// It is not part of the design that a person judges.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { RiAlarmWarningLine, RiPlayLine } from "@remixicon/react";

import { useChatSession } from "./layout-prototype-chat-context";
import { useAddedNotices } from "./layout-prototype-chat-provider";
import type { NoticeKind } from "./layout-prototype-chat-scripts";
import { usePrototype } from "./layout-prototype-context";
import { ToolCallVisibilityMenu } from "./layout-prototype-work-log";
import { PrototypeNotes, PrototypeSwitcher } from "./prototype-switcher";
import { WorkflowEditorBar } from "./workflow-editor-prototype-bar";

function NoteRow({ label, children }: { label: string; children: string }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] gap-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function LayoutNotes() {
  return (
    <PrototypeNotes title="Chat shell, Workflows page">
      <dl className="flex flex-col gap-2">
        <NoteRow label="Feed">
          The All runs tab of a Workflows page. The thread sidebar is not on that page, as in t3code.
        </NoteRow>
        <NoteRow label="Attention">
          The Needs you tab of the Workflows page, for Runs only. A chat thread that waits shows only on its
          row.
        </NoteRow>
        <NoteRow label="Workflows">The Definitions tab of the Workflows page.</NoteRow>
        <NoteRow label="Thread of a Run">
          Opens in a pane beside the list of Runs. It goes into the sidebar only after a person sends a
          message in it or pins it (CM-A3).
        </NoteRow>
        <NoteRow label="Side panel">
          Belongs to the thread. The controls are at the right of the header, and the tabs are at the top.
        </NoteRow>
        <NoteRow label="Activity tab">
          It goes. The thread of a Run is the record of its work (CM-52).
        </NoteRow>
        <NoteRow label="Sidebar">
          The row of t3code above the list, with one more button for the view. The view groups the threads by
          status, by Project (TH-14) or by worktree (TH-47).
        </NoteRow>
      </dl>
    </PrototypeNotes>
  );
}

const noticeLabels: ReadonlyArray<{ readonly kind: NoticeKind; readonly label: string }> = [
  { kind: "error", label: "Error" },
  { kind: "provider-setup", label: "Harness not set up" },
  { kind: "usage-limit", label: "Usage limit" },
  { kind: "branch-changed", label: "Branch changed" },
  { kind: "held-send", label: "Held send" },
  { kind: "fresh-session", label: "Fresh session" },
  { kind: "stopping", label: "Stop not answered" },
  { kind: "goal", label: "Goal" },
  { kind: "child-waiting", label: "Subagent waiting" },
  { kind: "child-approval", label: "Subagent approval" },
  { kind: "snoozed", label: "Snoozed" },
  { kind: "settled", label: "Settled" },
  { kind: "woke", label: "Woke from snooze" },
];

function NoticesMenu() {
  const { addedNotices, toggleNotice } = useAddedNotices();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button size="sm" variant="ghost" />}>
        <RiAlarmWarningLine data-icon="inline-start" />
        Notices
        {addedNotices.length > 0 && (
          <span className="text-muted-foreground tabular-nums">{addedNotices.length}</span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="center" className="min-w-52">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Add to the open thread</DropdownMenuLabel>
          {noticeLabels.map((notice) => (
            <DropdownMenuCheckboxItem
              key={notice.kind}
              checked={addedNotices.includes(notice.kind)}
              onCheckedChange={() => toggleNotice(notice.kind)}
            >
              {notice.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function PlayNextTurn() {
  const { actions, meta } = useChatSession();
  return (
    <Button size="sm" variant="ghost" disabled={!meta.canPlayNextTurn} onClick={actions.playNextTurn}>
      <RiPlayLine data-icon="inline-start" />
      Play next turn
    </Button>
  );
}

/** The bar of the chat surface. It is inside the session of the open thread. */
export function ChatPrototypeBar() {
  return (
    <PrototypeSwitcher>
      <PlayNextTurn />
      <NoticesMenu />
      <ToolCallVisibilityMenu />
      <LayoutNotes />
    </PrototypeSwitcher>
  );
}

/** The bar of the Workflows page. The Definitions tab has the bar of the Workflow editor. */
export function PrototypeBar() {
  const { state } = usePrototype();
  if (state.surface === "workflows") return <WorkflowEditorBar />;
  return (
    <PrototypeSwitcher>
      <LayoutNotes />
    </PrototypeSwitcher>
  );
}
