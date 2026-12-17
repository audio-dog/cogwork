// PROTOTYPE — throwaway. The parts of each message row of the chat home layout prototype (wayfinder
// ticket #1535), after `TimelineRowParts.tsx`, `MessageCopyButton.tsx` and `timestampFormat.ts` of
// t3code.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { useAtom } from "@effect/atom-react";
import { useTimeoutEffect } from "@react-hookz/web";
import { RiCheckLine, RiFileCopyLine } from "@remixicon/react";
import * as DateTime from "effect/DateTime";
import { type ReactNode, useId } from "react";

import { messageCopiedAtom } from "../store/layout-prototype-messages";

/** The first line of a message, as the fold of an automation and a reply show it. */
export const firstLineOf = (text: string) => text.trim().split(/\r?\n/, 1)[0] ?? "";

// ---------------------------------------------------------------------------------------------
// Parts of each row
// ---------------------------------------------------------------------------------------------

/** `MessageAuthorHeading` of t3code: the screen reader moves from message to message by it. */
export function AuthorHeading({ children }: { children: string }) {
  return <h3 className="sr-only select-none">{children}</h3>;
}

const dayKey = (at: DateTime.DateTime) =>
  DateTime.formatLocal(at, { year: "numeric", month: "2-digit", day: "2-digit" });
const timeOf = (at: DateTime.DateTime) => DateTime.formatLocal(at, { hour: "numeric", minute: "2-digit" });
const yearOf = (at: DateTime.DateTime) => DateTime.formatLocal(at, { year: "numeric" });

/** `formatDayAwareTimestamp` of t3code. */
function dayAwareTimestamp(date: Date) {
  const at = DateTime.makeUnsafe(date);
  const now = DateTime.nowUnsafe();
  const time = timeOf(at);
  if (dayKey(at) === dayKey(now)) return time;
  if (dayKey(DateTime.add(at, { days: 1 })) === dayKey(now)) return `yesterday at ${time}`;
  const day =
    yearOf(at) === yearOf(now)
      ? DateTime.formatLocal(at, { month: "numeric", day: "numeric" })
      : DateTime.formatLocal(at, { month: "numeric", day: "numeric", year: "numeric" });
  return `${day} ${time}`;
}

function ordinalSuffix(day: number) {
  const lastTwo = day % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return "th";
  if (day % 10 === 1) return "st";
  if (day % 10 === 2) return "nd";
  if (day % 10 === 3) return "rd";
  return "th";
}

/** `formatChatTimestampTooltip` of t3code: "5:02 PM, 14th December 2026". */
function timestampTooltip(date: Date) {
  const at = DateTime.makeUnsafe(date);
  const day = Number(DateTime.formatLocal(at, { day: "numeric" }));
  const month = DateTime.formatLocal(at, { month: "long" });
  return `${timeOf(at)}, ${day}${ordinalSuffix(day)} ${month} ${yearOf(at)}`;
}

/** B6 */
export function Timestamp({ date }: { date: Date }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<p className="text-xs text-muted-foreground tabular-nums" />}>
        {dayAwareTimestamp(date)}
      </TooltipTrigger>
      <TooltipContent side="top">{timestampTooltip(date)}</TooltipContent>
    </Tooltip>
  );
}

/** A ghost icon button of a message, with its label as the tooltip. */
export function MessageAction({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger render={<Button size="xs" variant="ghost" aria-label={label} onClick={onClick} />}>
        {children}
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
}

/** B5, C2: `MessageCopyButton` of t3code. */
export function CopyMessageButton({ text }: { text: string }) {
  const [copied, setCopied] = useAtom(messageCopiedAtom(useId()));
  useTimeoutEffect(() => setCopied(false), copied ? 1200 : undefined);
  function copy() {
    navigator.clipboard.writeText(text).then(
      () => setCopied(true),
      () => setCopied(false),
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button size="xs" variant="ghost" aria-label="Copy message" disabled={copied} onClick={copy} />
        }
      >
        {copied ? <RiCheckLine className="text-primary" /> : <RiFileCopyLine />}
      </TooltipTrigger>
      <TooltipContent side="top">Copy message</TooltipContent>
    </Tooltip>
  );
}

/** The actions of a message show on hover and focus, and all the time on a touch screen. */
export const revealOnHover =
  "opacity-0 transition-opacity duration-200 group-hover/message:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100";
