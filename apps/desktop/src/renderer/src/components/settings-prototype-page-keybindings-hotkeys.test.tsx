// @vitest-environment happy-dom
// PROTOTYPE — throwaway (#1739).

import { useAtom } from "@effect/atom-react";
import { afterEach, assert, describe, expect, it } from "@effect/vitest";
import {
  areHotkeysEqual,
  createSequenceMatcher,
  formatForDisplay,
  getHotkeyManager,
  HotkeyManager,
  HotkeyRecorder,
  matchesKeyboardEvent,
  normalizeHotkey,
  validateHotkey,
} from "@tanstack/react-hotkeys";
import * as Effect from "effect/Effect";
import * as Atom from "effect/reactivity/Atom";
import { useId } from "react";
import { createRoot } from "react-dom/client";

import { settle } from "../testing/settle";
import { KeybindingCaptureField, useKeybindingRecorder } from "./settings-prototype-page-keybindings-row";

Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

const keydown = (init: KeyboardEventInit) =>
  new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });

const recordOn = (platform: "mac" | "windows", presses: ReadonlyArray<KeyboardEventInit>) => {
  const log: Array<string> = [];
  const recorder = new HotkeyRecorder({
    platform,
    ignoreInputs: false,
    recordTab: true,
    cancelOnBlur: false,
    onRecord: (hotkey) => log.push(`record ${hotkey}`),
    onCancel: () => log.push("cancel"),
    onClear: () => log.push("clear"),
    onReject: (rejection) => log.push(`reject ${rejection.reason}`),
  });
  presses.forEach((press) => {
    recorder.start();
    document.body.dispatchEvent(keydown(press));
  });
  recorder.destroy();
  return log;
};

const probeKeyDraftAtom = Atom.family((_instance: string) => Atom.make(""));

function CaptureFieldProbe({ cancels }: { cancels: Array<string> }) {
  const [keyDraft, setKeyDraft] = useAtom(probeKeyDraftAtom(useId()));
  const cancel = () => cancels.push(keyDraft);
  const recorder = useKeybindingRecorder({ onRecord: setKeyDraft, onCancel: cancel });
  return (
    <KeybindingCaptureField
      label="Sidebar: Toggle"
      keyDraft={keyDraft}
      recorder={recorder}
      onChange={setKeyDraft}
      onCancel={cancel}
    />
  );
}

const press = (field: HTMLInputElement, init: KeyboardEventInit) =>
  settle(() => field.dispatchEvent(keydown(init)));

afterEach(() => {
  HotkeyManager.resetInstance();
  document.body.replaceChildren();
});

