// PROTOTYPE — throwaway (#1739).
export interface KeybindingShortcut {
  readonly key: string;
  readonly modKey: boolean;
  readonly metaKey: boolean;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly shiftKey: boolean;
}

type ModifierFlag = Exclude<keyof KeybindingShortcut, "key">;

const modifierByToken: Readonly<Record<string, ModifierFlag>> = {
  cmd: "metaKey",
  meta: "metaKey",
  ctrl: "ctrlKey",
  control: "ctrlKey",
  shift: "shiftKey",
  alt: "altKey",
  option: "altKey",
  mod: "modKey",
};

const keyByToken: Readonly<Record<string, string>> = { space: " ", esc: "escape" };

const tokensOfKeyText = (value: string) => {
  const tokens = value
    .toLowerCase()
    .split("+")
    .map((token) => token.trim());
  const endsWithPlusKey = tokens.length >= 2 && tokens.at(-1) === "" && tokens.at(-2) === "";
  return endsWithPlusKey ? [...tokens.slice(0, -2), "+"] : tokens;
};

export function parseKeybindingShortcut(value: string): KeybindingShortcut | null {
  const tokens = tokensOfKeyText(value);
  const keys = tokens.filter((token) => !Object.hasOwn(modifierByToken, token));
  const key = keys[0];
  const isOneKey = keys.length === 1 && key !== undefined && key.length > 0 && !/\s/.test(key);
  if (!isOneKey) return null;
  const has = (flag: ModifierFlag) => tokens.some((token) => modifierByToken[token] === flag);
  return {
    key: keyByToken[key] ?? key,
    modKey: has("modKey"),
    metaKey: has("metaKey"),
    ctrlKey: has("ctrlKey"),
    altKey: has("altKey"),
    shiftKey: has("shiftKey"),
  };
}

export const isMacPlatform = (platform: string) => /mac|iphone|ipad|ipod/i.test(platform);

const keyLabels: Readonly<Record<string, string>> = {
  " ": "Space",
  escape: "Esc",
  arrowup: "Up",
  arrowdown: "Down",
  arrowleft: "Left",
  arrowright: "Right",
  pageup: "PageUp",
  pagedown: "PageDown",
};

const formatShortcutKeyLabel = (key: string) => keyLabels[key] ?? key.slice(0, 1).toUpperCase() + key.slice(1);

export function formatShortcutKeyParts(shortcut: KeybindingShortcut, platform = navigator.platform) {
  const isMac = isMacPlatform(platform);
  const modifiers = [
    { shows: shortcut.ctrlKey || (shortcut.modKey && !isMac), mac: "\u2303", other: "Ctrl" },
    { shows: shortcut.altKey, mac: "\u2325", other: "Alt" },
    { shows: shortcut.shiftKey, mac: "\u21e7", other: "Shift" },
    { shows: shortcut.metaKey || (shortcut.modKey && isMac), mac: "\u2318", other: "Meta" },
  ];
  return [
    ...modifiers.filter((modifier) => modifier.shows).map((modifier) => (isMac ? modifier.mac : modifier.other)),
    formatShortcutKeyLabel(shortcut.key),
  ];
}

export function formatShortcutLabel(shortcut: KeybindingShortcut, platform = navigator.platform) {
  return formatShortcutKeyParts(shortcut, platform).join(isMacPlatform(platform) ? "" : "+");
}

export function shortcutConflictKey(shortcut: KeybindingShortcut, platform = navigator.platform) {
  const isMac = isMacPlatform(platform);
  return [
    shortcut.key,
    shortcut.metaKey || (shortcut.modKey && isMac) ? "meta" : "",
    shortcut.ctrlKey || (shortcut.modKey && !isMac) ? "ctrl" : "",
    shortcut.shiftKey ? "shift" : "",
    shortcut.altKey ? "alt" : "",
  ].join("|");
}

const shiftedToUnshiftedKeys: Readonly<Record<string, string>> = {
  "{": "[",
  "}": "]",
  "+": "=",
  _: "-",
  ":": ";",
  '"': "'",
  "<": ",",
  ">": ".",
  "?": "/",
  "|": "\\",
  "~": "`",
};

const physicalKeyOfCode = (code: string) =>
  /^(?:Key[A-Z]|Digit\d)$/.test(code) ? code.slice(-1).toLowerCase() : null;

const namedKeyTokens: Readonly<Record<string, string>> = { " ": "space", escape: "esc" };

const recordableNamedKeys = new Set([
  "arrowup",
  "arrowdown",
  "arrowleft",
  "arrowright",
  "enter",
  "tab",
  "backspace",
  "delete",
  "home",
  "end",
  "pageup",
  "pagedown",
]);

const isRecordableKeyToken = (token: string) =>
  token.length === 1 || token === "space" || token === "esc" || /^f\d{1,2}$/.test(token) || recordableNamedKeys.has(token);

interface RecordedKeyEvent {
  readonly key: string;
  readonly code: string;
  readonly metaKey: boolean;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly shiftKey: boolean;
}

const keyTokenOfEvent = (event: RecordedKeyEvent) => {
  const layoutKey = event.key.toLowerCase();
  const hasShiftOrAlt = event.shiftKey || event.altKey;
  const physicalKey = hasShiftOrAlt ? physicalKeyOfCode(event.code) : null;
  const key = physicalKey ?? shiftedToUnshiftedKeys[layoutKey] ?? layoutKey;
  return namedKeyTokens[key] ?? key;
};

export function keybindingFromKeyboardEvent(event: RecordedKeyEvent, platform = navigator.platform) {
  const keyToken = keyTokenOfEvent(event);
  if (!isRecordableKeyToken(keyToken)) return null;
  const isMac = isMacPlatform(platform);
  const modifiers = [
    { pressed: isMac ? event.metaKey : event.ctrlKey, token: "mod" },
    { pressed: isMac ? event.ctrlKey : event.metaKey, token: isMac ? "ctrl" : "meta" },
    { pressed: event.altKey, token: "alt" },
    { pressed: event.shiftKey, token: "shift" },
  ];
  return [...modifiers.filter((modifier) => modifier.pressed).map((modifier) => modifier.token), keyToken].join("+");
}

export const isBareEscape = (event: RecordedKeyEvent) =>
  event.key === "Escape" && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey;
