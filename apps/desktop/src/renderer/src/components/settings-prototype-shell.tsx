// PROTOTYPE — throwaway (#1739).
import "./settings-prototype.css";
import { SidebarInset, SidebarProvider } from "@cogwork/ui/components/sidebar";
import { TooltipProvider } from "@cogwork/ui/components/tooltip";
import { useKeyboardEvent } from "@react-hookz/web";
import { useNavigate } from "@tanstack/react-router";
import type { CSSProperties } from "react";

import { SettingsPrototypeBar } from "./settings-prototype-bar";
import { SettingsPageContent } from "./settings-prototype-page-registry";
import { settingsChatRoute, SettingsSidebar } from "./settings-prototype-sidebar";
import { SidebarResizeHandle, useSidebarWidth } from "./sidebar-resize";

const openPopups = "[role='dialog'][data-open], [role='menu'][data-open], [role='listbox'][data-open]";

const closesSettings = (event: KeyboardEvent) =>
  event.key === "Escape" && !event.defaultPrevented && !event.repeat && !document.querySelector(openPopups);

function CloseOnEscape() {
  const navigate = useNavigate();
  function leaveSettings() {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    return navigate({ to: settingsChatRoute });
  }
  useKeyboardEvent(closesSettings, leaveSettings);
  return null;
}

function SidebarResize() {
  const { setWidth, reset } = useSidebarWidth();
  return <SidebarResizeHandle onCommit={setWidth} onReset={reset} />;
}

const keepOpen = () => undefined;

export function SettingsPrototypeShell() {
  const { width } = useSidebarWidth();
  const widthStyle = { "--sidebar-width": `${width}px` } satisfies CSSProperties;
  return (
    <SidebarProvider open onOpenChange={keepOpen} style={widthStyle}>
      <TooltipProvider delay={600} closeDelay={100} timeout={400}>
        <SettingsSidebar />
        <SidebarInset aria-label="Settings" className="h-svh overflow-hidden">
          <div className="h-13 min-h-13 shrink-0 [-webkit-app-region:drag]" />
          <div className="flex min-h-0 flex-1 flex-col">
            <SettingsPageContent />
          </div>
        </SidebarInset>
        <SidebarResize />
        <CloseOnEscape />
        <SettingsPrototypeBar />
      </TooltipProvider>
    </SidebarProvider>
  );
}