describe("TanStack Hotkeys 1.0.0: the calls the Keybindings design depends on", () => {
  it("normalizes the t3code spelling of modifiers and letters", () => {
    expect(normalizeHotkey("mod+shift+k", "mac")).toBe("Mod+Shift+K");
    expect(normalizeHotkey("cmd+shift+k", "mac")).toBe("Mod+Shift+K");
    expect(normalizeHotkey("ctrl+k", "windows")).toBe("Mod+K");
    expect(normalizeHotkey("ctrl+k", "mac")).toBe("Control+K");
    expect(normalizeHotkey("cmd+k", "windows")).toBe("Meta+K");
  });

  it("does not know the t3code spelling of a named key", () => {
    expect(normalizeHotkey("mod+enter", "mac")).toBe("Mod+enter");
    expect(validateHotkey("mod+enter")).toEqual({
      valid: true,
      warnings: [{ reason: "unknown-key", part: "enter" }],
      errors: [],
    });
    expect(validateHotkey("Mod+Enter")).toEqual({ valid: true, warnings: [], errors: [] });
    expect(
      matchesKeyboardEvent(
        keydown({ key: "Enter", code: "Enter", metaKey: true }),
        normalizeHotkey("mod+enter"),
        "mac",
      ),
    ).toBe(false);
    expect(
      matchesKeyboardEvent(keydown({ key: "Enter", code: "Enter", metaKey: true }), "Mod+Enter", "mac"),
    ).toBe(true);
  });

  it("gives an error for text that is not a chord", () => {
    expect(validateHotkey("").errors).toEqual([{ reason: "empty" }]);
    expect(validateHotkey("mod+").errors).toEqual([{ reason: "empty-part" }]);
    expect(validateHotkey("foo+k").errors).toEqual([{ reason: "unknown-modifier", part: "foo" }]);
    expect(validateHotkey("mod+shift").errors).toEqual([{ reason: "modifier-only", part: "shift" }]);
    expect(validateHotkey("mod+k mod+s").valid).toBe(false);
  });

  it("gives the key caps of a chord for each platform", () => {
    expect(formatForDisplay("Mod+Shift+K", { platform: "mac", parts: true })).toEqual(["⇧", "⌘", "K"]);
    expect(formatForDisplay("Mod+Shift+K", { platform: "windows", parts: true })).toEqual([
      "Ctrl",
      "Shift",
      "K",
    ]);
    expect(formatForDisplay("Mod+Shift+Enter", { platform: "mac" })).toBe("⇧ ⌘ ↵");
    expect(formatForDisplay("Alt+ArrowUp", { platform: "windows" })).toBe("Alt+↑");
    expect(formatForDisplay(["Mod+K", "Mod+S"], { platform: "mac" })).toBe("⌘ K ⌘ S");
  });

  it("compares two chords on one platform", () => {
    expect(areHotkeysEqual("Mod+K", "Control+K", "windows")).toBe(true);
    expect(areHotkeysEqual("Mod+K", "Control+K", "mac")).toBe(false);
    expect(areHotkeysEqual("Mod+K", "Meta+K", "mac")).toBe(true);
  });

  it("records a chord in its own canonical form", () => {
    expect(recordOn("mac", [{ key: "k", code: "KeyK", metaKey: true, shiftKey: true }])).toEqual([
      "record Mod+Shift+K",
    ]);
    expect(recordOn("mac", [{ key: "k", code: "KeyK", ctrlKey: true }])).toEqual(["record Control+K"]);
    expect(recordOn("windows", [{ key: "k", code: "KeyK", ctrlKey: true }])).toEqual(["record Mod+K"]);
    expect(recordOn("mac", [{ key: "Enter", code: "Enter", metaKey: true }])).toEqual(["record Mod+Enter"]);
    expect(recordOn("mac", [{ key: "Tab", code: "Tab" }])).toEqual(["record Tab"]);
    expect(recordOn("mac", [{ key: "Meta", code: "MetaLeft", metaKey: true }])).toEqual([]);
    expect(recordOn("mac", [{ key: "!", code: "Digit1", metaKey: true, shiftKey: true }])).toEqual([
      "record Mod+Shift+1",
    ]);
  });

  it("cancels on bare Escape, records Escape with a modifier, and clears on bare Backspace", () => {
    expect(recordOn("mac", [{ key: "Escape", code: "Escape" }])).toEqual(["cancel"]);
    expect(recordOn("mac", [{ key: "Escape", code: "Escape", metaKey: true }])).toEqual([
      "record Mod+Escape",
    ]);
    expect(recordOn("mac", [{ key: "Backspace", code: "Backspace" }])).toEqual(["clear"]);
  });

  it("records Shift with a symbol as the symbol", () => {
    const shiftBracket = { key: "{", code: "BracketLeft", metaKey: true, shiftKey: true };
    expect(recordOn("mac", [shiftBracket])).toEqual(["record Mod+{"]);
    expect(matchesKeyboardEvent(keydown(shiftBracket), "Mod+{", "mac")).toBe(true);
    expect(matchesKeyboardEvent(keydown(shiftBracket), normalizeHotkey("mod+shift+["), "mac")).toBe(true);
    expect(areHotkeysEqual("Mod+{", normalizeHotkey("mod+shift+["), "mac")).toBe(false);
  });

  it.effect(
    "records in the key field of a row: focus starts, a chord ends, Escape cancels in each state",
    () =>
      Effect.gen(function* () {
        const cancels: Array<string> = [];
        const container = document.createElement("div");
        document.body.append(container);
        yield* settle(() => createRoot(container).render(<CaptureFieldProbe cancels={cancels} />));
        const field = container.querySelector<HTMLInputElement>(
          'input[aria-label="Keybinding for Sidebar: Toggle"]',
        );
        assert.isNotNull(field, "The key field did not render");
        assert.strictEqual(field.placeholder, "Unassigned");

        yield* settle(() => field.focus());
        assert.strictEqual(field.placeholder, "Press shortcut");

        yield* press(field, { key: "Shift", code: "ShiftLeft", shiftKey: true });
        assert.strictEqual(field.placeholder, "Press shortcut");

        yield* press(field, { key: "K", code: "KeyK", shiftKey: true });
        assert.strictEqual(field.value, "Shift+K");
        assert.strictEqual(field.placeholder, "Unassigned");

        yield* press(field, { key: "Escape", code: "Escape" });
        assert.deepStrictEqual(cancels, ["Shift+K"]);

        yield* press(field, { key: "j", code: "KeyJ" });
        assert.strictEqual(field.placeholder, "Press shortcut");
        yield* press(field, { key: "Escape", code: "Escape" });
        assert.deepStrictEqual(cancels, ["Shift+K", "Shift+K"]);
        assert.strictEqual(field.placeholder, "Unassigned");
      }),
  );

  it("matches a sequence of two chords", () => {
    const matcher = createSequenceMatcher(["Mod+K", "Mod+S"], { platform: "mac" });
    expect(matcher.match(keydown({ key: "k", code: "KeyK", metaKey: true }))).toBe(false);
    expect(matcher.match(keydown({ key: "s", code: "KeyS", metaKey: true }))).toBe(true);
  });

  it("lets Cogwork pick the rule: one registration for a chord, the last rule with a true condition runs", () => {
    const rules = [
      { key: "Mod+D", command: "diff.toggle", isActive: () => true },
      { key: "Mod+D", command: "terminal.split", isActive: () => false },
    ];
    const ran: Array<string> = [];
    getHotkeyManager().register(
      "Mod+D",
      () => {
        const rule = rules.findLast((candidate) => candidate.isActive());
        if (rule) ran.push(rule.command);
      },
      { platform: "mac" },
    );
    const press = keydown({ key: "d", code: "KeyD", metaKey: true });
    document.body.dispatchEvent(press);
    expect(ran).toEqual(["diff.toggle"]);
    expect(press.defaultPrevented).toBe(true);
  });
});
