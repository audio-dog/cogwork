// `app-lifecycle.mjs` gives this script to Electron with `-r`, so it runs before the first script of the app.
import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { createRequire } from "node:module";

import { appendEntry, clipboardEntryOf, readEntries } from "./system-calls.mjs";

const require = createRequire(import.meta.url);
const electron = require("electron");
const { app, clipboard, shell } = electron;
const file = process.env.COGWORK_SCENARIO_SYSTEM_CALLS;
const record = (entry) => appendEntry(file, entry);

Object.assign(shell, {
  openExternal: async (url) => record({ kind: "openExternal", url }),
  openPath: async (path) => {
    record({ kind: "openPath", path });
    return "";
  },
  showItemInFolder: (path) => record({ kind: "showItemInFolder", path }),
});

const login = {
  openAtLogin: readEntries(file).findLast(({ kind }) => kind === "loginItem")?.openAtLogin ?? false,
};

Object.assign(app, {
  setBadgeCount: (count) => {
    record({ kind: "badge", count });
    return true;
  },
  setLoginItemSettings: ({ openAtLogin = false }) => {
    login.openAtLogin = openAtLogin;
    record({ kind: "loginItem", openAtLogin });
  },
  getLoginItemSettings: () => ({ ...login }),
});

const recordParts = (contents) =>
  record(
    clipboardEntryOf(
      Object.entries(contents).flatMap(([type, content]) =>
        content === undefined ? [] : [{ type, bytes: Buffer.from(content) }],
      ),
    ),
  );

Object.assign(clipboard, {
  writeText: (text) => record({ kind: "clipboard", text }),
  writeImage: (image) => recordParts({ "image/png": image.toPNG() }),
  write: ({ text, html, rtf, image }) =>
    recordParts({ "text/plain": text, "text/html": html, "text/rtf": rtf, "image/png": image?.toPNG() }),
});

for (const name of ["clear", "writeBookmark", "writeBuffer", "writeFindText", "writeHTML", "writeRTF"]) {
  clipboard[name] = () => {
    throw new Error(
      `The fixture has no entry for \`clipboard.${name}\`, and the call would change the machine.`,
    );
  };
}

globalThis.cogworkNotifications = new Map();

// On macOS, the constructor of the class of Electron asks the person for the permission.
class RecordedNotification extends EventEmitter {
  static isSupported = () => true;
  static getHistory = async () => [];
  static remove = () => {};
  static removeAll = () => {};
  static removeGroup = () => {};

  constructor(options) {
    super();
    Object.assign(this, { id: randomUUID(), title: "", body: "" }, options);
  }

  show() {
    const notification = randomUUID();
    globalThis.cogworkNotifications.set(notification, this);
    record({ kind: "notification", title: this.title, body: this.body, notification });
  }

  close() {}
}

// The property `Notification` of the module is a getter that nothing can configure, so the script replaces the module.
const { Notification: _replaced, ...descriptors } = Object.getOwnPropertyDescriptors(electron);
const exports = Object.defineProperties({}, descriptors);
Object.defineProperty(exports, "Notification", { enumerable: true, value: RecordedNotification });
require.cache.electron = { ...require.cache.electron, exports };
