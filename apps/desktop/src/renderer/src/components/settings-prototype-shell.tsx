// PROTOTYPE — throwaway (#1739).
import "./settings-prototype.css";
import { Button } from "@cogwork/ui/components/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { useKeyboardEvent, useTimeoutEffect } from "@react-hookz/web";
import { RiArrowRightSLine, RiCloseLine, RiResetLeftLine } from "@remixicon/react";
import { Link, useNavigate } from "@tanstack/react-router";

import { SettingsPrototypeBar } from "./settings-prototype-bar";
import { useSettingsPrototype } from "./settings-prototype-context";
import { SettingsPageContent } from "./settings-prototype-page-registry";
import { settingsPages } from "./settings-prototype-pages";
import { OpenSettingsFileButton } from "./settings-prototype-problems";
import { writableFileRef } from "./settings-prototype-resolve";
import { SettingsSidebarNav } from "./settings-prototype-sidebar";

const chatRoute = "/layout-prototype";
const openPopups = "[role='dialog'][data-open], [role='menu'][data-open], [role='listbox'][data-open]";

const closesSettings = (event: KeyboardEvent) =>
  event.key === "Escape" && !event.defaultPrevented && !event.repeat && !document.querySelector(openPopups);

function CloseOnEscape() {
  const navigate = useNavigate();
  useKeyboardEvent(closesSettings, () => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    return navigate({ to: chatRoute });
  });
  return null;
}

function CloseButton() {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            aria-label="Close"
            size="icon-sm"
            variant="ghost"
            nativeButton={false}
            render={<Link to={chatRoute} />}
          />
        }
      >
        <RiCloseLine />
      </TooltipTrigger>
      <TooltipContent side="bottom">Close (Esc)</TooltipContent>
    </Tooltip>
  );
}

function Breadcrumb() {
  const { meta, state } = useSettingsPrototype();
  return (
    <nav aria-label="Settings breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
      <span className="text-muted-foreground">Settings</span>
      <RiArrowRightSLine aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
      <span aria-current="page" className="truncate font-medium">
        {state.showsProblemsPage ? meta.words.problem.heading : settingsPages[state.page].label}
      </span>
    </nav>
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
  if (state.notice === null) return null;
  return <NoticeShown key={state.notice.id} text={state.notice.text} />;
}

function RestoreDefaultsButton() {
  const { actions, meta, state } = useSettingsPrototype();
  if (state.page !== "general" || state.showsProblemsPage) return null;
  return (
    <Button
      size="xs"
      variant="ghost"
      disabled={meta.pageSettingKeysSetOnMachine.length === 0 || meta.files.machine.parseError !== null}
      onClick={actions.restorePageDefaults}
    >
      <RiResetLeftLine className="size-3.5" />
      <span className="max-sm:sr-only">{meta.words.restoreDefaults}</span>
    </Button>
  );
}

function Header() {
  const { state } = useSettingsPrototype();
  return (
    <header className="flex h-12 shrink-0 items-center gap-3 border-b ps-5 pe-2">
      <Breadcrumb />
      <Notice />
      <div className="ms-auto flex shrink-0 items-center gap-1">
        <RestoreDefaultsButton />
        <OpenSettingsFileButton file={writableFileRef(state.levelProjectId)} />
        <CloseButton />
      </div>
    </header>
  );
}

export function SettingsPrototypeShell() {
  return (
    <TooltipProvider delay={600} closeDelay={100} timeout={400}>
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/32 [-webkit-app-region:no-drag] sm:p-6 lg:p-10">
        <div
          aria-label="Settings"
          data-app-modal=""
          className="relative flex size-full min-h-0 min-w-0 flex-col overflow-hidden bg-background text-foreground sm:max-h-[60rem] sm:max-w-[80rem] sm:rounded-2xl sm:border sm:shadow-2xl/40"
        >
          <div className="relative flex min-h-0 flex-1">
            <SettingsSidebarNav />
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              <Header />
              <div className="flex min-h-0 flex-1 flex-col">
                <SettingsPageContent />
              </div>
            </div>
          </div>
        </div>
      </div>
      <CloseOnEscape />
      <SettingsPrototypeBar />
    </TooltipProvider>
  );
}
