import { readFileSync } from "node:fs";
import { userInfo } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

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
};
