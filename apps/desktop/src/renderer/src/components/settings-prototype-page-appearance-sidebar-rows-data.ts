// PROTOTYPE — throwaway (#1739).
import { createContext, use } from "react";

export const sidebarRowLines = ["top", "middle", "bottom", "hidden"] as const;
export type SidebarRowLine = (typeof sidebarRowLines)[number];

export const sidebarRowLineLabels: Readonly<Record<SidebarRowLine, string>> = {
  top: "Top",
  middle: "Middle",
  bottom: "Bottom",
  hidden: "Hidden",
};

export type SidebarRowItemId =
  | "title"
  | "projectIcon"
  | "projectName"
  | "branch"
  | "terminals"
  | "pullRequest"
  | "issues"
  | "harness"
  | "subagents"
  | "time"
  | "spacer";

export const sidebarRowItemLabels: Readonly<Record<SidebarRowItemId, string>> = {
  title: "Thread title",
  projectIcon: "Project icon",
  projectName: "Project name",
  branch: "Branch and worktree",
  terminals: "Running terminals",
  pullRequest: "Pull request",
  issues: "Linked issues",
  harness: "Harness",
  subagents: "Running subagents",
  time: "Time and status",
  spacer: "Spacer",
};

export type SidebarRowItemForm = "wide" | "compact" | "truncate" | "wrap";

export const sidebarRowItemForms: Readonly<
  Partial<Record<SidebarRowItemId, ReadonlyArray<SidebarRowItemForm>>>
> = {
  branch: ["wide", "compact"],
  title: ["truncate", "wrap"],
};

export const sidebarRowFormLabels: Readonly<Record<SidebarRowItemForm, string>> = {
  compact: "Icon only",
  wide: "Icon and name",
  truncate: "One line",
  wrap: "Wrap to two lines",
};

export interface SidebarRowToken {
  readonly key: string;
  readonly id: SidebarRowItemId;
  readonly form: SidebarRowItemForm | null;
}

export interface SidebarRowLayout {
  readonly lines: Readonly<Record<SidebarRowLine, ReadonlyArray<SidebarRowToken>>>;
  readonly sameHeight: boolean;
}

const token = (id: SidebarRowItemId, key: string = id): SidebarRowToken => ({
  key,
  id,
  form: sidebarRowItemForms[id]?.[0] ?? null,
});

export const defaultSidebarRowLayout: SidebarRowLayout = {
  lines: {
    top: [token("projectIcon"), token("projectName"), token("spacer", "spacer-0"), token("time")],
    middle: [token("title")],
    bottom: [
      token("spacer", "spacer-1"),
      token("terminals"),
      token("subagents"),
      token("pullRequest"),
      token("issues"),
      token("harness"),
    ],
    hidden: [token("branch")],
  },
  sameHeight: false,
};

const serializeLayout = (layout: SidebarRowLayout) =>
  [
    ...sidebarRowLines.map((line) =>
      layout.lines[line].map((entry) => `${entry.id}:${entry.form}`).join(","),
    ),
    layout.sameHeight,
  ].join("|");

const defaultSerialized = serializeLayout(defaultSidebarRowLayout);

export const isDefaultSidebarRowLayout = (layout: SidebarRowLayout) =>
  serializeLayout(layout) === defaultSerialized;

const allTokens = (layout: SidebarRowLayout) => sidebarRowLines.flatMap((line) => layout.lines[line]);

export function findSidebarRowToken(layout: SidebarRowLayout, key: string) {
  const line = sidebarRowLines.find((candidate) =>
    layout.lines[candidate].some((entry) => entry.key === key),
  );
  if (!line) return null;
  const index = layout.lines[line].findIndex((entry) => entry.key === key);
  const found = layout.lines[line][index];
  return found ? { line, index, token: found } : null;
}

