import path from "node:path";

import { ability } from "../ability.mjs";
import { addSystemCall, appendEntry, readEntries, systemCallsFileOf } from "../system-calls.mjs";

/**
 * The content of the clipboard of the instance. A read with `navigator.clipboard`, or with the clipboard module of
 * the main process, gives it. It is the content of the last `setClipboard`, or the last `clipboard` entry of
 * `cogwork.systemCalls()` when that is newer, also after a new start of the app. With none of the two it is empty.
 * The clipboard of the machine is not used: do not press the keys of a paste, a copy or a cut, because Chromium then
 * uses it.
 *
 * `paste`, `copy` and `cut` act at the focus, so put the focus on a field or select a text before the call. They
 * reject while the app does not run.
 *
 * @typedef {object} ClipboardVerbs
 * @property {(content: ClipboardText | ClipboardImage) => Promise<void>} setClipboard Gives the clipboard a new
 *   content. It works also while the app does not run. `readImage` of the main process reads only PNG and JPEG.
 * @property {() => Promise<void>} paste Sends the event `paste` with the content to the element with the focus, or to
 *   `body`. An image is a file with the name `image` and the extension of its type, for example `image.png`. When no
 *   listener calls `preventDefault`, the text goes into the editable element with the focus, in place of the selected
 *   text. The paste does not cut the text at the `maxlength` of a field.
 * @property {() => Promise<CopiedContent | undefined>} copy Sends the event `copy` to the text field or the editable
 *   element with the focus, or else to the element in which the selection starts, or to `body`. It gives the text and
 *   the HTML that a listener put into the event when the listener called `preventDefault`, or else the selected text.
 *   The content becomes a `clipboard` entry of `cogwork.systemCalls()` and the content of the next paste. With no
 *   content it gives `undefined` and adds no entry.
 * @property {() => Promise<CopiedContent | undefined>} cut Does the same with the event `cut`, and removes the selected
 *   text. A text that is not editable stays. When a listener calls `preventDefault`, the listener removes the text.
 */

/**
 * @typedef {{ text: string }} ClipboardText
 * @typedef {{ image: { type: string, bytes: Buffer } }} ClipboardImage The MIME type and the bytes of the image.
 * @typedef {{ text?: string, html?: string }} CopiedContent `html` is there only when a listener gave it, and `text`
 *   is absent when a listener gave only HTML.
 */

const setContentsFileOf = (instanceFolder) => path.join(instanceFolder, "clipboard.jsonl");

/**
 * The type and the data of each part of the content. The main process of the app also loads this file and calls this
 * function, because its reads give their value with no Promise.
 *
 * @param {string} instanceFolder
 * @returns {ReadonlyArray<[type: string, data: string | Buffer]>}
 */
export const clipboardParts = (instanceFolder) => {
  const { content, listed } = readEntries(setContentsFileOf(instanceFolder)).at(-1);
  const newer = readEntries(systemCallsFileOf(instanceFolder))
    .slice(listed)
    .findLast(({ kind }) => kind === "clipboard");
  const { text, html, image } = newer ?? content;
  return [
    ["text/plain", text],
    ["text/html", html],
    [image?.type, image?.bytes],
  ].filter(([, data]) => data);
};

// Playwright gives a `Buffer` to the window as an object with no bytes.
const partsForWindow = (instanceFolder) =>
  clipboardParts(instanceFolder).map(([type, data]) =>
    Buffer.isBuffer(data) ? { type, base64: data.toString("base64") } : { type, text: data },
  );

// Playwright sends the text of the next four functions to a different process, so they can use nothing outside them.
const replaceReadsOfMainProcess = ({ clipboard, nativeImage }, { file, instanceFolder }) => {
  const { clipboardParts: readParts } = process.getBuiltinModule("node:module").createRequire(file)(file);
  const parts = () => new Map(readParts(instanceFolder));
  const partOf = (type) => String(parts().get(type) ?? "");
  Object.assign(clipboard, {
    availableFormats: () => [...parts().keys()],
    has: (type) => parts().has(type),
    read: partOf,
    readText: () => partOf("text/plain"),
    readHTML: () => partOf("text/html"),
    readImage: () => {
      const bytes = [...parts().values()].find((data) => Buffer.isBuffer(data));
      return bytes === undefined ? nativeImage.createEmpty() : nativeImage.createFromBuffer(bytes);
    },
    readRTF: () => "",
    readFindText: () => "",
    readBookmark: () => ({ title: "", url: "" }),
    readBuffer: () => Buffer.alloc(0),
  });
};

