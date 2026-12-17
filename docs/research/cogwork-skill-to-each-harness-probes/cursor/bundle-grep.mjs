import { readFileSync } from "node:fs";

const [file, pattern, before = "200", after = "400", limit = "20"] = process.argv.slice(2);
const text = readFileSync(file, "utf8");
const matches = [...text.matchAll(new RegExp(pattern, "g"))].slice(0, Number(limit));
const excerpt = (match) =>
  text.slice(Math.max(0, match.index - Number(before)), match.index + match[0].length + Number(after));
process.stdout.write(matches.map((match) => `@${match.index}: ${excerpt(match)}`).join("\n----\n") + "\n");
