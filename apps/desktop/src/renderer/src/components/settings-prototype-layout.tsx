// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { RiArrowGoBackLine, RiArrowRightSLine } from "@remixicon/react";
import { type ComponentProps, type ReactNode, useState } from "react";

import { useSettingsPrototype } from "./settings-prototype-context";
import { ProblemsBanner } from "./settings-prototype-problems";
import { ProjectSelectorSentence } from "./settings-prototype-project-selector";

const pulseClass = "settings-search-target-pulse";

function scrollAndFocusSettingsTarget(target: HTMLElement) {
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const markedScrollTarget = target.querySelector<HTMLElement>(":scope > [data-settings-scroll-target]");
  const sectionHeader = target.tagName === "SECTION" ? target.firstElementChild : null;
  const scrollTarget = markedScrollTarget ?? sectionHeader ?? target;
  scrollTarget.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "center" });
  target.focus({ preventScroll: true });
  target.classList.remove(pulseClass);
  if (prefersReducedMotion) return;
  target.getBoundingClientRect();
  target.classList.add(pulseClass);
  target.addEventListener("blur", () => target.classList.remove(pulseClass), { once: true });
}

export function scrollToSettingsTarget(targetId: string) {
  const target = document.getElementById(targetId);
  if (target) scrollAndFocusSettingsTarget(target);
}

export function useSettingsSearchTarget<Target extends HTMLElement>(id: string | undefined) {
  const { state, actions } = useSettingsPrototype();
  const isSearchTarget = id !== undefined && id === state.jumpTargetId;
  return (target: Target | null) => {
    if (!target || !isSearchTarget) return;
    scrollAndFocusSettingsTarget(target);
    actions.clearJump();
  };
}

export function SettingsGroup({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="settings-group"
      {...props}
      className={cn(
        "relative overflow-visible rounded-xl border border-border/60 bg-card/40 text-foreground shadow-xs/5",
        "*:not-first:border-t *:not-first:border-border/50 [&>[data-slot=settings-row]]:rounded-none",
        className,
      )}
    />
  );
}

export function SettingsSection({
  title,
  titleAction,
  headerAction,
  description,
  children,
  className,
  ...sectionProps
}: ComponentProps<"section"> & {
  title: string;
  titleAction?: ReactNode;
  headerAction?: ReactNode;
  description?: ReactNode;
}) {
  const targetRef = useSettingsSearchTarget<HTMLElement>(sectionProps.id);
  return (
    <section
      {...sectionProps}
      ref={targetRef}
      tabIndex={sectionProps.id ? -1 : sectionProps.tabIndex}
      className={cn("space-y-2.5", className)}
    >
      <div
        data-settings-scroll-target
        className="flex min-h-7 flex-wrap items-start justify-between gap-x-4 gap-y-1 px-3 sm:px-4"
      >
        <div className="flex min-w-0 items-center gap-1">
          <h2 className="flex min-h-7 items-center gap-2 text-base font-semibold text-foreground">{title}</h2>
          {titleAction}
        </div>
        {headerAction ? (
          <div className="flex min-h-7 min-w-7 items-center justify-end">{headerAction}</div>
        ) : null}
        {description ? <p className="w-full text-xs text-muted-foreground">{description}</p> : null}
      </div>
      <SettingsGroup>{children}</SettingsGroup>
    </section>
  );
}

