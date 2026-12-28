import { writeFile } from "node:fs/promises";
import path from "node:path";

import { ability } from "../ability.mjs";
import {
  addSystemCall,
  clipboardEntryOf,
  makeProgram,
  readEntries,
  systemCallsFileOf,
} from "../system-calls.mjs";

/**
 * @typedef {object} NotificationCall
 * @property {"notification"} kind A notification of the main process that shows. A `new Notification` of the window
 *   throws an error: no entry has its click.
 * @property {string} title
 * @property {string} body
 * @property {() => Promise<void>} click Sends the event `click` of that `Notification` in the main process, so the
 *   app does what a click does. It rejects for a notification of an earlier run of the app, and while the app does
 *   not run.
 */

/**
 * @typedef {object} ClipboardCall
 * @property {"clipboard"} kind A write to the clipboard, of the window or of the main process, or the content of
 *   `cogwork.copy` or `cogwork.cut`.
 * @property {string} [text] The text, or the part `text/plain` of a `write`.
 * @property {string} [html] The part `text/html` of a `write`, of a copy or of a cut.
 * @property {ReadonlyArray<string>} [types] Each type of a `write`. A write of only a picture does not have it.
 * @property {{ type: string, bytes: Buffer }} [image] The picture: its MIME type and its bytes.
 */

/**
 * @typedef {object} ProgramCall
 * @property {"program"} kind A program of the fixture (`makeProgram` of `system-calls.mjs`), for example
 *   `caffeinate` and `systemd-inhibit`.
 * @property {string} program The name of the program.
 * @property {"start" | "end"} event
 * @property {ReadonlyArray<string>} args
 * @property {string} cwd
 */

/**
 * @typedef {{ kind: "openExternal", url: string }
 *   | { kind: "openPath", path: string }
 *   | { kind: "showItemInFolder", path: string }
 *   | { kind: "badge", count: number }
 *   | { kind: "loginItem", openAtLogin: boolean }
 *   | NotificationCall
 *   | ClipboardCall
 *   | ProgramCall} SystemCall
 */

const programs = {
  caffeinate: "caffeinate.mjs",
  "systemd-inhibit": "systemd-inhibit.mjs",
};

// Playwright sends the text of the next two functions to a different process, so they can use nothing outside them.
const emitClick = (_electron, id) => {
  const notification = globalThis.cogworkNotifications.get(id);
  notification?.emit("click", {});
  return notification !== undefined;
};

const replaceCallsOfWindow = () => {
  const partOf = async (item, type) => {
    const blob = await item.getType(type);
    return { type, base64: new Uint8Array(await blob.arrayBuffer()).toBase64() };
  };
  // A `write` waits for its parts, and a later call must not come before it in the list.
  // `clipboard.mjs` waits for the last one before a read.
  const writes = { last: Promise.resolve() };
  globalThis.cogworkClipboardWrites = writes;
  const afterLastWrite = (record) => {
    const written = writes.last.then(record);
    writes.last = written.catch(() => {});
    return written;
  };
  Object.assign(Clipboard.prototype, {
    writeText: (text) => afterLastWrite(() => globalThis.cogworkRecordText(String(text))),
    write: ([item]) =>
      afterLastWrite(async () =>
        globalThis.cogworkRecordParts(await Promise.all(item.types.map((type) => partOf(item, type)))),
      ),
  });

  globalThis.Notification = class {
    static permission = "granted";
    static requestPermission = async () => "granted";

    constructor() {
      throw new Error("The fixture has no entry for a `Notification` of the window.");
    }
  };
};

const withClick = (context, { notification, ...entry }) => ({
  ...entry,
  click: async () => {
    if (!(await context.app.evaluate(emitClick, notification)))
      throw new Error(`The notification ${JSON.stringify(entry.title)} is of an earlier run of the app.`);
  },
});

export default ability({
  prepare: async (instance) => {
    const file = systemCallsFileOf(instance.folder);
    await writeFile(file, "");
    instance.env = { ...instance.env, COGWORK_SCENARIO_SYSTEM_CALLS: file };
    await Promise.all(
      Object.entries(programs).map(([name, work]) =>
        makeProgram(instance, { name, work: path.join(import.meta.dirname, "..", work) }),
      ),
    );
  },
  onWindow: async (window, { instance }) => {
    await window.exposeBinding("cogworkRecordText", (_source, text) =>
      addSystemCall(instance, { kind: "clipboard", text }),
    );
    await window.exposeBinding("cogworkRecordParts", (_source, parts) =>
      addSystemCall(
        instance,
        clipboardEntryOf(parts.map(({ type, base64 }) => ({ type, bytes: Buffer.from(base64, "base64") }))),
      ),
    );
    await window.addInitScript(replaceCallsOfWindow);
  },
  verbs: (context) => ({
    systemCalls: async () =>
      readEntries(systemCallsFileOf(context.instance.folder)).map((entry) =>
        entry.kind === "notification" ? withClick(context, entry) : entry,
      ),
  }),
});
