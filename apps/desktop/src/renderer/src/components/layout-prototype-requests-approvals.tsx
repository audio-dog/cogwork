// PROTOTYPE — throwaway. The parts of the approvals of the chat home layout prototype (wayfinder
// ticket #1535): their text, push hooks, actions, and the approvals of subagents. After
// `TimelinePendingApprovalRow.tsx`, `ComposerPendingApprovalActions.tsx`, `ApprovalText.tsx`,
// `PushHooksApprovalDetails.tsx` and `ChildThreadApprovals.tsx` of t3code.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@cogwork/ui/components/popover";
import { cn } from "@cogwork/ui/lib/utils";
import {
  RiEditBoxLine,
  RiEyeLine,
  RiMoreLine,
  RiTerminalBoxLine,
  RiToolsLine,
  type RemixiconComponentType,
} from "@remixicon/react";

import { useChatSession } from "./layout-prototype-chat-context";
import type { ThreadNotice } from "./layout-prototype-chat-scripts";
import type {
  ApprovalDecision,
  ApprovalInput,
  ApprovalKind,
  PushHooksDetail,
} from "./layout-prototype-chat-tools";

// ---------------------------------------------------------------------------------------------
// D1, D2, D6, AQ-07: approvals
// ---------------------------------------------------------------------------------------------

interface ApprovalPresentation {
  readonly icon: RemixiconComponentType;
  readonly label: string;
  readonly detailLabel: string;
}

export const approvalPresentation: Readonly<Record<ApprovalKind, ApprovalPresentation>> = {
  command: { icon: RiTerminalBoxLine, label: "Command approval", detailLabel: "Command" },
  "file-change": { icon: RiEditBoxLine, label: "File change approval", detailLabel: "File change" },
  "file-read": { icon: RiEyeLine, label: "File read approval", detailLabel: "File to read" },
  "app-permission": {
    icon: RiToolsLine,
    label: "App permission approval",
    detailLabel: "Permission request",
  },
  "app-access": { icon: RiToolsLine, label: "App access approval", detailLabel: "App access request" },
  "push-hooks": { icon: RiTerminalBoxLine, label: "Push hooks approval", detailLabel: "Command" },
};

const pushHooksQuestion = "Run this repository's push hooks?";

export const decisionLabel: Readonly<Record<ApprovalDecision, string>> = {
  approved: "Approved",
  "approved-for-session": "Always allowed this session",
  declined: "Declined",
  cancelled: "Cancelled",
};

// A box draws the whole text at once, so a long text shows its beginning and its end.
const approvalTextLimit = 100_000;
const approvalTextTailLength = 4_000;

function approvalTextParts(text: string) {
  if (text.length <= approvalTextLimit) return { head: text, tail: "", hiddenLength: 0 };
  const headEnd = approvalTextLimit - approvalTextTailLength;
  const tailStart = text.length - approvalTextTailLength;
  return { head: text.slice(0, headEnd), tail: text.slice(tailStart), hiddenLength: tailStart - headEnd };
}

const hiddenTextNote = (hidden: number) =>
  hidden === 1
    ? "… 1 character in the middle is not shown. The text ends with:"
    : `… ${hidden.toLocaleString()} characters in the middle are not shown. The text ends with:`;

/** Marks a box that its text runs past, so that the note below it shows. */
function watchClipping(box: HTMLElement | null) {
  if (!box) return;
  const measure = () => box.toggleAttribute("data-clipped", box.scrollHeight > box.clientHeight + 1);
  measure();
  const observer = new ResizeObserver(measure);
  observer.observe(box);
  return () => observer.disconnect();
}

/** The end of a cut text opens scrolled to its last line: the end is what that box is for. */
function watchClippingFromEnd(box: HTMLElement | null) {
  if (box) box.scrollTop = box.scrollHeight;
  return watchClipping(box);
}

const approvalTextBoxClassName =
  "block max-h-40 min-w-0 overflow-auto font-mono text-xs leading-5 whitespace-pre-wrap text-foreground select-text! wrap-anywhere [scrollbar-width:thin] focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:outline-none focus-visible:ring-inset";

const approvalNoteClassName = "font-sans text-xs text-warning-foreground";

/** What an approval asks to run, as it will run. A note says when the text runs past its box. */
function ApprovalText({ text, label }: { text: string; label?: string }) {
  const { head, tail, hiddenLength } = approvalTextParts(text);
  if (hiddenLength === 0) {
    return (
      <div className="group/approval-text flex min-w-0 flex-col">
        <code
          ref={watchClipping}
          aria-label={label}
          data-approval-detail="complete"
          className={approvalTextBoxClassName}
        >
          {head}
        </code>
        <span className={cn(approvalNoteClassName, "hidden group-has-[[data-clipped]]/approval-text:block")}>
          Scroll to read all of it.
        </span>
      </div>
    );
  }
  return (
    <div className="group/approval-text flex min-w-0 flex-col">
      <code
        ref={watchClipping}
        aria-label={label}
        data-approval-detail="cut"
        className={approvalTextBoxClassName}
      >
        {head}
      </code>
      <span className={cn(approvalNoteClassName, "block")}>{hiddenTextNote(hiddenLength)}</span>
      <code ref={watchClippingFromEnd} data-approval-detail="end" className={approvalTextBoxClassName}>
        {tail}
      </code>
      <span className={cn(approvalNoteClassName, "hidden group-has-[[data-clipped]]/approval-text:block")}>
        Scroll each part to read all of it.
      </span>
    </div>
  );
}

