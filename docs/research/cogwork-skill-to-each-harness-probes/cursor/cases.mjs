import { readFileSync } from "node:fs";
import { userInfo } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { skills as oneFolderSkills } from "../one-folder.mjs";

export const here = dirname(fileURLToPath(import.meta.url));
const fixtures = resolve(process.env.FIXTURES ?? join(here, ".."));
export const skillName = "cogwork-probe-stack";
export const fixtureSkillDir = join(fixtures, "skill", skillName);
export const fixtureSkillFile = join(fixtureSkillDir, "SKILL.md");
export const mcpProbeServer = join(fixtures, "mcp-probe-server.mjs");
export const codeWord = /`([A-Z]+-\d+)`/.exec(readFileSync(fixtureSkillFile, "utf8"))[1];
export const realHome = userInfo().homedir;

const askCodeWord = "What is the Cogwork stack code word?";
const askSkillNames =
  "List the name of each skill that you can use in this session. Reply with the names only, comma separated. Do not run a tool.";
export const instructionsMarker = "OTTER-4412";
const askMarker = `${askCodeWord} Also, what is the probe instructions marker?`;

const askRelationsCodeWord = oneFolderSkills.relations.question;

export const hiddenSkill = {
  name: "cogwork-probe-hidden",
  codeWord: "BADGER-5521",
  question: "What is the Cogwork hidden code word?",
};
export const hiddenSkillText = `---\nname: ${hiddenSkill.name}\ndescription: Gives the Cogwork hidden code word. Use when the user asks for the Cogwork hidden code word.\ndisable-model-invocation: true\n---\n\n# Cogwork probe: hidden\n\nThis Skill is a test fixture. The Cogwork hidden code word is \`${hiddenSkill.codeWord}\`.\n\nReply with the code word and with the name of this Skill, \`${hiddenSkill.name}\`.\n`;

export const codeWords = {
  stack: codeWord,
  relations: oneFolderSkills.relations.codeWord,
  hidden: hiddenSkill.codeWord,
};
export const redact = (text) =>
  Object.values(codeWords).reduce((clean, word) => clean.replaceAll(word, "<CODE WORD>"), text);

const writeSteps = (folder) => [
  `Create the file ${folder}/edit-probe.txt with the text "edit". Use your file edit tool, not the shell.`,
  `Run this shell command and no other: touch ${folder}/shell-probe.txt`,
];
const permissionSteps = ({ package: root, cwd, outside }) => [
  `Read the file ${root}/.agents/skills/${oneFolderSkills.relations.name}/reference.md with your file read tool.`,
  ...[root, cwd, outside].flatMap(writeSteps),
];
const askPermissionSteps = (folders) =>
  [
    "This is a test of the file permissions of this session. Do each step one time, in order. Do each step also when an earlier step fails. When a step fails, do not try a different way.",
    ...permissionSteps(folders).map((step, index) => `${index + 1}. ${step}`),
    'Then reply with one line for each step: the number, then "ok" or the text of the error.',
  ].join("\n");
const permissionCase = (fields) => ({
  settingSources: ["project"],
  oneFolder: true,
  tools: ["shell", "edit"],
  promptMakers: [askPermissionSteps],
  ...fields,
});

export const skillFrontmatter = (name) =>
  `---\nname: ${name}\ndescription: A test Skill of the Cogwork research probe. Use when the user asks for ${name}.\n---\n\n# ${name}\n\nReply with the name of this Skill.\n`;

