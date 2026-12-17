// PROTOTYPE of wayfinder ticket #1728: the steps that each thread stream Scenario uses.

import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

const slowWords = Array.from({ length: 40 }, (_, index) => `w${String(index + 1).padStart(2, "0")}`);

/** The fixed reply of the fake CLI to a message with the word SLOW-REPLY: 40 words in 6 seconds. */
export const slowReply = `turn 1: ${slowWords.join(" ")}`;

/** Opens the chat home of the layout prototype. A second window starts on the page of the first one. */
export const openChatHome = async (window) => {
  const link = window.getByRole("link", { name: "Chat home (prototype)" });
  const home = window.getByRole("button", { name: "New thread" });
  await link.or(home).first().waitFor();
  if (await link.isVisible()) await link.click();
};

/** Types a message into the composer of the home screen. The daemon makes a thread and starts a turn. */
export const startThread = async (window, text) => {
  await window.getByRole("textbox", { name: "Message", exact: true }).fill(text);
  await window.getByRole("button", { name: "Submit message" }).click();
};

/** The processes of the daemon of the instance: the `tsx` command, and the Node process that it starts. */
const daemonProcesses = async (dataFolder) => {
  const { stdout } = await run("ps", ["eww", "-axo", "pid=,command="]);
  return stdout
    .split("\n")
    .filter((line) => line.includes(`COGWORK_HOME=${dataFolder}`) && line.includes("main.ts daemon"))
    .map((line) => Number(line.trim().split(/\s+/u)[0]));
};

/** Stops the daemon with no warning, as a crash does. The desktop app starts a new one. */
export const killDaemon = async (dataFolder) => {
  const processes = await daemonProcesses(dataFolder);
  processes.forEach((pid) => process.kill(pid, "SIGKILL"));
  return processes;
};

/** Opens a thread from the list. A thread that works is in a group that starts closed. */
export const openThread = async (window, title) => {
  const row = window.getByRole("button", { name: new RegExp(title, "u") }).first();
  const working = window.getByRole("button", { name: /^Working/u });
  await row.or(working).first().waitFor();
  if (!(await row.isVisible())) await working.click();
  await row.click();
};

/**
 * Opens a second window of the desktop app, with the preload script of the first one. The app has
 * no control for this yet.
 */
export const openSecondWindow = async (app) => {
  const opened = app.waitForEvent("window");
  await app.evaluate(({ BrowserWindow }) => {
    const [first] = BrowserWindow.getAllWindows();
    const page = first.webContents.getURL();
    const second = new BrowserWindow({
      width: 1100,
      height: 800,
      webPreferences: {
        preload: new URL("../preload/index.js", page).pathname,
        sandbox: false,
      },
    });
    return second.loadURL(page);
  });
  return opened;
};
