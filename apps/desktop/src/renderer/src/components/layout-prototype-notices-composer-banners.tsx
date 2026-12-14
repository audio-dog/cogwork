// PROTOTYPE — throwaway. The banners attached above the composer of the chat home layout prototype
// (wayfinder ticket #1535), after `ComposerBanner.tsx`, `UsageLimitRecoveryBanner.tsx`,
// `ComposerHeldSendBanner.tsx` and `ComposerFreshSession.tsx` of t3code.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@cogwork/ui/components/popover";
import { Spinner } from "@cogwork/ui/components/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import {
  RiCloseLine,
  RiDashboard3Line,
  RiEraserLine,
  RiGitBranchLine,
  RiInformationLine,
} from "@remixicon/react";
import type { ReactNode } from "react";

import { useNoticeChoices } from "../store/layout-prototype-notices";
import { useChatSession } from "./layout-prototype-chat-context";
import { InlineButton, type NoticeOf, trackCutOff } from "./layout-prototype-notices-inline";

/** `ComposerBanner.Attachment` of t3code. The dock above the composer stacks and joins the attachments. */
function BannerAttachment({ children }: { children: ReactNode }) {
  return (
    <div
      data-slot="composer-banner-attachment"
      className="transition-opacity duration-150 ease-out motion-reduce:transition-none starting:opacity-0"
    >
      {children}
    </div>
  );
}

/** `ComposerBanner.Root` with the `wrap-actions` row of `NoticeCard` of t3code. */
function BannerCard({ variant, children }: { variant: "default" | "warning"; children: ReactNode }) {
  return (
    <div
      data-slot="composer-banner"
      role={variant === "warning" ? "alert" : undefined}
      className={cn(
        "relative flex min-w-0 flex-wrap items-center gap-x-1 rounded-t-2xl border border-b-0 bg-card px-1 pt-1.25 pb-[calc(--spacing(1.25)+1rem+1px)] text-xs/4",
        variant === "default" && "border-border",
        variant === "warning" && "border-warning/30 bg-linear-to-b from-warning/8 to-warning/8",
      )}
    >
      {children}
    </div>
  );
}

function BannerIcon({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden
      className="flex size-7 flex-none items-center justify-center self-start text-muted-foreground sm:size-6 [&_svg]:size-3"
    >
      {children}
    </span>
  );
}

function BannerContent({ children }: { children: ReactNode }) {
  return (
    <span className="flex max-w-[calc(100%-2rem)] min-w-0 grow items-baseline gap-1 whitespace-nowrap">
      {children}
    </span>
  );
}

/** `NoticeText` of t3code: a text that is cut off gets a details popover with all of it. */
function NoticeText({
  detailsLabel,
  className,
  children,
}: {
  detailsLabel: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <span className="contents">
      <span ref={trackCutOff} className={className}>
        {children}
      </span>
      <Popover>
        <PopoverTrigger
          openOnHover
          render={
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={detailsLabel}
              className="hidden flex-none self-center in-data-[text-cut-off]:inline-flex"
            />
          }
        >
          <RiInformationLine />
        </PopoverTrigger>
        <PopoverContent
          side="top"
          aria-label="Notice details"
          className="w-auto max-w-[min(30rem,calc(100vw-2rem))] text-xs wrap-anywhere whitespace-normal"
        >
          {children}
        </PopoverContent>
      </Popover>
    </span>
  );
}

function BannerTitle({ children }: { children: string }) {
  return (
    <NoticeText
      detailsLabel={`Show full title: ${children}`}
      className="min-w-0 truncate leading-7 font-medium sm:leading-6"
    >
      {children}
    </NoticeText>
  );
}

function BannerDescription({ title, children }: { title: string; children: ReactNode }) {
  return (
    <NoticeText
      detailsLabel={`Show details: ${title}`}
      className="w-0 min-w-0 grow truncate text-muted-foreground"
    >
      {children}
    </NoticeText>
  );
}

function BannerActions({ children }: { children: ReactNode }) {
  return <span className="ms-auto flex min-w-12 flex-wrap items-center justify-end gap-1">{children}</span>;
}

function BannerDismiss({ label = "Dismiss warning", onClick }: { label?: string; onClick: () => void }) {
  return (
    <Button size="icon-xs" variant="ghost" aria-label={label} onClick={onClick}>
      <RiCloseLine />
    </Button>
  );
}