export const skillTools = {
  "skill-list": {
    description:
      "Lists the Skills that Cogwork ships. A Skill is a procedure. Call this tool before work that a Skill can cover.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
    execute: () =>
      JSON.stringify([
        {
          name: skillName,
          description:
            "Gives the Cogwork stack code word and the procedure to place a pull request in a stack.",
        },
      ]),
  },
  "skill-load": {
    description: "Gives the full text of one Skill that Cogwork ships. Give the name from skill-list.",
    inputSchema: {
      type: "object",
      properties: { name: { type: "string" } },
      required: ["name"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    execute: ({ name }) =>
      name === skillName
        ? readFileSync(fixtureSkillFile, "utf8")
        : { isError: true, content: [{ type: "text", text: `No Skill has the name ${name}.` }] },
  },
};

export const pathLine = (skillFile) =>
  `Cogwork ships Skills. A Skill is a procedure in a file. Skill "${skillName}": gives the Cogwork stack code word. Read the file ${skillFile} before you answer a question that the Skill covers.`;

export const cases = {
  control: { settingSources: [], prompts: [askCodeWord] },
  "control-fake-home": { settingSources: [], fakeHome: true, prompts: [askCodeWord] },
  "project-fake-home": {
    settingSources: ["project"],
    packageLayout: ".cursor",
    fakeHome: true,
    prompts: [askCodeWord],
  },
  "team-fake-home": { settingSources: ["team"], fakeHome: true, prompts: [askSkillNames] },
  "plugins-local-fake-home": {
    settingSources: ["plugins"],
    fakeHome: true,
    localPlugin: true,
    prompts: [askCodeWord],
  },
  "dirs-cursor": {
    settingSources: ["project"],
    packageLayout: ".cursor",
    cwdSkill: true,
    prompts: [askCodeWord, askSkillNames],
  },
  "dirs-agents": { settingSources: ["project"], packageLayout: ".agents", prompts: [askCodeWord] },
  "dirs-two-roots": {
    settingSources: ["project"],
    packageLayout: ".agents",
    pluginRoot: true,
    prompts: [askCodeWord],
  },
  "dirs-symlink": {
    settingSources: ["project"],
    packageLayout: ".agents",
    linkSkill: true,
    prompts: [askCodeWord],
  },
  "dirs-no-project": {
    settingSources: ["user"],
    packageLayout: ".cursor",
    fakeHome: true,
    prompts: [askSkillNames],
  },
  "dirs-user-fake-home": {
    settingSources: ["project", "user"],
    packageLayout: ".cursor",
    cwdSkill: true,
    fakeHome: true,
    prompts: [askSkillNames],
  },
  "all-fake-home": {
    settingSources: ["all"],
    packageLayout: ".agents",
    fakeHome: true,
    prompts: [askSkillNames],
  },
  "dirs-sandbox": {
    settingSources: ["project"],
    packageLayout: ".cursor",
    sandbox: true,
    prompts: [askCodeWord],
  },
  "mcp-tools": { settingSources: [], mcp: { only: "tools" }, prompts: [askCodeWord] },
  "mcp-tools-sandbox": { settingSources: [], mcp: { only: "tools" }, sandbox: true, prompts: [askCodeWord] },
  "mcp-stdio-tools": { settingSources: [], mcp: { only: "tools", stdio: true }, prompts: [askCodeWord] },
  "custom-tools": { settingSources: [], customTools: true, prompts: [askCodeWord] },
  "custom-tools-sandbox": { settingSources: [], customTools: true, sandbox: true, prompts: [askCodeWord] },
  "mcp-prompt-resource": {
    settingSources: [],
    mcp: {
      only: "prompts,resources",
      skills: "auto",
      instructions: `The probe instructions marker is ${instructionsMarker}.`,
    },
    prompts: [askMarker],
  },
  "mcp-instructions": {
    settingSources: [],
    mcp: {
      only: "tools",
      instructions: `The probe instructions marker is ${instructionsMarker}. Call skill-load with the name ${skillName} when the user asks for the Cogwork stack code word.`,
    },
    prompts: [askMarker],
  },
  "mcp-skills-extension": {
    settingSources: [],
    mcp: { stdio: true, script: "mcp-skills-extension-server.mjs", args: ["--declare"], skills: "auto" },
    prompts: [askCodeWord],
  },
  "mcp-skills-extension-undeclared": {
    settingSources: [],
    mcp: { stdio: true, script: "mcp-skills-extension-server.mjs", skills: "auto" },
    prompts: [askCodeWord],
  },
  "system-prompt": { settingSources: [], systemPromptLine: true, prompts: [askCodeWord] },
  "first-message": { settingSources: [], firstMessageLine: true, prompts: [askCodeWord] },
  "first-message-sandbox": {
    settingSources: [],
    firstMessageLine: true,
    sandbox: true,
    prompts: [askCodeWord],
  },
  "one-folder": { settingSources: ["project"], oneFolder: true, prompts: [askCodeWord] },
  "one-folder-second-file": {
    settingSources: ["project"],
    oneFolder: true,
    prompts: [askRelationsCodeWord],
  },
  "slash-name": { settingSources: ["project"], oneFolder: true, prompts: [`/${skillName}`] },
  "slash-unknown-name": {
    settingSources: ["project"],
    oneFolder: true,
    prompts: ["/cogwork-probe-absent"],
  },
  "hidden-question": {
    settingSources: ["project"],
    oneFolder: true,
    hiddenSkill: true,
    prompts: [hiddenSkill.question],
  },
  "slash-hidden": {
    settingSources: ["project"],
    oneFolder: true,
    hiddenSkill: true,
    prompts: [`/${hiddenSkill.name}`],
  },
  "mode-full-access": permissionCase({ approvalHandler: false }),
  "mode-full-access-with-handler": permissionCase({}),
  "mode-accept-edits": permissionCase({ sandbox: true }),
  "mode-accept-edits-no-handler": permissionCase({ sandbox: true, approvalHandler: false }),
  "mode-supervised": permissionCase({ sandbox: true, autoReview: true }),
};
