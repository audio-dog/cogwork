// PROTOTYPE — throwaway. The banners and the status lines of the open thread of the chat home
// layout prototype (wayfinder ticket #1535). After `ChatBannerLane.tsx`, `ThreadErrorBanner.tsx`,
// `ProviderStatusBanner.tsx`, `ComposerBanner.tsx`, `ComposerBannerStack.tsx`,
// `UsageLimitRecoveryBanner.tsx`, `ComposerHeldSendBanner.tsx`, `ComposerFreshSession.tsx`,
// `ThreadActivityBanners.tsx`, `ThreadNow.tsx`, `ThreadStatusLine.tsx`, `BackgroundWorkDetails.tsx`
// and `useThreadLifecycle.tsx` of t3code.
// Delete this file with the other layout-prototype files.

import { Badge } from "@cogwork/ui/components/badge";
import { Spinner } from "@cogwork/ui/components/spinner";
import { cn } from "@cogwork/ui/lib/utils";
import { RiFlashlightLine } from "@remixicon/react";

import { useChatSession } from "./layout-prototype-chat-context";
import { chatLane, chatLaneContent } from "./layout-prototype-composer";
import { usePrototype } from "./layout-prototype-context";
import type { RunState } from "./layout-prototype-data";
import { BackgroundWorkLine } from "./layout-prototype-notices-background-work";
import { HarnessSetupBanner, ThreadErrorBanner } from "./layout-prototype-notices-banner-lane";
import {
  BranchChangedBanner,
  FreshSessionBanner,
  HeldSendBanner,
  UsageLimitBanner,
} from "./layout-prototype-notices-composer-banners";
import { InlineButton, noticeOf } from "./layout-prototype-notices-inline";
import {
  ChildWaitingLine,
  GoalLine,
  isChildWaiting,
  LifecycleLine,
  StoppingLine,
  UnresponsiveStopLine,
} from "./layout-prototype-notices-status-lines";
import { pendingQuestions } from "./layout-prototype-pending";
import { isPark, runStatusOf } from "./layout-prototype-runs-data";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";

// ---------------------------------------------------------------------------------------------
// E7: the Run of the thread
// ---------------------------------------------------------------------------------------------

const runStateLabel: Record<RunState, string> = {
  working: "Running",
  waiting: "Needs you",
  queued: "Queued",
  completed: "Completed",
  cancelled: "Stopped",
  failed: "Failed",
};

export function RunStateBadge({ state }: { state: RunState }) {
  if (state === "working") {
    return (
      <Badge variant="secondary">
        <Spinner data-icon="inline-start" />
        {runStateLabel[state]}
      </Badge>
    );
  }
  if (state === "waiting" || state === "cancelled") return <Badge>{runStateLabel[state]}</Badge>;
  if (state === "failed") return <Badge variant="destructive">{runStateLabel[state]}</Badge>;
  if (state === "queued") return <Badge variant="outline">{runStateLabel[state]}</Badge>;
  return <Badge variant="secondary">{runStateLabel[state]}</Badge>;
}

const runIsActive = (state: RunState) => state === "working" || state === "waiting";

/**
 * E7, CM-02, CM-03: the place where a person sees that the thread belongs to a Run, in the form of
 * a status line of t3code. An active Run has a Stop. The banner of an ended Run has no text about a
 * later message: the maintainer cut helper text.
 */
/** WM-46: the banner of a Park has its cause and "Try again". Settle of the thread is the dismiss (WR-Q6). */
function ParkActions() {
  const { actions, meta } = usePrototype();
  if (!isPark(meta.thread)) return null;
  return (
    <>
      <span aria-hidden>·</span>
      <span>{meta.thread.run?.parkCause}</span>
      <span aria-hidden>·</span>
      <InlineButton onClick={() => actions.actOnThread(meta.thread.id, { kind: "retry" })}>
        Try again
      </InlineButton>
    </>
  );
}

