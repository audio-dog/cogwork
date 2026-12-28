import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import type { ClipboardVerbs } from "./abilities/clipboard.mjs";
import { acquireCogwork } from "./acquire-cogwork.ts";
import {
  addProbe,
  answerEvent,
  hashOfMachineClipboard,
  png,
  readDuringWrite,
  readFields,
  readInMainProcess,
  readInWindow,
  selectField,
  selectNothing,
  selectPageText,
  startWrite,
  takeEvents,
} from "./clipboard-probe.mjs";
import { rejectionOf } from "./rejection-of.ts";
import { applicationOf, type Cogwork } from "./start-cogwork.mjs";

type ClipboardCogwork = Cogwork & ClipboardVerbs;

const image = { type: "image/png", bytes: png };

const base64Of = (text: string) => Buffer.from(text).toString("base64");

const readsOf = Effect.fn("readsOf")(function* (cogwork: ClipboardCogwork) {
  const inWindow = yield* Effect.promise(() => readInWindow(cogwork.window));
  const inMainProcess = yield* Effect.promise(() => readInMainProcess(applicationOf(cogwork)));
  return { inWindow, inMainProcess };
});

const emptyReads = {
  text: "",
  html: "",
  imageSize: { width: 0, height: 0 },
  formats: [],
  hasText: false,
  plain: "",
  others: ["", "", { title: "", url: "" }, 0],
};

const readsOfText = (text: string) => ({
  inWindow: { text, items: [[["text/plain", base64Of(text)]]] },
  inMainProcess: { ...emptyReads, text, formats: ["text/plain"], hasText: true, plain: text },
});

const lastEntry = (cogwork: ClipboardCogwork) =>
  Effect.promise(() => cogwork.systemCalls().then((entries) => entries.at(-1)));

const fieldsOf = ({ window }: ClipboardCogwork) => Effect.promise(() => readFields(window));

const drainEvents = ({ window }: ClipboardCogwork) => Effect.promise(() => takeEvents(window));

const checkReads = Effect.fn("checkReads")(function* (cogwork: ClipboardCogwork) {
  yield* Effect.promise(() => cogwork.setClipboard({ text: "echo hello" }));
  assert.deepStrictEqual<object>(yield* readsOf(cogwork), readsOfText("echo hello"));
  yield* Effect.promise(() => cogwork.setClipboard({ image }));
  assert.deepStrictEqual<object>(yield* readsOf(cogwork), {
    inWindow: { text: "", items: [[["image/png", png.toString("base64")]]] },
    inMainProcess: {
      ...emptyReads,
      imageSize: { width: 1, height: 1 },
      formats: ["image/png"],
    },
  });
});

const checkPaste = Effect.fn("checkPaste")(function* (cogwork: ClipboardCogwork) {
  const { window } = cogwork;
  yield* Effect.promise(() => cogwork.setClipboard({ text: "echo hello" }));
  yield* Effect.promise(() => selectField(window, "probe-field", "old"));
  yield* Effect.promise(() => cogwork.paste());
  assert.propertyVal(yield* fieldsOf(cogwork), "field", "echo hello");
  const target = "probe-field";
  assert.deepStrictEqual<object>(yield* drainEvents(cogwork), [
    { type: "paste", target, parts: ["echo hello", ""], files: [], inputType: undefined },
    { type: "input", target, parts: [undefined, undefined], files: [], inputType: "insertFromPaste" },
  ]);

  yield* Effect.promise(() => answerEvent(window, { type: "paste", parts: [] }));
  yield* Effect.promise(() => cogwork.paste());
  assert.propertyVal(yield* fieldsOf(cogwork), "field", "echo hello");
  yield* Effect.promise(() => answerEvent(window));

  yield* Effect.promise(() => window.locator("#probe-editor").focus());
  yield* Effect.promise(() => cogwork.paste());
  assert.propertyVal(yield* fieldsOf(cogwork), "editor", "echo hello");

  yield* Effect.promise(() => selectField(window, "probe-fixed", "fixed"));
  yield* Effect.promise(() => cogwork.paste());
  assert.propertyVal(yield* fieldsOf(cogwork), "fixed", "fixed");

  const lines = `${"x".repeat(39)}\n`.repeat(3000);
  yield* Effect.promise(() => cogwork.setClipboard({ text: lines }));
  yield* Effect.promise(() => selectField(window, "probe-field", ""));
  yield* Effect.promise(() => cogwork.paste());
  assert.isTrue((yield* fieldsOf(cogwork)).field === lines, "the field does not have the 120,000 characters");

  yield* Effect.promise(() => cogwork.setClipboard({ text: "first\r\nsecond\n" }));
  yield* Effect.promise(() => selectField(window, "probe-line", ""));
  yield* Effect.promise(() => cogwork.paste());
  assert.propertyVal(yield* fieldsOf(cogwork), "line", "first second");
});

