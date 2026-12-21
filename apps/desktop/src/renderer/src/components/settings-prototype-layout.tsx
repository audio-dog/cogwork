// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { useAtom } from "@effect/atom-react";
import { useTimeoutEffect } from "@react-hookz/web";
import { RiArrowGoBackLine, RiArrowRightSLine, RiResetLeftLine } from "@remixicon/react";
import * as Atom from "effect/reactivity/Atom";
import { type ComponentProps, type ReactNode, useId } from "react";

import { useSettingsPrototype } from "./settings-prototype-context";
import { settingsPages } from "./settings-prototype-pages";
import { ProblemsBanner } from "./settings-prototype-problems";
import { ProjectSelectorSentence } from "./settings-prototype-project-selector";
import { settingsWords } from "./settings-prototype-words";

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
      className={cn("flex flex-col gap-2.5", className)}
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
  source,
  reset,
  control,
  children,
  className,
  ...rowProps
}: Omit<ComponentProps<"div">, "title"> & {
  title: ReactNode;
  description?: ReactNode;
  status?: ReactNode;
  source?: ReactNode;
  reset?: ReactNode;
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
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex min-h-5 items-center gap-1.5">
            <h3 className="min-w-0 text-sm font-medium text-foreground">{title}</h3>
            {source ? <span className="shrink-0 text-xs text-muted-foreground">{source}</span> : null}
            {reset ? (
              <span className="inline-flex size-5 shrink-0 items-center justify-center">{reset}</span>
            ) : null}
          </div>
          {description ? (
            <p className="max-w-2xl text-xs leading-normal text-pretty text-muted-foreground">
              {description}
            </p>
          ) : null}
          {status ? <div className="pt-0.5 text-xs text-muted-foreground">{status}</div> : null}
        </div>
        {control ? (
          <div className="flex w-full min-w-0 shrink-0 items-center gap-2 @min-[32rem]/settings-row:w-auto @min-[32rem]/settings-row:justify-end">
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
        tabIndex={0}
        render={
          <span className="flex w-full items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset @min-[32rem]/settings-row:w-auto" />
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

const foldToggleAtom = Atom.family((_instance: string) => Atom.make({ open: false, at: 0 }));

export function useFoldOpenedByJump(targetIds: ReadonlyArray<string | undefined>) {
  const { state } = useSettingsPrototype();
  const [toggle, setToggle] = useAtom(foldToggleAtom(useId()));
  const lastJumpInside = state.jumps.findLastIndex((id) => targetIds.includes(id));
  const isOpenedByJump = lastJumpInside >= toggle.at;
  const open = isOpenedByJump || toggle.open;
  const setOpen = (next: boolean) => setToggle({ open: next, at: state.jumps.length });
  return [open, setOpen] as const;
}

export function AdvancedSettings({
  targetIds,
  children,
}: {
  targetIds: ReadonlyArray<string>;
  children: ReactNode;
}) {
  const [open, setOpen] = useFoldOpenedByJump(targetIds);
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

function NoticeShown({ text }: { text: string }) {
  const { actions } = useSettingsPrototype();
  useTimeoutEffect(actions.dismissNotice, 4000);
  return (
    <output className="min-w-0 truncate text-xs text-muted-foreground transition-opacity duration-200 ease-out starting:opacity-0">
      {text}
    </output>
  );
}

function Notice() {
  const { state } = useSettingsPrototype();
  return state.notice === null ? null : <NoticeShown key={state.notice.id} text={state.notice.text} />;
}

function RestoreDefaultsButton() {
  const { actions, meta, state } = useSettingsPrototype();
  return state.page === "general" ? (
    <Button
      size="sm"
      variant="outline"
      disabled={meta.pageSettingKeysSetOnMachine.length === 0 || meta.files.machine.parseError !== null}
      onClick={actions.restorePageDefaults}
    >
      <RiResetLeftLine data-icon="inline-start" />
      {settingsWords.restoreDefaults}
    </Button>
  ) : null;
}

function PageHeader() {
  const { state } = useSettingsPrototype();
  return (
    <header className="flex flex-col gap-3">
      <div className="flex min-h-9 flex-wrap items-center gap-x-4 gap-y-2 px-3 sm:px-4">
        <h1 className="min-w-0 truncate text-2xl font-semibold tracking-tight text-foreground">
          {settingsPages[state.page].label}
        </h1>
        <Notice />
        <div className="ms-auto flex shrink-0 items-center gap-1">
          <RestoreDefaultsButton />
        </div>
      </div>
      <ProjectSelectorSentence />
    </header>
  );
}

export function SettingsPageContainer({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="flex-1 overflow-y-auto" data-settings-page-scroll>
      <div className={cn("mx-auto flex w-full max-w-4xl flex-col gap-8 px-5 pt-2 pb-12 sm:px-6", className)}>
        <PageHeader />
        <ProblemsBanner />
        {children}
      </div>
    </div>
  );
}
