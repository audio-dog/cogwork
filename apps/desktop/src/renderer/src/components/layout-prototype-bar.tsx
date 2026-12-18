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
import { NeedsYouNotes } from "./layout-prototype-needs-you-bar";
import { LayoutCycler } from "./layout-prototype-runs-bar";
import { ToolCallVisibilityMenu } from "./layout-prototype-work-log";
import { PrototypeSwitcher } from "./prototype-switcher";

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
      <LayoutCycler />
      <PlayNextTurn />
      <NoticesMenu />
      <ToolCallVisibilityMenu />
      <NeedsYouNotes />
    </PrototypeSwitcher>
  );
}
