import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const fixture = (path) => fileURLToPath(new URL(path, import.meta.url));
const codeWordIn = (file) => readFileSync(file, "utf8").match(/[A-Z]+-\d{4}/)[0];

const stackSource = fixture("./skill/cogwork-probe-stack");
const relationsSource = fixture("./skill-with-file/cogwork-probe-relations");

export const pluginName = "cogwork";

export const skills = {
  stack: {
    name: "cogwork-probe-stack",
    source: stackSource,
    codeWord: codeWordIn(join(stackSource, "SKILL.md")),
    question: "What is the Cogwork stack code word?",
  },
  relations: {
    name: "cogwork-probe-relations",
    source: relationsSource,
    codeWord: codeWordIn(join(relationsSource, "reference.md")),
    question: "What is the Cogwork relations code word?",
  },
};

export const stageOneFolder = (root) => {
  const skillsFolder = join(root, ".agents", "skills");
  mkdirSync(join(root, ".claude-plugin"), { recursive: true });
  writeFileSync(
    join(root, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: pluginName, skills: "./.agents/skills" }),
  );
  Object.values(skills).forEach(({ name, source }) =>
    cpSync(source, join(skillsFolder, name), { recursive: true }),
  );
  return { root, skillsFolder };
};

export const redact = (text) =>
  Object.values(skills).reduce((clean, { codeWord }) => clean.replaceAll(codeWord, "<CODE WORD>"), text);
