import { stripVTControlCharacters } from "node:util";

interface ReportResult {
  readonly status?: string;
  readonly error?: { readonly message?: string };
  readonly attachments: ReadonlyArray<{
    readonly name: string;
    readonly contentType: string;
    readonly path?: string;
  }>;
}

interface ReportSuite {
  readonly specs: ReadonlyArray<{
    readonly title: string;
    readonly tests: ReadonlyArray<{ readonly results: ReadonlyArray<ReportResult> }>;
  }>;
  readonly suites?: ReadonlyArray<ReportSuite>;
}

/** The parts of the JSON report of Playwright that a proof reads. */
export interface Report {
  readonly suites: ReadonlyArray<ReportSuite>;
}

export interface Capture {
  readonly label: string;
  readonly path: string;
}

export interface SideResult {
  readonly sha: string;
  /** `error`: the scenario did not reach its assertion, so the run says nothing about the behaviour. */
  readonly status: "passed" | "failed" | "error";
  /** For `error`: `app` when no test ran, `scenario` when the test stopped before its assertion. */
  readonly stopped: "app" | "scenario" | undefined;
  readonly title: string;
  readonly message: string | undefined;
  readonly captures: ReadonlyArray<Capture>;
}

const specsOf = (suite: ReportSuite): ReportSuite["specs"] => [
  ...suite.specs,
  ...(suite.suites ?? []).flatMap(specsOf),
];

const couldNotStart = (sha: string, message: string) =>
  ({
    sha,
    status: "error",
    stopped: "app",
    title: "",
    message,
    captures: [],
  }) satisfies SideResult;

// Only a failed `expect` shows the bug. A control that the scenario did not find shows nothing.
const failedExpectation = /expect\(|Expect "/;

const statusOf = (result: ReportResult, message: string | undefined) => {
  if (result.status === "passed") return "passed";
  if (message !== undefined && failedExpectation.test(message)) return "failed";
  return "error";
};

const messageOf = (result: ReportResult) => {
  const message = result.error?.message;
  if (message !== undefined) return stripVTControlCharacters(message).trim();
  if (result.status === "passed") return undefined;
  return `the test ended ${result.status ?? "without a status"}`;
};

export const readSide = (sha: string, report: Report | undefined) => {
  if (report === undefined) return couldNotStart(sha, "Playwright wrote no report");
  const executed = report.suites
    .flatMap(specsOf)
    .flatMap((spec) => spec.tests.map((test) => ({ title: spec.title, result: test.results.at(-1) })));
  const [only] = executed;
  if (executed.length !== 1 || only?.result === undefined) {
    return couldNotStart(
      sha,
      `the scenario file ran ${executed.length} tests, and a proof needs exactly one`,
    );
  }
  const message = messageOf(only.result);
  const status = statusOf(only.result, message);
  return {
    sha,
    status,
    stopped: status === "error" ? "scenario" : undefined,
    title: only.title,
    message,
    captures: only.result.attachments.flatMap(({ name, contentType, path }) =>
      contentType === "image/png" && path !== undefined ? [{ label: name, path }] : [],
    ),
  } satisfies SideResult;
};

const short = (sha: string) => sha.slice(0, 10);

const stoppedAdvice = {
  app: " Start the app of that commit and find why it does not start.",
  scenario: " The app ran, and the scenario stopped before its assertion. Correct the scenario.",
};

const behaviourVerdict = (base: SideResult, head: SideResult) => {
  const baseSha = `\`${short(base.sha)}\``;
  const headSha = `\`${short(head.sha)}\``;
  if (base.status === "failed" && head.status === "passed") {
    return `Proven: the scenario fails on base ${baseSha} and passes on head ${headSha}.`;
  }
  if (base.status === "failed") {
    return `Not proven: the scenario fails on base ${baseSha} and fails on head ${headSha} too.`;
  }
  if (head.status === "passed") {
    return `Not proven: the scenario passes on base ${baseSha} too, so it does not show the bug.`;
  }
  return `Not proven: the scenario passes on base ${baseSha} and fails on head ${headSha}, so the change breaks it.`;
};

const verdictOf = (base: SideResult, head: SideResult) => {
  const broken = [
    { side: "base", result: base },
    { side: "head", result: head },
  ].find(({ result }) => result.status === "error");
  if (broken === undefined) return behaviourVerdict(base, head);
  const { side, result } = broken;
  const advice = result.stopped === undefined ? "" : stoppedAdvice[result.stopped];
  return `Not proven: the scenario did not run on ${side} \`${short(result.sha)}\` (${result.message ?? "unknown error"}).${advice}`;
};

const outcomeLabels = { passed: "✅ passed", failed: "❌ failed", error: "⚠️ did not run" };

const outcomeCell = (result: SideResult) => {
  if (result.message === undefined) return outcomeLabels[result.status];
  const message = result.message.replaceAll("|", "\\|").replaceAll(/\n+/g, "<br>");
  return `${outcomeLabels[result.status]}<br>${message}`;
};

const exitCodes = { app: 2, scenario: 3 };

const exitCodeOf = (proven: boolean, stopped: SideResult["stopped"]) => {
  if (proven) return 0;
  if (stopped === undefined) return 1;
  return exitCodes[stopped];
};

/** `link` gives the address that the Markdown shows for a capture, for example a path or a URL. */
export const buildProof = (base: SideResult, head: SideResult, link: (path: string) => string) => {
  const proven = base.status === "failed" && head.status === "passed";
  const stopped = [base, head].find((result) => result.status === "error")?.stopped;
  const labels = [...new Set([...base.captures, ...head.captures].map(({ label }) => label))];
  const captureCell = (side: string, result: SideResult, label: string) => {
    const capture = result.captures.find((candidate) => candidate.label === label);
    if (capture === undefined) return "";
    return `![${side} ${short(result.sha)}: ${label}](${link(capture.path)})`;
  };
  const verdict = verdictOf(base, head);
  const markdown = [
    `### Scenario: ${head.title || base.title}`,
    "",
    `**${verdict}**`,
    "",
    `|  | Base \`${short(base.sha)}\` | Head \`${short(head.sha)}\` |`,
    "| --- | --- | --- |",
    `| Result | ${outcomeCell(base)} | ${outcomeCell(head)} |`,
    ...labels.map(
      (label) => `| ${label} | ${captureCell("Base", base, label)} | ${captureCell("Head", head, label)} |`,
    ),
    "",
  ].join("\n");
  return {
    proven,
    /** 0: proven. 1: not proven. 2: the app did not start. 3: the scenario stopped before its assertion. */
    exitCode: exitCodeOf(proven, stopped),
    verdict,
    markdown,
    base,
    head,
  };
};