const checkPasteOfImage = Effect.fn("checkPasteOfImage")(function* (cogwork: ClipboardCogwork) {
  yield* Effect.promise(() => cogwork.setClipboard({ image }));
  yield* Effect.promise(() => selectField(cogwork.window, "probe-field", ""));
  yield* drainEvents(cogwork);
  yield* Effect.promise(() => cogwork.paste());
  assert.deepStrictEqual<object>(yield* drainEvents(cogwork), [
    {
      type: "paste",
      target: "probe-field",
      parts: ["", ""],
      files: [["image.png", "image/png", png.toString("base64")]],
      inputType: undefined,
    },
  ]);
  assert.propertyVal(yield* fieldsOf(cogwork), "field", "");
});

const checkCopyAndCut = Effect.fn("checkCopyAndCut")(function* (cogwork: ClipboardCogwork) {
  const { window } = cogwork;
  yield* Effect.promise(() => selectField(window, "probe-field", "a line"));
  assert.deepStrictEqual(yield* Effect.promise(() => cogwork.copy()), { text: "a line" });
  assert.deepStrictEqual(yield* lastEntry(cogwork), { kind: "clipboard", text: "a line" });
  assert.propertyVal(yield* fieldsOf(cogwork), "field", "a line");

  yield* Effect.promise(() => cogwork.setClipboard({ text: "a different text" }));
  assert.deepStrictEqual(yield* Effect.promise(() => cogwork.cut()), { text: "a line" });
  assert.deepStrictEqual(yield* lastEntry(cogwork), { kind: "clipboard", text: "a line" });
  assert.propertyVal(yield* fieldsOf(cogwork), "field", "");
  yield* Effect.promise(() => cogwork.paste());
  assert.propertyVal(yield* fieldsOf(cogwork), "field", "a line");

  yield* Effect.promise(() => selectField(window, "probe-field", ""));
  yield* Effect.promise(() => startWrite(window, "the app copied this"));
  yield* Effect.promise(() => cogwork.paste());
  assert.propertyVal(yield* fieldsOf(cogwork), "field", "the app copied this");
});

const checkCopyOfPage = Effect.fn("checkCopyOfPage")(function* (cogwork: ClipboardCogwork) {
  const { window } = cogwork;
  yield* Effect.promise(() => selectPageText(window));
  assert.deepStrictEqual(yield* Effect.promise(() => cogwork.cut()), { text: "a text of the page" });
  assert.propertyVal(yield* fieldsOf(cogwork), "text", "a text of the page");

  yield* drainEvents(cogwork);
  const content = { text: "of the listener", html: "<b>of the listener</b>" };
  const parts: ReadonlyArray<[string, string]> = [
    ["text/plain", content.text],
    ["text/html", content.html],
  ];
  yield* Effect.promise(() => answerEvent(window, { type: "copy", parts }));
  assert.deepStrictEqual(yield* Effect.promise(() => cogwork.copy()), content);
  assert.deepStrictEqual(yield* lastEntry(cogwork), { kind: "clipboard", ...content });
  yield* Effect.promise(() => window.locator("#probe-field").focus());
  yield* Effect.promise(() => cogwork.paste());
  const events = yield* drainEvents(cogwork);
  assert.deepInclude(events[0], { type: "copy", target: "probe-text", parts: ["", ""] });
  assert.deepInclude(events[1], { type: "paste", parts: [content.text, content.html] });
});

