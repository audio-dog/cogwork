// PROTOTYPE — throwaway (#1739).
import type { SettingDefinition } from "./settings-prototype-definitions";
import type { SettingsSectionLayout } from "./settings-prototype-pages";

export interface KeybindingRule {
  readonly key: string;
  readonly command: string;
  readonly when?: string;
}

export const keybindingsFileName = "keybindings.jsonc";

const jumpNumbers = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const threadJumpCommands = jumpNumbers.map((n) => `thread.jump.${n}`);
const modelPickerJumpCommands = jumpNumbers.map((n) => `modelPicker.jump.${n}`);

const commandLabels = {
  "workspace.focusNext": "Focus Next Workspace Area",
  "workspace.focusPrevious": "Focus Previous Workspace Area",
  "composer.sendAlternate": "Composer: Opposite Queue or Steer Action",
  "composer.sendBackground": "Composer: Start in Background",
  "composer.sendAndNewThread": "Composer: Send and Start New Thread",
  "composer.sendAndNextThread": "Composer: Send and Go to Next Thread",
  "thread.steerQueuedMessage": "Queue: Send First Queued Message",
  "thread.editQueuedMessage": "Queue: Edit Last Queued Message",
  "thread.copyReference": "Pull Request: Copy Link or Thread",
  "sidebar.toggle": "Sidebar: Toggle",
  "navigation.back": "Navigation: Back",
  "navigation.forward": "Navigation: Forward",
  "terminal.toggle": "Terminal: Toggle",
  "terminal.split": "Terminal: Split",
  "terminal.splitVertical": "Terminal: Split Vertical",
  "terminal.new": "Terminal: New",
  "terminal.close": "Terminal: Close",
  "terminal.previous": "Terminal: Previous",
  "terminal.next": "Terminal: Next",
  "rightPanel.toggle": "Right Panel: Toggle",
  "rightPanel.new": "Right Panel: New",
  "threadPanel.toggle": "Thread Panel: Toggle",
  "rightPanel.toggleMaximized": "Right Panel: Toggle Maximized",
  "rightPanel.close": "Right Panel: Close",
  "diff.toggle": "Diff: Toggle",
  "commandPalette.toggle": "Command Palette: Toggle",
  "filePicker.toggle": "File Picker: Toggle",
  "projectSearch.toggle": "Project Search: Toggle",
  "usage.open": "Usage: Toggle",
  "usage.cost": "Usage: Cost",
  "usage.tokens": "Usage: Tokens",
  "usage.limits": "Usage: Limits",
  "usage.period.day": "Usage: Period: Past 24h",
  "usage.period.week": "Usage: Period: 7 days",
  "usage.period.month": "Usage: Period: 30 days",
  "usage.period.quarter": "Usage: Period: 90 days",
  "theme.select": "Theme: Select",
  "appearance.cycle": "Appearance: Cycle",
  "themeEditor.toggle": "Theme Editor: Toggle",
  "composer.effort": "Composer: Effort",
  "composer.increaseEffort": "Composer: Increase Effort",
  "composer.decreaseEffort": "Composer: Decrease Effort",
  "composer.mode": "Composer: Mode",
  "composer.workspace": "Composer: Workspace",
  "composer.previousWorktree": "Composer: Previous Worktree",
  "composer.branch": "Composer: Branch",
  "chat.new": "Chat: New",
  "chat.newLocal": "Chat: New Local",
  "chat.newWithoutProject": "Chat: New Without Project",
  "chat.find": "Chat: Find",
  "editor.openFavorite": "Editor: Open Favorite",
  "modelPicker.toggle": "Model Picker: Toggle",
  "modelPicker.previousProvider": "Model Picker: Previous Provider",
  "modelPicker.nextProvider": "Model Picker: Next Provider",
  "thread.stop": "Thread: Stop",
  "thread.previous": "Thread: Previous",
  "thread.next": "Thread: Next",
  "thread.settle": "Thread: Settle",
  "thread.pin": "Thread: Pin",
  "thread.regenerateTitle": "Thread: Regenerate Title",
  "thread.undo": "Thread: Undo",
  "view.reopenClosed": "Reopen Closed Tab",
};

const commandLabelByCommand = new Map(Object.entries(commandLabels));

export const projectActionCommands = ["script.dev.run", "script.test.run"];

export const staticKeybindingCommands: ReadonlyArray<string> = [
  ...commandLabelByCommand.keys(),
  ...threadJumpCommands,
  ...modelPickerJumpCommands,
];

export const usageCommandOrder: ReadonlyArray<string> = [
  "usage.open",
  "usage.cost",
  "usage.tokens",
  "usage.limits",
  "usage.period.day",
  "usage.period.week",
  "usage.period.month",
  "usage.period.quarter",
];

const titleCaseCommandSegment = (segment: string) =>
  segment
    .replaceAll(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[-_\s]+/)
    .filter((part) => part.length > 0)
    .map((part) => part.slice(0, 1).toUpperCase() + part.slice(1))
    .join(" ");

