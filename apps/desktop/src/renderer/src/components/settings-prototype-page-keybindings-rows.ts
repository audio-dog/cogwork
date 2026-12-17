// PROTOTYPE — throwaway (#1739).
import {
  commandLabel,
  coreWhenVariables,
  defaultKeybindings,
  type KeybindingRule,
  projectActionCommands,
  staticKeybindingCommands,
  usageCommandOrder,
} from "./settings-prototype-page-keybindings-data";
import {
  formatShortcutLabel,
  type KeybindingShortcut,
  parseKeybindingShortcut,
  shortcutConflictKey,
} from "./settings-prototype-page-keybindings-keys";
import {
  normalizeWhen,
  parseKeybindingWhenExpression,
  whenIdentifiers,
} from "./settings-prototype-page-keybindings-when";

export type KeybindingSource = "Default" | "Custom" | "Project";

export interface KeybindingRow {
  readonly id: string;
  readonly command: string;
  readonly key: string;
  readonly when: string;
  readonly source: KeybindingSource;
  readonly isUnassigned: boolean;
  readonly defaultKey: string | null;
  readonly defaultWhen: string;
  readonly shortcut: KeybindingShortcut | null;
  readonly ruleIndex: number | null;
}

interface Binding {
  readonly command: string;
  readonly key: string;
  readonly when: string;
}

const storedKeyTokens: Readonly<Record<string, string>> = { " ": "space", escape: "esc" };

const shortcutToKeybindingInput = (shortcut: KeybindingShortcut) =>
  [
    ...[
      { pressed: shortcut.modKey, token: "mod" },
      { pressed: shortcut.metaKey, token: "meta" },
      { pressed: shortcut.ctrlKey, token: "ctrl" },
      { pressed: shortcut.altKey, token: "alt" },
      { pressed: shortcut.shiftKey, token: "shift" },
    ]
      .filter((modifier) => modifier.pressed)
      .map((modifier) => modifier.token),
    storedKeyTokens[shortcut.key] ?? shortcut.key,
  ].join("+");

const canonicalKey = (key: string) => {
  const shortcut = parseKeybindingShortcut(key);
  return shortcut ? shortcutToKeybindingInput(shortcut) : key.trim().toLowerCase();
};

const bindingOf = (rule: KeybindingRule): Binding => ({
  command: rule.command,
  key: canonicalKey(rule.key),
  when: normalizeWhen(rule.when),
});

const defaultBindings = defaultKeybindings.map(bindingOf);

const hasSameKey = (left: Binding, right: Binding) => left.command === right.command && left.key === right.key;
const isSameBinding = (left: Binding, right: Binding) => hasSameKey(left, right) && left.when === right.when;

const removedDefaultOf = (binding: Binding) =>
  binding.when === "false" ? defaultBindings.find((entry) => hasSameKey(entry, binding)) : undefined;

const rowId = (binding: Binding) => `${binding.command}\u0000${binding.key}\u0000${binding.when}`;

const sourceOfPersonRule = (command: string): KeybindingSource =>
  command.startsWith("script.") ? "Project" : "Custom";

const compareCommands = (left: string, right: string, text: (command: string) => string) => {
  const leftRank = usageCommandOrder.indexOf(left);
  const rightRank = usageCommandOrder.indexOf(right);
  if (leftRank !== -1 && rightRank !== -1) return leftRank - rightRank;
  const firstUsageCommand = usageCommandOrder[1] ?? "usage.cost";
  return text(leftRank === -1 ? left : firstUsageCommand).localeCompare(
    text(rightRank === -1 ? right : firstUsageCommand),
  );
};

export function buildKeybindingRows(personRules: ReadonlyArray<KeybindingRule>): ReadonlyArray<KeybindingRow> {
  const person = personRules.map((rule, ruleIndex) => ({ binding: bindingOf(rule), ruleIndex }));
  const removals = person.filter((entry) => removedDefaultOf(entry.binding) !== undefined);
  const isRemoved = (entry: Binding) => removals.some((removal) => hasSameKey(removal.binding, entry));
  const isReplaced = (removal: (typeof person)[number]) => {
    const next = person[removal.ruleIndex + 1];
    return (
      next !== undefined &&
      next.binding.command === removal.binding.command &&
      removedDefaultOf(next.binding) === undefined
    );
  };
  const defaultOfCommand = (command: string) =>
    defaultBindings.find((entry) => entry.command === command && isRemoved(entry)) ??
    defaultBindings.find((entry) => entry.command === command);

  const defaultRows = defaultBindings
    .filter((entry) => !isRemoved(entry))
    .map(
      (entry): KeybindingRow => ({
        ...entry,
        id: rowId(entry),
        source: "Default",
        isUnassigned: false,
        defaultKey: entry.key,
        defaultWhen: entry.when,
        shortcut: parseKeybindingShortcut(entry.key),
        ruleIndex: null,
      }),
    );
  const personRows = person
    .filter((entry) => !removals.includes(entry) || !isReplaced(entry))
    .map(({ binding, ruleIndex }): KeybindingRow => {
      const removedDefault = removedDefaultOf(binding);
      const ownDefault = removedDefault ?? defaultOfCommand(binding.command);
      return {
        ...binding,
        id: rowId(binding),
        source: sourceOfPersonRule(binding.command),
        isUnassigned: removedDefault !== undefined,
        defaultKey: ownDefault?.key ?? null,
        defaultWhen: ownDefault?.when ?? "",
        shortcut: parseKeybindingShortcut(binding.key),
        ruleIndex,
      };
    });
  const rowsById = new Map([...defaultRows, ...personRows].map((row) => [row.id, row]));
  return [...rowsById.values()].toSorted(
    (left, right) =>
      compareCommands(left.command, right.command, (command) => command) || left.key.localeCompare(right.key),
  );
}

