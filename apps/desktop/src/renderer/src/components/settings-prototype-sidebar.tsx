// PROTOTYPE — throwaway (#1739).
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@cogwork/ui/components/input-group";
import { Kbd } from "@cogwork/ui/components/kbd";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@cogwork/ui/components/sidebar";
import { useKeyboardEvent } from "@react-hookz/web";
import { RiArrowLeftLine, RiCloseLine, RiSearchLine } from "@remixicon/react";
import { Link } from "@tanstack/react-router";
import { type KeyboardEvent as ReactKeyboardEvent, useRef, useState } from "react";

import { useSettingsPrototype } from "./settings-prototype-context";
import { type SettingsNavGroup, settingsNavGroups, settingsPages } from "./settings-prototype-pages";
import { NavProblemCount, NavProblemsEntry, SidebarFileProblems } from "./settings-prototype-problems";
import { searchResultBreadcrumb, searchSettings, type SettingsSearchItem } from "./settings-prototype-search";

export const settingsChatRoute = "/layout-prototype";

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

function PageNavGroup({ group, labelId }: { group: SettingsNavGroup; labelId: string }) {
  const { actions, state } = useSettingsPrototype();
  return (
    <SidebarGroup
      role="group"
      aria-label={group.headingHidden ? group.heading : undefined}
      aria-labelledby={group.headingHidden ? undefined : labelId}
    >
      {group.headingHidden ? null : <SidebarGroupLabel id={labelId}>{group.heading}</SidebarGroupLabel>}
      <SidebarGroupContent>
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
                </SidebarMenuButton>
                <NavProblemCount page={page} />
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

function PageNav() {
  return (
    <>
      <NavProblemsEntry />
      {settingsNavGroups.map((group, index) => (
        <PageNavGroup key={group.heading} group={group} labelId={`settings-nav-group-${index}`} />
      ))}
    </>
  );
}

function SearchResultIcon({ item }: { item: SettingsSearchItem }) {
  const Icon = settingsPages[item.page].icon;
  return <Icon />;
}

export function SettingsSidebar() {
  const { actions } = useSettingsPrototype();
  const { setOpen } = useSidebar();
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
    setOpen(true);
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
    <Sidebar collapsible="offcanvas">
      <div className="h-13 min-h-13 shrink-0 [-webkit-app-region:drag]" />
      <SidebarHeader className="pt-0">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton render={<Link to={settingsChatRoute} />}>
              <RiArrowLeftLine />
              <span>Back to app</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <InputGroup>
          <InputGroupAddon>
            <RiSearchLine />
          </InputGroupAddon>
          <InputGroupInput
            ref={searchInputRef}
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
          />
          <InputGroupAddon align="inline-end">
            {isSearching ? (
              <InputGroupButton
                size="icon-xs"
                aria-label="Clear settings search"
                onClick={() => {
                  clearSearch();
                  searchInputRef.current?.focus();
                }}
              >
                <RiCloseLine />
              </InputGroupButton>
            ) : (
              <Kbd>/</Kbd>
            )}
          </InputGroupAddon>
        </InputGroup>
      </SidebarHeader>
      <nav aria-label="Settings sections" className="flex min-h-0 flex-1 flex-col">
        <SidebarContent onKeyDown={handleSettingsSectionKeyDown}>
          {isSearching ? (
            <SidebarGroup>
              <SidebarGroupContent>
                {hasResults ? null : (
                  <p role="status" className="px-2 py-6 text-center text-xs text-muted-foreground">
                    No settings found
                  </p>
                )}
                <SidebarMenu
                  id={hasResults ? "settings-search-results" : undefined}
                  role={hasResults ? "listbox" : undefined}
                  aria-label={hasResults ? "Settings search results" : undefined}
                >
                  {results.map((item, index) => (
                    <SidebarMenuItem key={item.id} role="presentation" ref={resultRefAt(index)}>
                      <SidebarMenuButton
                        id={`settings-search-result-${item.id}`}
                        role="option"
                        aria-selected={index === activeResultIndex}
                        tabIndex={-1}
                        size="lg"
                        isActive={index === activeResultIndex}
                        onMouseMove={() => {
                          setScrollActiveResult(false);
                          setActiveResultIndex(index);
                        }}
                        onClick={() => openResult(item)}
                      >
                        <SearchResultIcon item={item} />
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate font-medium">{item.title}</span>
                          <span className="truncate text-xs text-muted-foreground">
                            {searchResultBreadcrumb(item)}
                          </span>
                        </span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ) : (
            <PageNav />
          )}
        </SidebarContent>
      </nav>
      <SidebarFooter>
        <SidebarFileProblems />
      </SidebarFooter>
    </Sidebar>
  );
}
