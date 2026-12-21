// PROTOTYPE — throwaway (#1739).
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@cogwork/ui/components/command";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@cogwork/ui/components/sidebar";
import { useAtom } from "@effect/atom-react";
import { useKeyboardEvent } from "@react-hookz/web";
import { RiArrowLeftLine } from "@remixicon/react";
import { Link } from "@tanstack/react-router";
import * as Atom from "effect/reactivity/Atom";
import { type KeyboardEvent as ReactKeyboardEvent, useId, useRef } from "react";

import { useSettingsPrototype } from "./settings-prototype-context";
import type { SettingsPageId } from "./settings-prototype-definitions";
import { type SettingsNavGroup, settingsNavGroups, settingsPages } from "./settings-prototype-pages";
import { searchResultBreadcrumb, searchSettings, type SettingsSearchItem } from "./settings-prototype-search";

export const settingsChatRoute = "/layout-prototype";

const sectionSelector = "[data-settings-section]";

const sectionMoves = new Map<string, (index: number, last: number) => number>([
  ["ArrowDown", (index, last) => Math.min(index + 1, last)],
  ["ArrowUp", (index) => Math.max(index - 1, 0)],
  ["Home", () => 0],
  ["End", (_index, last) => last],
]);

function handleSettingsSectionKeyDown(event: ReactKeyboardEvent<HTMLElement>) {
  const move = sectionMoves.get(event.key);
  const usesModifier = event.altKey || event.ctrlKey || event.metaKey;
  if (!move || event.defaultPrevented || usesModifier) return;
  if (!(event.target instanceof HTMLElement) || !event.target.matches(sectionSelector)) return;
  const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(sectionSelector));
  const target = items[move(items.indexOf(event.target), items.length - 1)];
  if (!target) return;
  event.preventDefault();
  target.scrollIntoView({ block: "nearest" });
  target.focus({ preventScroll: true });
}

const typingTargets = "input, textarea, [contenteditable='true']";
const openPopups = "[role='dialog'], [role='menu'], [role='listbox']";

function isSearchShortcut(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing) return false;
  const target = event.target instanceof HTMLElement ? event.target : null;
  if (target?.closest(openPopups)) return false;
  const isFind = event.key === "f" && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey;
  const isSlash = event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey;
  return isFind || (isSlash && !target?.matches(typingTargets));
}

function PageIcon({ page }: { page: SettingsPageId }) {
  const Icon = settingsPages[page].icon;
  return <Icon />;
}

function PageNavGroup({ group, labelId }: { group: SettingsNavGroup; labelId: string }) {
  const { actions, state } = useSettingsPrototype();
  return (
    <fieldset
      className="min-w-0"
      aria-label={group.headingHidden ? group.heading : undefined}
      aria-labelledby={group.headingHidden ? undefined : labelId}
    >
      <SidebarGroup>
        {group.headingHidden ? null : <SidebarGroupLabel id={labelId}>{group.heading}</SidebarGroupLabel>}
        <SidebarGroupContent>
          <SidebarMenu>
            {group.pages.map((page) => (
              <SidebarMenuItem key={page}>
                <SidebarMenuButton
                  data-settings-section={page}
                  aria-current={state.page === page ? "page" : undefined}
                  isActive={state.page === page}
                  onClick={() => actions.openPage(page)}
                >
                  <PageIcon page={page} />
                  <span className="truncate">{settingsPages[page].label}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </fieldset>
  );
}

function PageNav() {
  return (
    <>
      {settingsNavGroups.map((group, index) => (
        <PageNavGroup key={group.heading} group={group} labelId={`settings-nav-group-${index}`} />
      ))}
    </>
  );
}

const searchQueryAtom = Atom.family((_instance: string) => Atom.make(""));

export function SettingsSidebar() {
  const { actions } = useSettingsPrototype();
  const { setOpen } = useSidebar();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useAtom(searchQueryAtom(useId()));
  const results = searchSettings(query);
  const isSearching = query.trim().length > 0;

  useKeyboardEvent(isSearchShortcut, (event) => {
    event.preventDefault();
    setOpen(true);
    searchInputRef.current?.focus();
    searchInputRef.current?.select();
  });

  const openResult = (item: SettingsSearchItem) => {
    setQuery("");
    actions.jumpTo(item.page, item.targetId);
  };
  const clearOnEscape = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== "Escape" || !query || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.stopPropagation();
    setQuery("");
  };

  return (
    <Sidebar collapsible="offcanvas">
      <div className="h-13 min-h-13 shrink-0 [-webkit-app-region:drag]" />
      <SidebarHeader className="py-0">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton render={<Link to={settingsChatRoute} />}>
              <RiArrowLeftLine />
              <span>Back to app</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <Command
        label="Search settings"
        shouldFilter={false}
        loop
        className="h-auto shrink-0"
        onKeyDown={clearOnEscape}
      >
        <CommandInput ref={searchInputRef} value={query} onValueChange={setQuery} placeholder="Search" />
        {isSearching ? (
          <CommandList label="Settings search results">
            <CommandEmpty>No settings found</CommandEmpty>
            <CommandGroup value="settings">
              {results.map((item) => (
                <CommandItem key={item.id} value={item.id} onSelect={() => openResult(item)}>
                  <PageIcon page={item.page} />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">{item.title}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {searchResultBreadcrumb(item)}
                    </span>
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        ) : null}
      </Command>
      {isSearching ? null : (
        <nav aria-label="Settings sections" className="flex min-h-0 flex-1 flex-col">
          <SidebarContent onKeyDown={handleSettingsSectionKeyDown}>
            <PageNav />
          </SidebarContent>
        </nav>
      )}
    </Sidebar>
  );
}
