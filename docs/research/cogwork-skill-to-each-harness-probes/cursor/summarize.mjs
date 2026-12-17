import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const scratch = process.argv[2] ?? process.env.SCRATCH;
const reportFiles = readdirSync(scratch)
  .filter((name) => name.startsWith("cursor-skill-"))
  .map((name) => join(scratch, name, "report.json"))
  .filter((file) => statSync(file, { throwIfNoEntry: false }) !== undefined)
  .sort((left, right) => statSync(left).mtimeMs - statSync(right).mtimeMs);

const countByFolder = (paths, root, depth) =>
  Object.entries(
    Object.groupBy(paths, (path) => path.replace(`${root}/`, "").split("/").slice(0, depth).join("/")),
  ).map(([folder, entries]) => `${folder} (${entries.length})`);

const pluginVersion = /\/[0-9a-f]{40}\//;

const summary = (report) => {
  const view = report.outcome.harness?.value;
  const context = view?.requestContext;
  const hasContext = context?.skills !== undefined;
  const skills = hasContext ? context.skills : [];
  const pluginCacheSkills = skills.filter((skill) => pluginVersion.test(skill));
  return {
    case: report.case,
    sdk: report.sdkVersion,
    settingSources: report.options.settingSources,
    home: report.options.home,
    turns: (report.outcome.turns ?? []).map((turn) => turn.error?.code ?? turn.status),
    workspacePaths: hasContext ? context.workspacePaths : undefined,
    skills: skills
      .filter((skill) => !pluginVersion.test(skill))
      .map((skill) => skill.replace("/SKILL.md", "")),
    pluginCacheSkills: pluginCacheSkills.length,
    packageSkillBodyInContext: hasContext ? context.skillHasBody : undefined,
    mcpFields: hasContext ? Object.keys(context.mcpFields) : undefined,
    mcpTools: view?.mcpState?.tools?.value?.filter((tool) => !tool.startsWith("plugin-")),
    mcpInstructions: hasContext ? context.mcpFields.mcpInstructions?.slice(0, 160) : undefined,
    mcpLog: report.mcpLog?.map((entry) =>
      entry.method === "initialize" ? `initialize ${JSON.stringify(entry.capabilities)}` : entry.method,
    ),
    sentOnWire: Object.entries(report.sentToService.contains)
      .filter(([, isPresent]) => isPresent)
      .map(([label]) => label),
    writtenCwd: report.written.cwd,
    writtenPackage: report.written.package,
    writtenFakeHome: report.written.fakeHome
      ? countByFolder(report.written.fakeHome, `${report.runDir}/home`, 2)
      : undefined,
  };
};

const hasHarnessView = (report) => report.outcome.harness !== undefined && report.sentToService !== undefined;

const latestOfEachCase = (reports) => [
  ...new Map(reports.map((report) => [`${report.case}@${report.sdkVersion}`, report])).values(),
];

const reports = reportFiles.map((file) => JSON.parse(readFileSync(file, "utf8"))).filter(hasHarnessView);
process.stdout.write(
  `${latestOfEachCase(reports)
    .map((report) => JSON.stringify(summary(report)))
    .join("\n")}\n`,
);