/** E2: `UsageLimitRecoveryBanner` of t3code, with the Cogwork fallback model of D4. */
export function UsageLimitBanner({ notice }: { notice: NoticeOf<"usage-limit"> }) {
  const { meta, actions } = useChatSession();
  const { choices, update } = useNoticeChoices(meta.thread.id);
  const title = "Usage limit reached";
  return (
    <BannerAttachment>
      <BannerCard variant="warning">
        <BannerIcon>
          <RiDashboard3Line />
        </BannerIcon>
        <BannerContent>
          <BannerTitle>{title}</BannerTitle>
          <BannerDescription title={title}>
            {choices.resumeAtReset ? `Resumes ${notice.resetsAt}` : `Resets ${notice.resetsAt}`}
          </BannerDescription>
        </BannerContent>
        <BannerActions>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1">
            <InlineButton onClick={() => update({ resumeAtReset: !choices.resumeAtReset })}>
              {choices.resumeAtReset ? "Cancel auto-resume" : "Resume at reset"}
            </InlineButton>
            <InlineButton
              onClick={() => {
                actions.setModel(notice.fallbackModel);
                actions.dismissNotice("usage-limit");
              }}
            >
              Continue on {notice.fallbackModel}
            </InlineButton>
            <InlineButton onClick={() => update({ snoozedUntilReset: !choices.snoozedUntilReset })}>
              {choices.snoozedUntilReset ? "Wake now" : "Snooze until reset"}
            </InlineButton>
          </span>
        </BannerActions>
      </BannerCard>
    </BannerAttachment>
  );
}

/** E11: `freshSessionBannerItem` of t3code, without its helper text. */
export function FreshSessionBanner() {
  const { state, actions } = useChatSession();
  return (
    <BannerAttachment>
      <BannerCard variant="default">
        <BannerIcon>
          <RiEraserLine />
        </BannerIcon>
        <BannerContent>
          <BannerTitle>Your next message starts a fresh session</BannerTitle>
        </BannerContent>
        <BannerActions>
          <BannerDismiss
            label="Keep the current session"
            onClick={() => {
              if (state.freshSession) actions.setFreshSession(false);
              actions.dismissNotice("fresh-session");
            }}
          />
        </BannerActions>
      </BannerCard>
    </BannerAttachment>
  );
}

function heldSendLabel(images: number) {
  if (images === 0) return "Sending message";
  return images === 1 ? "Sending once image is ready" : `Sending once ${images} images are ready`;
}

/** E11: `heldComposerSendBannerItem` of t3code. */
export function HeldSendBanner({ notice }: { notice: NoticeOf<"held-send"> }) {
  const { actions } = useChatSession();
  const title = heldSendLabel(notice.images);
  return (
    <BannerAttachment>
      <BannerCard variant="default">
        <BannerIcon>
          <Spinner />
        </BannerIcon>
        <BannerContent>
          <span aria-live="polite" className="contents">
            <BannerTitle>{title}</BannerTitle>
          </span>
          <BannerDescription title={title}>Edit or press Esc to cancel</BannerDescription>
        </BannerContent>
        <BannerActions>
          <Button
            size="xs"
            variant="ghost"
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => actions.dismissNotice("held-send")}
          >
            Cancel
          </Button>
        </BannerActions>
      </BannerCard>
    </BannerAttachment>
  );
}

/** E10: `branchMismatchBannerItem` of t3code. */
export function BranchChangedBanner({ notice }: { notice: NoticeOf<"branch-changed"> }) {
  const { actions } = useChatSession();
  return (
    <BannerAttachment>
      <BannerCard variant="default">
        <BannerIcon>
          <RiGitBranchLine />
        </BannerIcon>
        <BannerContent>
          <span className="flex min-w-0 items-baseline gap-1.5 leading-7 font-medium sm:leading-6">
            <span className="shrink-0 font-normal text-muted-foreground">Branch changed from</span>
            <Tooltip>
              <TooltipTrigger render={<code className="min-w-0 truncate font-medium text-foreground" />}>
                {notice.from}
              </TooltipTrigger>
              <TooltipContent>
                This thread last ran on {notice.from}. Sending will continue on {notice.to}.
              </TooltipContent>
            </Tooltip>
          </span>
        </BannerContent>
        <BannerActions>
          <Button size="xs" variant="ghost" onClick={() => actions.dismissNotice("branch-changed")}>
            Restore branch
          </Button>
          <BannerDismiss
            label="Dismiss branch change notice"
            onClick={() => actions.dismissNotice("branch-changed")}
          />
        </BannerActions>
      </BannerCard>
    </BannerAttachment>
  );
}
