// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { Input } from "@cogwork/ui/components/input";
import { Kbd } from "@cogwork/ui/components/kbd";
import {
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@cogwork/ui/components/sidebar";
import { cn } from "@cogwork/ui/lib/utils";
import { useKeyboardEvent } from "@react-hookz/web";
import { RiCloseLine, RiSearchLine } from "@remixicon/react";
import { type KeyboardEvent as ReactKeyboardEvent, useRef, useState } from "react";

import { useSettingsPrototype } from "./settings-prototype-context";
import type { SettingsPageId } from "./settings-prototype-definitions";
import { settingsNavGroups, settingsPages } from "./settings-prototype-pages";
import { NavProblemCount, NavProblemsEntry, SidebarFileProblems } from "./settings-prototype-problems";
import { searchResultBreadcrumb, searchSettings, type SettingsSearchItem } from "./settings-prototype-search";

const sectionSelector = "[data-settings-section]";

const sectionMoves: Readonly<Record<string, (index: number, last: number) => number>> = {
  ArrowDown: (index, last) => Math.min(index + 1, last),
  ArrowUp: (index) => Math.max(index - 1, 0),
  Home: () => 0,
  End: (_index, last) => last,
};

function handleSettingsSectionKeyDown(event: ReactKeyboardEvent<HTMLElement>) {
  const move = sectionMoves[event.key];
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

function scrollResultIntoView(row: HTMLElement | null) {
  row?.scrollIntoView({ block: "nearest" });
}

function PageIcon({ page }: { page: SettingsPageId }) {
  const Icon = settingsPages[page].icon;
  return <Icon className="size-4 shrink-0 text-muted-foreground" />;
}

function PageNav() {
  const { actions, state } = useSettingsPrototype();
  return (
    <div className="flex flex-col gap-4">
      <NavProblemsEntry />
      <div onKeyDown={handleSettingsSectionKeyDown} className="flex flex-col gap-4">
        {settingsNavGroups.map((group, index) => (
          <div key={group.heading} className="flex flex-col gap-1">
            <h3
              id={`settings-nav-group-${index}`}
              className={cn(
                "px-2 text-xs font-medium text-muted-foreground/80",
                group.headingHidden && "sr-only",
              )}
            >
              {group.heading}
            </h3>
            <div role="group" aria-labelledby={`settings-nav-group-${index}`}>
              <SidebarMenu>
                {group.pages.map((page) => {
                  const isActive = !state.showsProblemsPage && state.page === page;
                  const Icon = settingsPages[page].icon;
                  return (
                    <SidebarMenuItem key={page}>
                      <SidebarMenuButton
                        data-settings-section={page}
                        aria-current={isActive ? "page" : undefined}
                        isActive={isActive}
                        onClick={() => actions.openPage(page)}
                      >
                        <Icon />
                        <span className="truncate">{settingsPages[page].label}</span>
                        <NavProblemCount page={page} />
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SettingsSidebarNav() {
  const { actions } = useSettingsPrototype();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeResultIndex, setActiveResultIndex] = useState(0);
  const [scrollActiveResult, setScrollActiveResult] = useState(true);
  const results = searchSettings(query);
  const isSearching = query.trim().length > 0;
  const hasResults = results.length > 0;
  const maxResultIndex = Math.max(results.length - 1, 0);
  if (activeResultIndex > maxResultIndex) {
    setScrollActiveResult(true);
    setActiveResultIndex(maxResultIndex);
  }

  useKeyboardEvent(isSearchShortcut, (event) => {
    event.preventDefault();
    searchInputRef.current?.focus();
    searchInputRef.current?.select();
  });

  const resultRefAt = (index: number) =>
    scrollActiveResult && index === activeResultIndex ? scrollResultIntoView : undefined;
  const highlightResult = (index: number) => {
    setScrollActiveResult(true);
    setActiveResultIndex(index);
  };
  const clearSearch = () => {
    setQuery("");
    highlightResult(0);
  };
  const openResult = (item: SettingsSearchItem) => {
    clearSearch();
    actions.jumpTo(item.page, item.targetId);
  };
  const searchKeys: Readonly<Record<string, () => void>> = {
    ArrowDown: () => highlightResult((activeResultIndex + 1) % results.length),
    ArrowUp: () => highlightResult((activeResultIndex - 1 + results.length) % results.length),
    Enter: () => openResult(results[activeResultIndex]),
  };
  const handleSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape" && query) {
      event.preventDefault();
      event.stopPropagation();
      clearSearch();
      return;
    }
    const act = searchKeys[event.key];
    if (!act || results.length === 0) return;
    event.preventDefault();
    act();
  };

  return (
    <nav
      aria-label="Settings sections"
      className="flex w-60 shrink-0 flex-col border-e bg-sidebar text-sidebar-foreground"
    >
      <SidebarContent className="overflow-x-hidden">
        <SidebarGroup>
          <div className="flex flex-col gap-2">
            <div className="flex h-8 items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground">
              <RiSearchLine className="size-4 shrink-0 text-muted-foreground/80" />
              <Input
                ref={searchInputRef}
                variant="ghost"
                type="text"
                value={query}
                onChange={(event) => {
                  setQuery(event.currentTarget.value);
                  highlightResult(0);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search"
                aria-label="Search settings"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={isSearching && hasResults}
                aria-controls={isSearching && hasResults ? "settings-search-results" : undefined}
                aria-activedescendant={
                  isSearching && hasResults
                    ? `settings-search-result-${results[activeResultIndex]?.id}`
                    : undefined
                }
                className="h-auto min-w-0 flex-1 px-0 text-sm hover:bg-transparent focus-visible:bg-transparent"
              />
              {isSearching ? (
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  className="size-5 shrink-0 text-muted-foreground"
                  aria-label="Clear settings search"
                  onClick={() => {
                    clearSearch();
                    searchInputRef.current?.focus();
                  }}
                >
                  <RiCloseLine className="size-3" />
                </Button>
              ) : (
                <Kbd>/</Kbd>
              )}
            </div>
            {isSearching && !hasResults ? (
              <p role="status" className="px-2 py-6 text-center text-xs text-muted-foreground">
                No settings found
              </p>
            ) : null}
            {isSearching ? (
              <SidebarMenu
                id={hasResults ? "settings-search-results" : undefined}
                role={hasResults ? "listbox" : undefined}
                aria-label={hasResults ? "Settings search results" : undefined}
              >
                {results.map((item, index) => (
                  <SidebarMenuItem
                    key={item.id}
                    role="presentation"
                    ref={resultRefAt(index)}
                  >
                    <SidebarMenuButton
                      id={`settings-search-result-${item.id}`}
                      role="option"
                      aria-selected={index === activeResultIndex}
                      tabIndex={-1}
                      size="sm"
                      isActive={index === activeResultIndex}
                      className="h-auto min-h-10"
                      onMouseMove={() => {
                        setScrollActiveResult(false);
                        setActiveResultIndex(index);
                      }}
                      onClick={() => openResult(item)}
                    >
                      <PageIcon page={item.page} />
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-sm font-medium text-sidebar-foreground">
                          {item.title}
                        </span>
                        <span className="truncate text-[0.6875rem] text-muted-foreground/75">
                          {searchResultBreadcrumb(item)}
                        </span>
                      </span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            ) : (
              <PageNav />
            )}
          </div>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarFileProblems />
      </SidebarFooter>
    </nav>
  );
}