const ruleOf = (command: string, key: string, when: string): KeybindingRule => ({
  key: key.trim(),
  command,
  ...(when.trim().length > 0 ? { when: when.trim() } : {}),
});

function withoutRulesEqualToDefaults(rules: ReadonlyArray<KeybindingRule>): ReadonlyArray<KeybindingRule> {
  const bindings = rules.map(bindingOf);
  const restoredDefaults = bindings.flatMap(
    (binding) => defaultBindings.find((entry) => isSameBinding(entry, binding)) ?? [],
  );
  const isObsolete = (binding: Binding) => {
    const removedDefault = removedDefaultOf(binding);
    const restores = defaultBindings.some((entry) => isSameBinding(entry, binding));
    return restores || (removedDefault !== undefined && restoredDefaults.includes(removedDefault));
  };
  return rules.filter((_rule, index) => {
    const binding = bindings[index];
    return binding !== undefined && !isObsolete(binding);
  });
}

export const addKeybindingRule = (rules: ReadonlyArray<KeybindingRule>, command: string, key: string, when: string) =>
  withoutRulesEqualToDefaults([...rules, ruleOf(command, key, when)]);

const savedRules: ReadonlyArray<{
  readonly applies: (row: KeybindingRow) => boolean;
  readonly write: (
    rules: ReadonlyArray<KeybindingRule>,
    row: KeybindingRow,
    rule: KeybindingRule,
  ) => ReadonlyArray<KeybindingRule>;
}> = [
  {
    applies: (row) => row.ruleIndex === null,
    write: (rules, row, rule) => [...rules, ruleOf(row.command, row.key, "false"), rule],
  },
  {
    applies: (row) => row.isUnassigned,
    write: (rules, row, rule) => rules.toSpliced((row.ruleIndex ?? 0) + 1, 0, rule),
  },
  {
    applies: () => true,
    write: (rules, row, rule) => rules.with(row.ruleIndex ?? 0, rule),
  },
];

export function saveKeybindingRow(
  rules: ReadonlyArray<KeybindingRule>,
  row: KeybindingRow,
  key: string,
  when: string,
) {
  const rule = ruleOf(row.command, key, when);
  const written = savedRules.find((candidate) => candidate.applies(row))?.write(rules, row, rule) ?? rules;
  return withoutRulesEqualToDefaults(written);
}

export const unassignKeybindingRow = (rules: ReadonlyArray<KeybindingRule>, row: KeybindingRow) =>
  row.source === "Default" ? [...rules, ruleOf(row.command, row.key, "false")] : rules;

export const resetKeybindingRow = (rules: ReadonlyArray<KeybindingRule>, row: KeybindingRow) =>
  rules.filter((rule) => rule.command !== row.command);

export const removeKeybindingRow = (rules: ReadonlyArray<KeybindingRule>, row: KeybindingRow) =>
  rules.filter((_rule, index) => index !== row.ruleIndex);

const conflictsWithWhen = (leftWhen: string, rightWhen: string) => {
  if (leftWhen === "false" || rightWhen === "false") return false;
  const always = (when: string) => when.length === 0 || when === "true";
  return always(leftWhen) || always(rightWhen) || leftWhen === rightWhen;
};

export function keybindingConflictLabels(
  rows: ReadonlyArray<KeybindingRow>,
  input: { readonly rowId: string; readonly key: string; readonly when: string },
): ReadonlyArray<string> {
  const shortcut = parseKeybindingShortcut(input.key);
  if (!shortcut) return [];
  const conflictKey = shortcutConflictKey(shortcut);
  const labels = rows
    .filter(
      (candidate) =>
        candidate.id !== input.rowId &&
        candidate.shortcut !== null &&
        shortcutConflictKey(candidate.shortcut) === conflictKey &&
        conflictsWithWhen(candidate.when, input.when),
    )
    .map((candidate) => commandLabel(candidate.command));
  return [...new Set(labels)].toSorted();
}

const foldSearchText = (text: string) =>
  text
    .normalize("NFD")
    .replaceAll(/\p{M}/gu, "")
    .toLowerCase();

const matchesSearchQuery = (text: string, query: string) => foldSearchText(text).includes(foldSearchText(query.trim()));

export const commandMatchesQuery = (command: string, query: string) =>
  matchesSearchQuery(`${command} ${commandLabel(command)}`, query);

export function filterKeybindingRows(rows: ReadonlyArray<KeybindingRow>, query: string) {
  if (query.trim().length === 0) return rows;
  return rows.filter((row) =>
    [
      row.command,
      commandLabel(row.command),
      row.key,
      row.shortcut ? formatShortcutLabel(row.shortcut) : "",
      row.when,
      row.source,
    ].some((text) => matchesSearchQuery(text, query)),
  );
}

export function buildKeybindingCommandOptions(rows: ReadonlyArray<KeybindingRow>) {
  const commands = new Set([...staticKeybindingCommands, ...projectActionCommands, ...rows.map((row) => row.command)]);
  return [...commands].toSorted((left, right) => compareCommands(left, right, commandLabel));
}

const knownWhenVariables = new Set([
  ...coreWhenVariables,
  ...defaultKeybindings.flatMap((rule) => whenIdentifiers(parseKeybindingWhenExpression(rule.when ?? "") ?? undefined)),
]);

export const defaultWhenVariable = coreWhenVariables[0] ?? "terminalFocus";

export const isKnownWhenVariable = (identifier: string) => knownWhenVariables.has(identifier);

export const whenVariableOptions: ReadonlyArray<string> = [
  ...coreWhenVariables,
  ...[...knownWhenVariables].filter((identifier) => !coreWhenVariables.includes(identifier)).toSorted(),
];