/** AQ-07: the branch and the hooks that a push hooks approval names, under its question. */
export function PushHooksDetails({ pushHooks }: { pushHooks: PushHooksDetail }) {
  const rows = [
    { label: "Branch", code: pushHooks.branch },
    ...pushHooks.hookFiles.map((file) => ({ label: "Hook file", code: file })),
    ...pushHooks.hooks.map((hook) => ({ label: "Configured hook", code: hook })),
  ];
  return (
    <dl
      className="grid min-w-0 grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs text-muted-foreground"
      data-approval-detail="push-hooks"
    >
      {rows.map((row) => (
        <div key={`${row.label}:${row.code}`} className="contents">
          <dt className="text-foreground/80">{row.label}</dt>
          <dd className="min-w-0 wrap-anywhere select-text">
            <code className="font-mono text-foreground">{row.code}</code>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** `ComposerPendingApprovalActions`: Decline and Approve, and the other answers in a menu. */
export function ApprovalActions({
  disabled = false,
  onDecide,
}: {
  disabled?: boolean;
  onDecide: (decision: ApprovalDecision) => void;
}) {
  return (
    <>
      <Button size="sm" variant="outline" disabled={disabled} onClick={() => onDecide("declined")}>
        Decline
      </Button>
      <Button size="sm" disabled={disabled} onClick={() => onDecide("approved")}>
        Approve
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={disabled}
          render={<Button size="icon-sm" variant="outline" aria-label="More approval options" />}
        >
          <RiMoreLine />
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="end" className="w-auto">
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => onDecide("cancelled")}>Cancel</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onDecide("approved-for-session")}>
              Always allow this session
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}

/** D2, AQ-11 */
export function WhyAsked({ why }: { why: string }) {
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        render={<Button size="xs" variant="link" className="h-auto p-0 text-xs text-muted-foreground" />}
      >
        Why am I being asked this?
      </PopoverTrigger>
      <PopoverContent
        aria-label="Why am I being asked this?"
        side="top"
        className="w-auto max-w-[min(22rem,calc(100vw-2rem))] text-xs whitespace-normal"
      >
        {why}
      </PopoverContent>
    </Popover>
  );
}

export function ApprovalLabel({
  input,
  presentation,
}: {
  input: ApprovalInput;
  presentation: ApprovalPresentation;
}) {
  if (input.pushHooks) {
    return (
      <span className="block min-w-0 wrap-anywhere text-foreground select-text!">{pushHooksQuestion}</span>
    );
  }
  return <ApprovalText text={input.detail || presentation.label} label={presentation.detailLabel} />;
}

// ---------------------------------------------------------------------------------------------
// D4: the approvals of subagents
// ---------------------------------------------------------------------------------------------

type ChildApprovalNotice = Extract<ThreadNotice, { kind: "child-approval" }>;

export const isChildApproval = (notice: ThreadNotice): notice is ChildApprovalNotice =>
  notice.kind === "child-approval";

export function ChildApproval({ notice }: { notice: ChildApprovalNotice }) {
  const { actions } = useChatSession();
  const { approval } = notice;
  return (
    <section
      aria-label={`Approval from ${notice.childTitle}`}
      className="rounded-lg border border-border bg-background p-3 text-xs"
    >
      <p className="mb-2 font-medium">Approval needed from {notice.childTitle}</p>
      {approval.pushHooks ? (
        <>
          <p className="mb-1">{pushHooksQuestion}</p>
          <PushHooksDetails pushHooks={approval.pushHooks} />
        </>
      ) : (
        <ApprovalText text={approval.detail || approvalPresentation[approval.kind].label} />
      )}
      {approval.appName && <p className="mt-2 text-muted-foreground">{approval.appName}</p>}
      {approval.providerGone && (
        <p className="text-warning-foreground mt-2">
          Provider process is gone. Interrupt or restart the child thread to respond.
        </p>
      )}
      {approval.reason && <p className="mt-2 text-muted-foreground">{approval.reason}</p>}
      {approval.why && <p className="mt-2 text-muted-foreground">{approval.why}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        <ApprovalActions
          disabled={approval.providerGone === true}
          onDecide={() => actions.dismissNotice("child-approval")}
        />
      </div>
    </section>
  );
}
