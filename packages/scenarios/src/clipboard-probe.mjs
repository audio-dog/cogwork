import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";

/** A picture of one pixel. */
export const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

/** The hash, because a failed check prints its values and the clipboard is of the person. Linux has no `pbpaste`. */
export const hashOfMachineClipboard = () =>
  process.platform === "darwin"
    ? createHash("sha256").update(execFileSync("/usr/bin/pbpaste")).digest("hex")
    : undefined;

/**
 * @param {import("@playwright/test").Page} window
 * @param {string} text
 */
export const writeInWindow = (window, text) =>
  window.evaluate((written) => navigator.clipboard.writeText(written), text);

/** @param {import("@playwright/test").Page} window */
export const readInWindow = (window) =>
  window.evaluate(async () => {
    const items = await navigator.clipboard.read();
    const partsOf = (item) =>
      Promise.all(
        item.types.map(async (type) => {
          const blob = await item.getType(type);
          return [type, new Uint8Array(await blob.arrayBuffer()).toBase64()];
        }),
      );
    return { text: await navigator.clipboard.readText(), items: await Promise.all(items.map(partsOf)) };
  });

/** @param {import("@playwright/test").ElectronApplication} app */
export const readInMainProcess = (app) =>
  app.evaluate(({ clipboard }) => ({
    text: clipboard.readText(),
    html: clipboard.readHTML(),
    imageSize: clipboard.readImage().getSize(),
    formats: clipboard.availableFormats(),
    hasText: clipboard.has("text/plain"),
    plain: clipboard.read("text/plain"),
    others: [
      clipboard.readRTF(),
      clipboard.readFindText(),
      clipboard.readBookmark(),
      clipboard.readBuffer("text/plain").length,
    ],
  }));

/**
 * Adds a `textarea`, an `input`, an editable element and a paragraph, and records the events of the clipboard.
 *
 * @param {import("@playwright/test").Page} window
 */
export const addProbe = (window) =>
  window.evaluate(() => {
    const probe = document.createElement("section");
    probe.innerHTML =
      '<textarea id="probe-field"></textarea><input id="probe-line"><div id="probe-editor" contenteditable="true"></div><p id="probe-text">a text of the page</p>';
    document.body.append(probe);
    globalThis.probeEvents = [];
    globalThis.probeAnswer = undefined;
    const record = async (event) => {
      const { type, target, clipboardData, inputType } = event;
      const files = [...(clipboardData?.files ?? [])];
      const parts = ["text/plain", "text/html"].map((part) => clipboardData?.getData(part));
      if (globalThis.probeAnswer?.type === type) {
        event.preventDefault();
        for (const [part, data] of globalThis.probeAnswer.parts) clipboardData.setData(part, data);
      }
      globalThis.probeEvents.push(
        Promise.all(
          files.map(async (file) => [
            file.name,
            file.type,
            new Uint8Array(await file.arrayBuffer()).toBase64(),
          ]),
        ).then((contents) => ({ type, target: target.id, parts, files: contents, inputType })),
      );
    };
    for (const type of ["paste", "copy", "cut", "input"]) document.addEventListener(type, record);
  });

/**
 * Gives the recorded events, and starts a new list.
 *
 * @param {import("@playwright/test").Page} window
 */
export const takeEvents = (window) => window.evaluate(() => Promise.all(globalThis.probeEvents.splice(0)));

/**
 * Makes the listener of the page handle this event with these parts, or no event.
 *
 * @param {import("@playwright/test").Page} window
 * @param {{ type: string, parts: ReadonlyArray<[string, string]> }} [answer]
 */
export const answerEvent = (window, answer) =>
  window.evaluate((given) => {
    globalThis.probeAnswer = given;
  }, answer);

/**
 * Puts a value into the field, and the focus on it with the value selected.
 *
 * @param {import("@playwright/test").Page} window
 * @param {string} id
 * @param {string} value
 */
export const selectField = (window, id, value) =>
  window.evaluate(
    (field) => {
      const element = document.getElementById(field.id);
      element.value = field.value;
      element.focus();
      element.select();
    },
    { id, value },
  );

/** @param {import("@playwright/test").Page} window */
export const selectPageText = (window) =>
  window.evaluate(() => {
    document.activeElement.blur();
    getSelection().selectAllChildren(document.getElementById("probe-text"));
  });

/** @param {import("@playwright/test").Page} window */
export const selectNothing = (window) =>
  window.evaluate(() => {
    document.activeElement.blur();
    getSelection().removeAllRanges();
  });

/** @param {import("@playwright/test").Page} window */
export const readFields = (window) =>
  window.evaluate(() => ({
    field: document.getElementById("probe-field").value,
    line: document.getElementById("probe-line").value,
    editor: document.getElementById("probe-editor").textContent,
    text: document.getElementById("probe-text").textContent,
  }));