const patternLabels: ReadonlyArray<{
  readonly matches: (command: string) => boolean;
  readonly label: (command: string) => string;
}> = [
  {
    matches: (command) => command.startsWith("thread.jump."),
    label: (command) => `Thread: Jump: ${command.slice("thread.jump.".length)}`,
  },
  {
    matches: (command) => command.startsWith("modelPicker.jump."),
    label: (command) => `Model Picker: Jump: ${command.slice("modelPicker.jump.".length)}`,
  },
  {
    matches: (command) => command.startsWith("script.") && command.endsWith(".run"),
    label: (command) =>
      `Run Script: ${titleCaseCommandSegment(command.slice("script.".length, -".run".length))}`,
  },
];

export const commandLabel = (command: string) =>
  commandLabelByCommand.get(command) ??
  patternLabels.find((pattern) => pattern.matches(command))?.label(command) ??
  command.split(".").map(titleCaseCommandSegment).join(": ");

const steerWhenOutsideTerminal =
  "!terminalFocus && (!editableFocus || composerFocus) && (isMac || !composerFocus || composerEmpty)";

export const defaultKeybindings: ReadonlyArray<KeybindingRule> = [
  { key: "Mod+B", command: "sidebar.toggle" },
  { key: "F6", command: "workspace.focusNext" },
  { key: "Shift+F6", command: "workspace.focusPrevious" },
  { key: "Mod+F6", command: "workspace.focusNext" },
  { key: "Mod+Shift+F6", command: "workspace.focusPrevious" },
  { key: "Mod+[", command: "navigation.back", when: "!terminalFocus" },
  { key: "Mod+]", command: "navigation.forward", when: "!terminalFocus" },
  { key: "Mod+J", command: "terminal.toggle" },
  { key: "Mod+Alt+B", command: "rightPanel.toggle" },
  { key: "Mod+Alt+E", command: "rightPanel.toggleMaximized" },
  { key: "Mod+Shift+B", command: "threadPanel.toggle", when: "!terminalFocus" },
  { key: "Mod+T", command: "rightPanel.new", when: "rightPanelOpen && !terminalFocus" },
  { key: "Mod+D", command: "terminal.split", when: "terminalFocus" },
  { key: "Mod+Shift+D", command: "terminal.splitVertical", when: "terminalFocus" },
  { key: "Mod+N", command: "terminal.new", when: "terminalFocus" },
  { key: "Mod+W", command: "terminal.close", when: "terminalFocus" },
  { key: "Control+Alt+[", command: "terminal.previous", when: "terminalFocus && !isMac" },
  { key: "Control+Alt+]", command: "terminal.next", when: "terminalFocus && !isMac" },
  { key: "Mod+W", command: "rightPanel.close", when: "!terminalFocus" },
  { key: "Mod+Shift+T", command: "view.reopenClosed" },
  { key: "Mod+D", command: "diff.toggle", when: "!terminalFocus" },
  { key: "Mod+K", command: "commandPalette.toggle", when: "!terminalFocus" },
  { key: "Mod+P", command: "filePicker.toggle", when: "!terminalFocus" },
  { key: "Mod+Shift+F", command: "projectSearch.toggle", when: "!terminalFocus" },
  { key: "Mod+U", command: "usage.open", when: "!terminalFocus" },
  { key: "Mod+Alt+A", command: "theme.select", when: "!terminalFocus" },
  { key: "Mod+Alt+Shift+A", command: "appearance.cycle", when: "!terminalFocus" },
  { key: "Mod+Alt+Shift+T", command: "themeEditor.toggle" },
  { key: "Mod+Shift+Enter", command: "thread.steerQueuedMessage", when: "!terminalFocus" },
  { key: "Alt+ArrowUp", command: "thread.editQueuedMessage", when: "composerFocus" },
  { key: "Mod+Enter", command: "composer.sendAlternate", when: "composerFocus && turnRunning" },
  { key: "Mod+Enter", command: "composer.sendBackground", when: "composerFocus && draftThreadRoute" },
  { key: "Mod+Alt+Enter", command: "composer.sendBackground", when: "composerFocus && draftThreadRoute" },
  { key: "Mod+Alt+Enter", command: "composer.sendAndNewThread", when: "composerFocus && !draftThreadRoute" },
  {
    key: "Mod+Enter",
    command: "composer.sendAndNextThread",
    when: "composerFocus && !draftThreadRoute && !turnRunning",
  },
  { key: "Control+Enter", command: "thread.steerQueuedMessage", when: steerWhenOutsideTerminal },
  { key: "Mod+N", command: "chat.new", when: "!terminalFocus" },
  { key: "Mod+Shift+O", command: "chat.new", when: "!terminalFocus" },
  { key: "Mod+Shift+N", command: "chat.newLocal", when: "!terminalFocus" },
  { key: "Mod+Alt+N", command: "chat.newWithoutProject", when: "!terminalFocus" },
  { key: "Mod+F", command: "chat.find", when: "!terminalFocus && !previewFocus" },
  { key: "Mod+Shift+M", command: "modelPicker.toggle", when: "!terminalFocus" },
  { key: "Mod+Shift+E", command: "composer.effort", when: "!terminalFocus" },
  { key: "Mod+Shift+A", command: "composer.mode", when: "!terminalFocus" },
  { key: "Mod+Shift+X", command: "composer.workspace", when: "!terminalFocus" },
  { key: "Mod+Shift+G", command: "composer.branch", when: "!terminalFocus" },
  { key: "Mod+Shift+L", command: "composer.previousWorktree", when: "!terminalFocus" },
  { key: "Mod+Shift+ArrowUp", command: "modelPicker.previousProvider", when: "modelPickerOpen" },
  { key: "Mod+Shift+ArrowDown", command: "modelPicker.nextProvider", when: "modelPickerOpen" },
  { key: "Mod+O", command: "editor.openFavorite" },
  { key: "Mod+{", command: "thread.previous" },
  { key: "Mod+}", command: "thread.next" },
  { key: "Meta+{", command: "terminal.previous", when: "terminalFocus && isMac" },
  { key: "Meta+}", command: "terminal.next", when: "terminalFocus && isMac" },
  { key: "Mod+Shift+C", command: "thread.copyReference", when: "!terminalFocus" },
  { key: "Mod+Shift+S", command: "thread.settle", when: "!terminalFocus" },
  { key: "Mod+Shift+P", command: "thread.pin", when: "!terminalFocus" },
  { key: "Mod+Z", command: "thread.undo", when: "!terminalFocus && !editableFocus" },
  ...threadJumpCommands.map((command, index) => ({
    key: `Mod+${index + 1}`,
    command,
    when: "!modelPickerOpen && isDesktop",
  })),
  ...modelPickerJumpCommands.map((command, index) => ({
    key: `Mod+${index + 1}`,
    command,
    when: "modelPickerOpen && isDesktop",
  })),
  { key: "C", command: "usage.cost", when: "usagePageOpen" },
  { key: "T", command: "usage.tokens", when: "usagePageOpen" },
  { key: "L", command: "usage.limits", when: "usagePageOpen" },
  { key: "Mod+Shift+1", command: "usage.period.day", when: "usagePageOpen" },
  { key: "Mod+Shift+2", command: "usage.period.week", when: "usagePageOpen" },
  { key: "Mod+Shift+3", command: "usage.period.month", when: "usagePageOpen" },
  { key: "Mod+Shift+4", command: "usage.period.quarter", when: "usagePageOpen" },
];