export function SettingsRow({
  title,
  description,
  status,
  reset,
  sourceMark,
  control,
  children,
  className,
  ...rowProps
}: Omit<ComponentProps<"div">, "title"> & {
  title: ReactNode;
  description?: ReactNode;
  status?: ReactNode;
  reset?: ReactNode;
  sourceMark?: ReactNode;
  control?: ReactNode;
}) {
  const targetRef = useSettingsSearchTarget<HTMLDivElement>(rowProps.id);
  return (
    <div
      {...rowProps}
      ref={targetRef}
      tabIndex={rowProps.tabIndex ?? -1}
      data-slot="settings-row"
      className={cn(
        "group/settings-row @container/settings-row rounded-xl px-3 sm:px-4",
        children ? "pt-3 pb-1" : "py-3",
        className,
      )}
    >
      <div className="flex flex-col gap-3 @min-[32rem]/settings-row:grid @min-[32rem]/settings-row:grid-cols-[minmax(0,1fr)_auto] @min-[32rem]/settings-row:items-center @min-[32rem]/settings-row:gap-8">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex min-h-5 items-center gap-1.5">
            <h3 className="min-w-0 text-sm font-medium text-foreground">{title}</h3>
            {reset ? (
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center">{reset}</span>
            ) : null}
            {sourceMark}
          </div>
          {description ? (
            <p className="max-w-2xl text-xs leading-normal text-pretty text-muted-foreground">{description}</p>
          ) : null}
          {status ? <div className="pt-0.5 text-xs text-muted-foreground">{status}</div> : null}
        </div>
        {control ? (
          <div className="flex w-full min-w-0 shrink-0 items-center gap-2 @min-[32rem]/settings-row:w-auto @min-[32rem]/settings-row:justify-end @min-[32rem]/settings-row:[&_[data-slot=select-trigger]]:min-w-40">
            {control}
          </div>
        ) : null}
      </div>
      {children}
    </div>
  );
}

export function SettingsInertControl({ message, children }: { message: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            tabIndex={0}
            className="flex w-full items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset @min-[32rem]/settings-row:w-auto"
          />
        }
      >
        <div inert className="flex w-full items-center gap-2 opacity-50 @min-[32rem]/settings-row:w-auto">
          {children}
        </div>
      </TooltipTrigger>
      <TooltipContent side="top">{message}</TooltipContent>
    </Tooltip>
  );
}

export function SettingResetButton({
  ariaLabel,
  tooltip,
  onClick,
}: {
  ariaLabel: string;
  tooltip: string;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="icon-xs"
            variant="ghost"
            className="size-5 text-muted-foreground"
            aria-label={ariaLabel}
            onClick={(event) => {
              event.stopPropagation();
              event.currentTarget.parentElement
                ?.closest<HTMLElement>("[tabindex]")
                ?.focus({ preventScroll: true });
              onClick();
            }}
          />
        }
      >
        <RiArrowGoBackLine className="size-3" />
      </TooltipTrigger>
      <TooltipContent side="top">{tooltip}</TooltipContent>
    </Tooltip>
  );
}

export function AdvancedSettings({
  targetIds,
  children,
}: {
  targetIds: ReadonlyArray<string>;
  children: ReactNode;
}) {
  const { state } = useSettingsPrototype();
  const [open, setOpen] = useState(false);
  const [seenJumpTargetId, setSeenJumpTargetId] = useState<string | null>(null);
  if (seenJumpTargetId !== state.jumpTargetId) {
    setSeenJumpTargetId(state.jumpTargetId);
    if (state.jumpTargetId !== null && targetIds.includes(state.jumpTargetId)) setOpen(true);
  }
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="group flex min-h-10 w-full items-center gap-1.5 rounded-b-xl px-3 text-left text-xs font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-panel-open:rounded-none sm:px-4">
        <RiArrowRightSLine
          aria-hidden
          className="size-3.5 shrink-0 transition-transform duration-150 group-data-panel-open:rotate-90 motion-reduce:transition-none"
        />
        Advanced
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="border-t border-border/50 *:not-first:border-t *:not-first:border-border/50 [&_[data-slot=settings-row]]:rounded-none">
          {children}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function SettingsPageContainer({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="flex-1 overflow-y-auto" data-settings-page-scroll>
      <div className={cn("mx-auto flex w-full max-w-4xl flex-col gap-8 px-5 pt-6 pb-12 sm:px-6", className)}>
        <ProblemsBanner />
        <ProjectSelectorSentence />
        {children}
      </div>
    </div>
  );
}
