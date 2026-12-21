// PROTOTYPE (#1782), not for a pull request. The fields that change between
// two live runs of one case, in what the adapter sends.
//   node fake/changed-fields.mjs <recording of run 1> <recording of run 2>
import { readFileSync } from "node:fs";

const entriesOf = (path) =>
  readFileSync(path, "utf8")
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => JSON.parse(line));

const parsed = (line) => {
  try {
    return JSON.parse(line);
  } catch {
    return line;
  }
};

/** What the adapter sent in one entry: the arguments, a line of stdio, a call of the SDK, or the answer of a callback. */
const sentOf = ({ type, at, line, ...rest }) => (line === undefined ? rest : parsed(line));

const sentEntries = (entries) => entries.filter(({ type }) => type === "start" || type === "out").map(sentOf);

const isBranch = (value) => typeof value === "object" && value !== null;

const changedPaths = (left, right, path = "") => {
  if (!isBranch(left) || !isBranch(right)) return Object.is(left, right) ? [] : [{ path, left, right }];
  return [...new Set([...Object.keys(left), ...Object.keys(right)])].flatMap((key) =>
    changedPaths(left[key], right[key], Array.isArray(left) ? `${path}[${key}]` : `${path}.${key}`),
  );
};

const shapeOf = (entries) => entries.slice(1).map(({ type }) => type[0]).join("");

const [first, second] = process.argv.slice(2).map(entriesOf);
const [sentFirst, sentSecond] = [sentEntries(first), sentEntries(second)];
const changes = sentFirst.flatMap((sent, index) =>
  changedPaths(sent, sentSecond[index]).map((change) => ({ sent: index, ...change })),
);

console.log(
  JSON.stringify(
    {
      entries: [first.length - 1, second.length - 1],
      sent: [sentFirst.length, sentSecond.length],
      sameOrderOfEntryTypes: shapeOf(first) === shapeOf(second),
      changedFields: [...new Set(changes.map(({ path }) => path))],
      changes,
    },
    null,
    1,
  ),
);
