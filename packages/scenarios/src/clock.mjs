import { readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

/** @param {string} instanceFolder */
export const clockFileOf = (instanceFolder) => path.join(instanceFolder, "clock.json");

/**
 * The file in which the daemon reports the difference that it applied. It has the form of `clock.json`.
 *
 * @param {string} file The path of `clock.json`.
 */
export const appliedFileOf = (file) => path.join(path.dirname(file), "clock-applied.json");

/**
 * @param {string} file
 * @returns {number}
 */
export const readOffset = (file) => JSON.parse(readFileSync(file, "utf8")).offsetMillis;

/**
 * @param {string} file
 * @param {number} offsetMillis
 */
export const writeOffset = (file, offsetMillis) => {
  // The daemon reads the file at any moment, and a rename gives it no part of a file.
  const next = `${file}.next`;
  writeFileSync(next, JSON.stringify({ offsetMillis }));
  renameSync(next, file);
};

/**
 * The time of the instance in milliseconds, for a fake.
 *
 * @param {string} file The path of `clock.json`: the variable `COGWORK_SCENARIO_CLOCK`.
 */
export const now = (file) => Date.now() + readOffset(file);