const replaceReadsOfWindow = () => {
  const partsAfterWrites = async () => {
    await globalThis.cogworkClipboardWrites.last;
    return globalThis.cogworkClipboardParts();
  };
  const blobOf = ({ type, text, base64 }) => new Blob([text ?? Uint8Array.fromBase64(base64)], { type });
  Object.assign(Clipboard.prototype, {
    readText: async () => {
      const parts = await partsAfterWrites();
      return parts.find(({ type }) => type === "text/plain")?.text ?? "";
    },
    read: async () => {
      const parts = await partsAfterWrites();
      if (parts.length === 0) return [];
      return [new ClipboardItem(Object.fromEntries(parts.map((part) => [part.type, blobOf(part)])))];
    },
  });
};

/** Gives the text that no code of the page took, and that this function did not insert. */
const pasteInPage = (parts) => {
  const clipboardData = new DataTransfer();
  for (const { type, text, base64 } of parts) {
    if (text !== undefined) {
      clipboardData.setData(type, text);
      continue;
    }
    const [, extension] = type.split(/[/+]/);
    clipboardData.items.add(new File([Uint8Array.fromBase64(base64)], `image.${extension}`, { type }));
  }
  const event = new ClipboardEvent("paste", {
    clipboardData,
    bubbles: true,
    cancelable: true,
    composed: true,
  });
  const isHandled = !(document.activeElement ?? document.body).dispatchEvent(event);
  const text = parts.find(({ type }) => type === "text/plain")?.text ?? "";
  if (isHandled) return "";

  const field = document.activeElement;
  const takesRange = text !== "" && Number.isInteger(field?.selectionStart) && !field.readOnly;
  if (!takesRange) return text;
  // Chromium makes the line breaks of a paste into an `input` spaces. `setRangeText` removes them.
  const data =
    field instanceof HTMLInputElement ? text.replace(/[\r\n]+$/, "").replace(/\r\n|\r|\n/g, " ") : text;
  // The time of `Input.insertText` in a text field grows with the square of the count of the lines.
  field.setRangeText(data, field.selectionStart, field.selectionEnd, "end");
  field.dispatchEvent(
    new InputEvent("input", { bubbles: true, composed: true, data, inputType: "insertFromPaste" }),
  );
  return "";
};

const copyInPage = (kind) => {
  const focused = document.activeElement;
  const hasRange = Number.isInteger(focused?.selectionStart);
  const selection = getSelection();
  const elementOfSelection = () => {
    if (selection.rangeCount === 0) return document.body;
    const { startContainer } = selection.getRangeAt(0);
    return startContainer instanceof Element ? startContainer : startContainer.parentElement;
  };
  const isFieldFocused = hasRange || focused?.matches(":read-write");
  const target = isFieldFocused ? focused : elementOfSelection();
  const clipboardData = new DataTransfer();
  const event = new ClipboardEvent(kind, { clipboardData, bubbles: true, cancelable: true, composed: true });
  const isHandled = !target.dispatchEvent(event);
  if (isHandled)
    return { text: clipboardData.getData("text/plain"), html: clipboardData.getData("text/html") };

  const text = hasRange
    ? focused.value.slice(focused.selectionStart, focused.selectionEnd)
    : selection.toString();
  if (kind === "cut" && text !== "") document.execCommand("delete");
  return { text };
};

const copyAs = async (kind, { window, instance }) => {
  const { text, html } = await window.evaluate(copyInPage, kind);
  const content = { ...(text && { text }), ...(html && { html }) };
  if (Object.keys(content).length === 0) return undefined;
  addSystemCall(instance, { kind: "clipboard", ...content });
  return content;
};

export default ability({
  prepare: ({ folder }) => appendEntry(setContentsFileOf(folder), { content: {}, listed: 0 }),
  onStart: (app, { instance }) =>
    app.evaluate(replaceReadsOfMainProcess, { file: import.meta.filename, instanceFolder: instance.folder }),
  onWindow: async (window, { instance }) => {
    await window.exposeBinding("cogworkClipboardParts", () => partsForWindow(instance.folder));
    await window.addInitScript(replaceReadsOfWindow);
  },
  verbs: (context) => ({
    setClipboard: async (content) => {
      const { folder } = context.instance;
      const listed = readEntries(systemCallsFileOf(folder)).length;
      appendEntry(setContentsFileOf(folder), { content, listed });
    },
    paste: async () => {
      const { window, instance } = context;
      await window.evaluate(() => globalThis.cogworkClipboardWrites.last);
      const text = await window.evaluate(pasteInPage, partsForWindow(instance.folder));
      if (text !== "") await window.keyboard.insertText(text);
    },
    copy: () => copyAs("copy", context),
    cut: () => copyAs("cut", context),
  }),
});