export const initialPersonKeybindingRules: ReadonlyArray<KeybindingRule> = [
  { key: "Mod+Shift+R", command: "script.dev.run" },
  { key: "Mod+Alt+T", command: "script.test.run" },
];

export const coreWhenVariables = [
  "terminalFocus",
  "terminalOpen",
  "composerEmpty",
  "isDesktop",
  "true",
  "false",
];

const keybindingGroups: ReadonlyArray<{
  readonly id: string;
  readonly title: string;
  readonly prefixes: ReadonlyArray<string>;
}> = [
  {
    id: "navigation",
    title: "Navigation",
    prefixes: [
      "navigation",
      "sidebar",
      "rightPanel",
      "commandPalette",
      "filePicker",
      "projectSearch",
      "editor",
    ],
  },
  { id: "threads", title: "Threads", prefixes: ["thread", "chat", "pullRequest"] },
  { id: "composer", title: "Composer", prefixes: ["composer", "modelPicker"] },
  { id: "terminal", title: "Terminal", prefixes: ["terminal"] },
  { id: "preview", title: "Preview & diff", prefixes: ["preview", "diff"] },
  { id: "appearance", title: "Appearance", prefixes: ["theme", "appearance", "themeEditor"] },
  { id: "scripts", title: "Project scripts", prefixes: ["script"] },
];

const otherKeybindingGroup = { id: "other", title: "Other", prefixes: [] };

export const allKeybindingGroups = [...keybindingGroups, otherKeybindingGroup];

export const keybindingGroupFor = (command: string) => {
  const prefix = command.split(".")[0] ?? "";
  return keybindingGroups.find((group) => group.prefixes.includes(prefix)) ?? otherKeybindingGroup;
};

export const keybindingSectionId = (groupId: string) => `keybindings-${groupId}`;
export const keybindingSearchAnchorId = (command: string) => `keybinding-${command}`;

const defaultKeysOf = (command: string) =>
  defaultKeybindings.flatMap((rule) => (rule.command === command ? [rule.key] : [])).join(" ");

export const keybindingsSections: ReadonlyArray<SettingsSectionLayout> = allKeybindingGroups.map((group) => ({
  id: keybindingSectionId(group.id),
  title: group.title,
  customTargets: [...staticKeybindingCommands, ...projectActionCommands].flatMap((command) =>
    keybindingGroupFor(command).id === group.id
      ? [
          {
            id: keybindingSearchAnchorId(command),
            title: commandLabel(command),
            searchTerms: `${command} ${defaultKeysOf(command)}`,
          },
        ]
      : [],
  ),
}));

export const keybindingsDefinitions: ReadonlyArray<SettingDefinition> = [];