const checkListener = Effect.fn("checkListener")(function* (cogwork: ClipboardCogwork) {
  const { window } = cogwork;
  yield* Effect.promise(() => selectField(window, "probe-field", "a line"));
  yield* Effect.promise(() => answerEvent(window, { type: "copy", parts: [["text/plain", "different"]] }));
  assert.deepStrictEqual(yield* Effect.promise(() => cogwork.copy()), { text: "different" });
  const listed = (yield* Effect.promise(() => cogwork.systemCalls())).length;
  yield* Effect.promise(() => answerEvent(window, { type: "cut", parts: [] }));
  assert.isUndefined(yield* Effect.promise(() => cogwork.cut()));
  assert.propertyVal(yield* fieldsOf(cogwork), "field", "a line");
  yield* Effect.promise(() => answerEvent(window));
  yield* Effect.promise(() => selectNothing(window));
  assert.isUndefined(yield* Effect.promise(() => cogwork.copy()));
  assert.lengthOf(yield* Effect.promise(() => cogwork.systemCalls()), listed);
});

const checkStoppedApp = Effect.fn("checkStoppedApp")(function* (cogwork: ClipboardCogwork) {
  yield* Effect.promise(() => cogwork.quit());
  for (const verb of [cogwork.paste, cogwork.copy, cogwork.cut]) {
    assert.propertyVal(
      yield* rejectionOf<unknown>(verb),
      "message",
      "The app of the instance does not run, or it has no window yet.",
    );
  }
});

describe("the clipboard of an instance", () => {
  it.live(
    "[AS-2338] gives the content of the test to each read, and pastes, copies and cuts at the focus",
    () =>
      Effect.gen(function* () {
        const machine = hashOfMachineClipboard();
        const cogwork = yield* acquireCogwork<ClipboardVerbs>();
        yield* Effect.promise(() => addProbe(cogwork.window));
        yield* checkReads(cogwork);
        yield* checkPaste(cogwork);
        yield* checkPasteOfImage(cogwork);
        yield* checkCopyAndCut(cogwork);
        yield* checkCopyOfPage(cogwork);
        yield* checkListener(cogwork);
        assert.isTrue(hashOfMachineClipboard() === machine, "the clipboard of the machine changed");
      }),
  );

  it.live("[AS-2338] gives what the app wrote last with no call, also after a new start", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquireCogwork<ClipboardVerbs>();
      assert.deepStrictEqual<object>(yield* readsOf(cogwork), {
        inWindow: { text: "", items: [] },
        inMainProcess: emptyReads,
      });
      assert.strictEqual(yield* Effect.promise(() => readDuringWrite(cogwork.window)), "written");
      yield* Effect.promise(() => startWrite(cogwork.window, "the app wrote this"));
      assert.deepStrictEqual<object>(yield* readsOf(cogwork), readsOfText("the app wrote this"));
      yield* Effect.promise(() => cogwork.restart());
      assert.deepStrictEqual<object>(yield* readsOf(cogwork), readsOfText("the app wrote this"));
      yield* checkStoppedApp(cogwork);
      yield* Effect.promise(() => cogwork.setClipboard({ text: "set before the start" }));
      yield* Effect.promise(() => cogwork.start());
      assert.deepStrictEqual<object>(yield* readsOf(cogwork), readsOfText("set before the start"));
    }),
  );
});