const mapLines = (
  layout: SidebarRowLayout,
  change: (tokens: ReadonlyArray<SidebarRowToken>, line: SidebarRowLine) => ReadonlyArray<SidebarRowToken>,
): SidebarRowLayout => ({
  ...layout,
  lines: {
    top: change(layout.lines.top, "top"),
    middle: change(layout.lines.middle, "middle"),
    bottom: change(layout.lines.bottom, "bottom"),
    hidden: change(layout.lines.hidden, "hidden"),
  },
});

export const canPlaceSidebarRowItem = (id: SidebarRowItemId, line: SidebarRowLine) =>
  !(id === "title" && line === "hidden");

export function moveSidebarRowToken(
  layout: SidebarRowLayout,
  key: string,
  targetLine: SidebarRowLine,
  targetIndex: number,
) {
  const found = findSidebarRowToken(layout, key);
  if (!found || !canPlaceSidebarRowItem(found.token.id, targetLine)) return layout;
  const dropsSpacer = found.token.id === "spacer" && targetLine === "hidden";
  const receivesToken = (line: SidebarRowLine) => line === targetLine && !dropsSpacer;
  const withoutToken = (tokens: ReadonlyArray<SidebarRowToken>) =>
    tokens.filter((entry) => entry.key !== key);
  return mapLines(layout, (tokens, line) =>
    receivesToken(line) ? withoutToken(tokens).toSpliced(targetIndex, 0, found.token) : withoutToken(tokens),
  );
}

export function addSidebarRowSpacer(layout: SidebarRowLayout) {
  const usedNumbers = allTokens(layout)
    .filter((entry) => entry.id === "spacer")
    .map((entry) => Number(entry.key.replace("spacer-", "")));
  const spacer = token("spacer", `spacer-${Math.max(-1, ...usedNumbers) + 1}`);
  return mapLines(layout, (tokens, line) => (line === "bottom" ? [...tokens, spacer] : tokens));
}

export const setSidebarRowTokenForm = (layout: SidebarRowLayout, key: string, form: SidebarRowItemForm) =>
  mapLines(layout, (tokens) => tokens.map((entry) => (entry.key === key ? { ...entry, form } : entry)));

export interface SidebarRowLayoutContextValue {
  readonly state: { readonly layout: SidebarRowLayout; readonly draggingKey: string | null };
  readonly actions: {
    readonly change: (layout: SidebarRowLayout) => void;
    readonly setDraggingKey: (key: string | null) => void;
  };
}

export const SidebarRowLayoutContext = createContext<SidebarRowLayoutContextValue | null>(null);

export function useSidebarRowLayout() {
  const value = use(SidebarRowLayoutContext);
  if (!value) throw new Error("useSidebarRowLayout needs a SidebarRowLayoutContext");
  return value;
}

export interface SampleThread {
  readonly id: string;
  readonly title: string;
  readonly project: string;
  readonly time: string;
  readonly branch?: string;
  readonly terminals?: number;
  readonly subagents?: number;
  readonly pullRequest?: string;
  readonly issue?: string;
  readonly harness?: string;
}

export const sampleThreads: ReadonlyArray<SampleThread> = [
  {
    id: "sample-1",
    title: "Fix the flaky reconnect test and tighten the retry backoff",
    project: "cogwork",
    time: "Working",
    branch: "fix/reconnect-flake",
    terminals: 1,
    subagents: 2,
    pullRequest: "#412",
    issue: "#398",
    harness: "Claude Code",
  },
  { id: "sample-2", title: "Rename the settings sections", project: "docs", time: "2m" },
  {
    id: "sample-3",
    title: "Add keyboard shortcuts to the diff panel",
    project: "cogwork",
    time: "Done",
    branch: "feat/diff-shortcuts",
    pullRequest: "#407",
    harness: "Codex",
  },
  {
    id: "sample-4",
    title: "Investigate slow startup on large repositories",
    project: "engine",
    time: "1h",
    branch: "perf/startup",
    terminals: 2,
    harness: "Claude Code",
  },
];
