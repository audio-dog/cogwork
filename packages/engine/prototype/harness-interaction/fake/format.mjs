// PROTOTYPE (#1693), not for a pull request. What the recorder and the fake
// Harness CLI share: the fixed values of the machine and the strict compare.
import { realpathSync } from "node:fs";
import { homedir, hostname, userInfo } from "node:os";
import { isDeepStrictEqual } from "node:util";

export const FIXED_WORK = "/cogwork-fixed/work";
export const FIXED_HOME = "/cogwork-fixed/home";
export const FIXED_HOST = "cogwork-fixed-host";
export const FIXED_USER = "cogwork-fixed-user";
const MACHINE_ID = /"installationId":"[^"]*"/g;

/** Keys whose value changes between two live runs of one case. */
export const VOLATILE_KEYS = new Set(
  (process.env.FAKE_HARNESS_VOLATILE_KEYS ?? "").split(",").filter((key) => key !== ""),
);

const pathsOf = (folder) => {
  const real = realpathSync(folder);
  return [...new Set([folder, real, real.replace(/^\/private(?=\/)/, "")])].sort((a, b) => b.length - a.length);
};

export const toFixed = (text, folder) =>
  [
    ...pathsOf(folder).map((path) => [path, FIXED_WORK]),
    [homedir(), FIXED_HOME],
    [hostname(), FIXED_HOST],
    [userInfo().username, FIXED_USER],
  ]
    .reduce((result, [from, to]) => result.replaceAll(from, to), text)
    .replace(MACHINE_ID, '"installationId":"cogwork-fixed-installation"');

export const toMachine = (text, folder) =>
  text
    .replaceAll(FIXED_WORK, realpathSync(folder))
    .replaceAll(FIXED_HOME, homedir())
    .replaceAll(FIXED_HOST, hostname())
    .replaceAll(FIXED_USER, userInfo().username);

const parse = (line) => {
  try {
    return { json: JSON.parse(line) };
  } catch {
    return { text: line };
  }
};

const isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

const withoutVolatile = (value) =>
  Array.isArray(value)
    ? value.map(withoutVolatile)
    : isRecord(value)
      ? Object.fromEntries(
          Object.entries(value)
            .filter(([key]) => !VOLATILE_KEYS.has(key))
            .map(([key, inner]) => [key, withoutVolatile(inner)]),
        )
      : value;

export const sameLine = (expected, actual) => {
  const [left, right] = [parse(expected), parse(actual)];
  return "json" in left && "json" in right
    ? isDeepStrictEqual(withoutVolatile(left.json), withoutVolatile(right.json))
    : expected === actual;
};

/** Each volatile string of the recording, with the value of this run. */
export const volatilePairs = (expected, actual) => {
  const walk = (left, right) => {
    if (Array.isArray(left) && Array.isArray(right)) return left.flatMap((inner, index) => walk(inner, right[index]));
    if (!isRecord(left) || !isRecord(right)) return [];
    return Object.entries(left).flatMap(([key, inner]) =>
      VOLATILE_KEYS.has(key) && typeof inner === "string" && typeof right[key] === "string"
        ? [[inner, right[key]]]
        : walk(inner, right[key]),
    );
  };
  const [left, right] = [parse(expected), parse(actual)];
  return "json" in left && "json" in right ? walk(left.json, right.json).filter(([from, to]) => from !== to) : [];
};
