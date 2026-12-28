import { cp } from "node:fs/promises";
import path from "node:path";

const isControlStore = (dataFolder) => (file) =>
  file === dataFolder || /^control\.db(-wal|-shm)?$/.test(path.basename(file));

/**
 * Copies the files of the Control store, and no other file of the Data folder. A crash dump of the app holds its
 * environment, and that can hold a key.
 *
 * @param {string} dataFolder
 * @param {string} target
 */
export const copyControlStore = (dataFolder, target) =>
  cp(dataFolder, target, { recursive: true, filter: isControlStore(dataFolder) });