export function RunBanner() {
  const { meta } = usePrototype();
  const editor = useWorkflowEditor();
  const { run } = meta.thread;
  if (!run) return null;
  return (
    <div className="border-b">
      <div className={chatLane}>
        <div
          className={cn(
            chatLaneContent,
            "flex min-w-0 items-baseline gap-1.5 px-1 py-2 text-xs text-muted-foreground [&_svg]:size-3.5 [&_svg]:shrink-0",
          )}
        >
          <span aria-hidden className="flex size-3.5 shrink-0 items-center justify-center self-center">
            <RiFlashlightLine />
          </span>
          <span className="min-w-0 truncate">
            <span className="font-medium text-foreground">
              {run.workflow} · {run.item}
            </span>{" "}
            <span className="ms-0.5 text-muted-foreground/80">{run.trigger}</span>
          </span>
          <span className="ms-1.5 flex shrink-0 items-baseline gap-2.5">
            <span>{runStatusOf(meta.thread).bannerLabel}</span>
            <ParkActions />
            {runIsActive(run.state) && (
              <>
                <span aria-hidden>·</span>
                <InlineButton>Stop run</InlineButton>
              </>
            )}
            <span aria-hidden>·</span>
            <InlineButton tone="muted" onClick={() => editor.actions.openWorkflowNamed(run.workflow)}>
              Open workflow
            </InlineButton>
          </span>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// E1, E8: the banners pinned at the top of the timeline
// ---------------------------------------------------------------------------------------------

/** E1, E8: `ChatBannerLane` of t3code, pinned above the timeline. */
export function BannerLane() {
  const { state } = useChatSession();
  const setup = noticeOf(state.notices, "provider-setup");
  const error = noticeOf(state.notices, "error");
  if (!setup && !error) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-col">
      {setup && <HarnessSetupBanner notice={setup} />}
      {error && <ThreadErrorBanner notice={error} />}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// E2, E10, E11: the banners attached above the composer
// ---------------------------------------------------------------------------------------------

/**
 * E2, E10, E11: `ComposerBannerStack` of t3code. The machine comes first, then what needs you; the
 * order is fixed so the cards never trade places.
 */
export function ComposerBanners() {
  const { state, meta } = useChatSession();
  // `ChatComposer.tsx` of t3code: an open question owns the space above the composer. Only the held
  // send and a machine problem (the usage limit, group "environment") stay beside it, because they
  // say why an answer could not go through.
  const questionOpen = pendingQuestions(state.messages, meta).length > 0;
  const usageLimit = noticeOf(state.notices, "usage-limit");
  const freshSession =
    !questionOpen && (state.freshSession || noticeOf(state.notices, "fresh-session") !== undefined);
  const heldSend = noticeOf(state.notices, "held-send");
  const branchChanged = questionOpen ? undefined : noticeOf(state.notices, "branch-changed");
  return (
    <>
      {usageLimit && <UsageLimitBanner notice={usageLimit} />}
      {freshSession && <FreshSessionBanner />}
      {heldSend && <HeldSendBanner notice={heldSend} />}
      {branchChanged && <BranchChangedBanner notice={branchChanged} />}
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// E3, E4, E5, E6, E9: the status lines at the end of the timeline
// ---------------------------------------------------------------------------------------------

/**
 * E3, E4, E5, E6, E9: `ThreadNow` of t3code, then the lifecycle line. What needs you comes first, then
 * the work, then the goal. An unresponsive Stop takes the place of what needs you; a Stop in
 * progress takes the place of the background work.
 */
export function ThreadStatusLines() {
  const { state } = useChatSession();
  const stopNotice = noticeOf(state.notices, "stopping");
  const unresponsive = stopNotice?.unresponsive === true;
  const stopping = !unresponsive && (state.stopping || stopNotice !== undefined);
  const goal = noticeOf(state.notices, "goal");
  return (
    <div className="flex flex-col empty:hidden">
      {unresponsive ? (
        <UnresponsiveStopLine />
      ) : (
        <ChildWaitingLine waiting={state.notices.filter(isChildWaiting)} />
      )}
      {stopping ? <StoppingLine /> : <BackgroundWorkLine />}
      {goal && <GoalLine notice={goal} />}
      <LifecycleLine />
    </div>
  );
}
