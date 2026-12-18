import { readdirSync, readFileSync, statSync } from "node:fs";
import { userInfo } from "node:os";
import { join } from "node:path";

const scratchFolders = process.argv.length > 2 ? process.argv.slice(2) : [process.env.SCRATCH];
const casePattern = new RegExp(process.env.CASES ?? "");
const home = userInfo().homedir;
const homeInProjectName = home.slice(1).replaceAll("/", "-");

const reports = scratchFolders
  .flatMap((scratch) =>
    readdirSync(scratch)
      .filter((name) => name.startsWith("cursor-skill-"))
      .map((name) => join(scratch, name, "report.json")),
  )
  .filter((file) => statSync(file, { throwIfNoEntry: false }) !== undefined)
  .sort((left, right) => statSync(left).mtimeMs - statSync(right).mtimeMs)
  .map((file) => JSON.parse(readFileSync(file, "utf8")))
  .filter((report) => casePattern.test(report.case));

const summary = (report) => {
  const short = (text) =>
    String(text)
      .replaceAll(report.runDir, "<run>")
      .replaceAll(report.runDir.replace(/^\/tmp\//, "/private/tmp/"), "<run>")
      .replaceAll(home, "~")
      .replaceAll(homeInProjectName, "<home>");
  const turn = ({
    prompt,
    status,
    error,
    hasCodeWord,
    codeWordsInReply = hasCodeWord ? ["stack"] : [],
    hasInstructionsMarker,
    toolCalls,
    reply,
  }) => ({
    prompt: short(prompt).slice(0, 120),
    status: error?.code ?? status,
    codeWordsInReply,
    hasInstructionsMarker,
    toolCalls: toolCalls.map(({ tool, status: callStatus, args }) => `${tool} ${callStatus} ${short(args)}`),
    reply: short(reply).slice(0, 500),
  });
  return {
    case: report.case,
    sdk: report.sdkVersion,
    model: report.model,
    runFolder: report.runDir.startsWith(home) ? "below the home folder" : "below /tmp",
    settingSources: report.options.settingSources,
    sandbox: report.options.sandbox,
    autoReview: report.options.autoReview,
    approvalHandler: report.options.approvalHandler,
    turns: (report.outcome.turns ?? []).map(turn),
    approvalRequests: report.approvals.map(
      ({ kind, target, approved, reason }) =>
        `${kind} ${approved ? "approved" : "rejected"} ${short(target)}${reason ? ` (${short(reason)})` : ""}`,
    ),
    skillsInRequestContext: report.outcome.harness?.value?.requestContext?.skills,
    mcpRequests: report.mcpLog?.map((entry) => (entry.name ? `${entry.method} ${entry.name}` : entry.method)),
    writtenCwd: report.written.cwd.map(short),
    writtenSkillRoot: report.written.package.map(short),
    writtenOutsideTheWorkspace: report.written.outside?.map(short),
    writtenCursorConfig: report.written.realCursorConfig.map((path) =>
      short(path).replaceAll(/agent-[0-9a-f-]{36}/g, "agent-<id>"),
    ),
    writtenHomeTop: report.written.realHomeTop.map(short),
  };
};

process.stdout.write(`${reports.map((report) => JSON.stringify(summary(report))).join("\n")}\n`);
