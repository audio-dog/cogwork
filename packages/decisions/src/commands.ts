import * as Argument from "effect/cli/Argument";
import * as Command from "effect/cli/Command";
import * as Flag from "effect/cli/Flag";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import type { PlatformError } from "effect/PlatformError";
import * as Predicate from "effect/Predicate";
import * as Stdio from "effect/Stdio";
import * as Stream from "effect/Stream";

import {
  areaCheckOf,
  inFeaturesOf,
  rowsTextReadOf,
  type Stage,
  stages,
  stopOf,
  textReadOf,
} from "./area-check.ts";
import { planFindings } from "./area-plan.ts";
import {
  readAreas,
  readAudits,
  readCommitsHeldBy,
  readDrafts,
  readMapChecks,
  readProofNames,
  readResults,
  readRowIndex,
  readSpecFiles,
  writeFile,
} from "./checkout.ts";
import { DecisionsError, GapsFound } from "./decisions-error.ts";
import { renderFindings } from "./finding.ts";
import { GitHub } from "./github.ts";
import { mapFindings } from "./map.ts";
import { printSpecFiles, servedIds } from "./printed-view.ts";
import {
  printedBodyOf,
  reportAll,
  reportPullRequest,
  reportSpec,
  reportTickets,
  ticketName,
} from "./report.ts";
import { type SpecName, specNames, specsOf } from "./row-index.ts";
import { Result, type Row } from "./row.ts";

const isAClosedPipe = ({ reason }: PlatformError) =>
  Predicate.hasProperty(reason.cause, "code") && reason.cause.code === "EPIPE";

// `console.log` does not wait for a pipe. The exit of the process then drops the end of a long report.
const writeOut = Effect.fn("Decisions.writeOut")(function* (text: string) {
  const stdio = yield* Stdio.Stdio;
  yield* Stream.run(Stream.make(`${text}\n`), stdio.stdout()).pipe(
    Effect.catchIf(isAClosedPipe, () => Effect.void),
    Effect.mapError((cause) => new DecisionsError({ message: `the output: ${cause.message}` })),
  );
});

const readLocalEvidence = (root: string) =>
  Effect.all(
    { index: readRowIndex(root), specFiles: readSpecFiles(root), results: readResults(root) },
    { concurrency: "unbounded" },
  );

const allRows = Effect.fn("Decisions.allRows")(function* (root: string) {
  const github = yield* GitHub;
  const [local, proofNames, tickets] = yield* Effect.all(
    [readLocalEvidence(root), readProofNames(root), github.tickets],
    { concurrency: "unbounded" },
  );
  const passedRuns = local.results.filter(Result.guards["live-run"]).filter(({ passed }) => passed);
  const commitsHeldBy = yield* readCommitsHeldBy(root, passedRuns);
  const now = yield* DateTime.now;
  const evidence = { ...local, proofNames, tickets };
  return { title: "All rows", evidence, findings: reportAll(evidence, { commitsHeldBy, now }) };
});

const readFileEvidence = (root: string) =>
  Effect.map(readLocalEvidence(root), (local) => ({ ...local, proofNames: [], tickets: [] }));

const oneSpec = (spec: SpecName) =>
  Effect.fn("Decisions.oneSpec")(function* (root: string) {
    const evidence = yield* readFileEvidence(root);
    return { title: `The ${spec} spec`, evidence, findings: reportSpec(evidence, spec) };
  });

const onePullRequest = (pullRequest: number) =>
  Effect.fn("Decisions.onePullRequest")(function* (root: string) {
    const github = yield* GitHub;
    const [local, proofNames, closed] = yield* Effect.all(
      [readLocalEvidence(root), readProofNames(root), github.pullRequest(pullRequest)],
      { concurrency: "unbounded" },
    );
    const closesABuildTicket = closed.closes.some(({ body }) => servedIds(body) !== undefined);
    const tickets = closesABuildTicket ? yield* github.tickets : closed.closes;
    const evidence = { ...local, proofNames, tickets };
    return {
      title: `Pull request ${pullRequest}`,
      evidence,
      findings: reportPullRequest(evidence, closed),
    };
  });

const draftTickets = (folder: string, spec: Option.Option<SpecName>) =>
  Effect.fn("Decisions.draftTickets")(function* (root: string) {
    const [local, tickets] = yield* Effect.all([readLocalEvidence(root), readDrafts(root, folder)], {
      concurrency: "unbounded",
    });
    const evidence = { ...local, proofNames: [], tickets };
    const { index } = evidence;
    const isInScope = (row: Row) =>
      Option.match(spec, { onNone: () => true, onSome: (name) => specsOf(index, row).includes(name) });
    return {
      title: `The draft tickets of ${folder}`,
      evidence,
      findings: reportTickets(evidence, index.rows.filter(isInScope)),
    };
  });

export interface ReportScope {
  readonly spec: Option.Option<SpecName>;
  readonly pullRequest: Option.Option<number>;
  readonly drafts: Option.Option<string>;
}

export const report = Effect.fn("Decisions.report")(function* (root: string, scope: ReportScope) {
  const hasASecondScope = Option.isSome(scope.spec) || Option.isSome(scope.drafts);
  const mixesAPullRequestWithAScope = Option.isSome(scope.pullRequest) && hasASecondScope;
  if (mixesAPullRequestWithAScope) {
    return yield* new DecisionsError({ message: "Give --pull-request with no other scope." });
  }
  const read = Option.firstSomeOf([
    Option.map(scope.drafts, (folder) => draftTickets(folder, scope.spec)),
    Option.map(scope.spec, oneSpec),
    Option.map(scope.pullRequest, onePullRequest),
  ]).pipe(Option.getOrElse(() => allRows));
  const { title, evidence, findings } = yield* read(root);
  yield* writeOut(renderFindings(`${title}, ${evidence.index.rows.length} row(s)`, findings));
  if (findings.length > 0) return yield* new GapsFound();
});

export const print = Effect.fn("Decisions.print")(function* (
  root: string,
  drafts: Option.Option<string> = Option.none(),
) {
  const github = yield* GitHub;
  const readTickets = Option.match(drafts, {
    onNone: () => github.tickets,
    onSome: (folder) => readDrafts(root, folder),
  });
  const [index, specFiles, tickets] = yield* Effect.all(
    [readRowIndex(root), readSpecFiles(root), readTickets],
    { concurrency: "unbounded" },
  );
  const staleFiles = printSpecFiles(index, specFiles).filter(({ text, printed }) => printed !== text);
  const printedBody = printedBodyOf(index, tickets);
  const staleTickets = tickets
    .values()
    .filter(({ open }) => open)
    .map((ticket) => ({ ticket, printed: printedBody(ticket) }))
    .filter(({ ticket, printed }) => printed !== ticket.body)
    .toArray();
  const writeTicket = ({ ticket, printed }: (typeof staleTickets)[number]) =>
    ticket.draft === undefined
      ? github.writeBody(ticket.number, printed)
      : writeFile(root, ticket.draft, printed);
  yield* Effect.forEach(staleFiles, ({ path, printed }) => writeFile(root, path, printed), {
    concurrency: "unbounded",
  });
  yield* Effect.forEach(staleTickets, writeTicket, { concurrency: 1 });
  yield* writeOut(
    [
      `Wrote ${staleFiles.length} spec file(s) and ${staleTickets.length} ticket body(ies).`,
      ...staleFiles.map(({ path }) => `  ${path}`),
      ...staleTickets.map(({ ticket }) => `  ${ticketName(ticket)}`),
    ].join("\n"),
  );
});

const readAreaEvidence = Effect.fn("Decisions.readAreaEvidence")(function* (
  root: string,
  drafts: Option.Option<string>,
) {
  const readTickets = Option.match(drafts, {
    onNone: () => Effect.succeed([]),
    onSome: (folder) => readDrafts(root, folder),
  });
  const [evidence, tickets, areas, audits] = yield* Effect.all(
    [readFileEvidence(root), readTickets, readAreas(root), readAudits(root)],
    { concurrency: "unbounded" },
  );
  return { evidence: { ...evidence, tickets }, areas, audits };
});

export const area = Effect.fn("Decisions.area")(function* (
  root: string,
  slug: string,
  stage: Stage,
  drafts: Option.Option<string> = Option.none(),
) {
  const areaEvidence = yield* readAreaEvidence(root, drafts);
  const named = areaEvidence.areas.find((each) => each.slug === slug);
  if (named === undefined) return yield* new DecisionsError({ message: `No area has the slug ${slug}.` });
  const findings = areaCheckOf(areaEvidence)(named, stage);
  const { index } = areaEvidence.evidence;
  const textRead = textReadOf(index);
  const inFeatures = inFeaturesOf(index, named);
  const digestLines =
    inFeatures.length === 0
      ? [`  the rows of the area  ${rowsTextReadOf(index, named)}`]
      : inFeatures.map((feature) => `  ${feature.id}  ${textRead(feature)}`);
  yield* writeOut(
    [
      renderFindings(`The area ${slug}, to the stage ${stage}`, findings),
      "",
      "The digest of the text that an auditor reads, for the key `read` of an audit record:",
      ...digestLines,
    ].join("\n"),
  );
  if (findings.length > 0) return yield* new GapsFound();
});

const stopText = (stop: ReturnType<typeof stopOf>) =>
  stop === undefined ? "closed" : `stops at ${stop.stage}: ${stop.findings.length} finding(s)`;

export const areas = Effect.fn("Decisions.areas")(function* (
  root: string,
  drafts: Option.Option<string> = Option.none(),
) {
  const areaEvidence = yield* readAreaEvidence(root, drafts);
  const plan = planFindings(areaEvidence);
  const check = areaCheckOf(areaEvidence);
  const stops = areaEvidence.areas.map((each) => ({ slug: each.slug, stop: stopOf(check, each) }));
  const width = Math.max(0, ...stops.map(({ slug }) => slug.length));
  yield* writeOut(
    [
      renderFindings(`The plan of ${areaEvidence.areas.length} area(s)`, plan),
      "",
      "The stage at which each area stops:",
      ...stops.map(({ slug, stop }) => `  ${slug.padEnd(width)}  ${stopText(stop)}`),
    ].join("\n"),
  );
  const isOpen = plan.length > 0 || stops.some(({ stop }) => stop !== undefined);
  if (isOpen) return yield* new GapsFound();
});

const repositoryRoot = (path: Path.Path) => path.resolve(import.meta.dirname, "../../..");

const draftsFlag = Flag.String("drafts").pipe(
  Flag.withDescription("A folder of draft tickets (*.md) to read in place of the issues of GitHub"),
  Flag.optional,
);

export const reportCommand = Command.make(
  "report",
  {
    spec: Flag.Literals("spec", specNames).pipe(
      Flag.withDescription('Only the rows of one spec, to the link "in a spec"'),
      Flag.optional,
    ),
    pullRequest: Flag.Int("pull-request").pipe(
      Flag.withDescription("Only the rows of the tickets that one pull request closes"),
      Flag.optional,
    ),
    drafts: draftsFlag,
  },
  (scope) => Effect.flatMap(Path.Path, (path) => report(repositoryRoot(path), scope)),
).pipe(Command.withDescription("Show the first broken link of each row. Exits with 1 on a gap."));

export const printCommand = Command.make("print", { drafts: draftsFlag }, ({ drafts }) =>
  Effect.flatMap(Path.Path, (path) => print(repositoryRoot(path), drafts)),
).pipe(
  Command.withDescription(
    "Write the rows into the spec files and into the bodies of the open build tickets.",
  ),
);

export const areaCommand = Command.make(
  "area",
  {
    slug: Argument.String("slug").pipe(Argument.withDescription("The slug of the area")),
    stage: Flag.Literals("stage", stages).pipe(
      Flag.withDescription("The stage that the area claims to have completed"),
      Flag.withDefault("audit"),
    ),
    drafts: draftsFlag,
  },
  ({ slug, stage, drafts }) =>
    Effect.flatMap(Path.Path, (path) => area(repositoryRoot(path), slug, stage, drafts)),
).pipe(Command.withDescription("Show what one area lacks to complete a stage. Exits with 1 on a gap."));

export const map = Effect.fn("Decisions.map")(function* (root: string, number: number) {
  const github = yield* GitHub;
  const [index, records, tickets] = yield* Effect.all(
    [readRowIndex(root), readMapChecks(root), github.mapTickets(number)],
    { concurrency: "unbounded" },
  );
  if (tickets.length === 0) {
    return yield* new DecisionsError({ message: `The issue ${number} has no sub-issue.` });
  }
  const findings = mapFindings(index, tickets, records);
  yield* writeOut(renderFindings(`The map ${number}, ${tickets.length} ticket(s)`, findings));
  if (findings.length > 0) return yield* new GapsFound();
});

export const mapCommand = Command.make(
  "map",
  { number: Argument.Int("number").pipe(Argument.withDescription("The issue of the map")) },
  ({ number }) => Effect.flatMap(Path.Path, (path) => map(repositoryRoot(path), number)),
).pipe(Command.withDescription("Show each closed ticket of the map that no record compares with the rows."));

export const areasCommand = Command.make("areas", { drafts: draftsFlag }, ({ drafts }) =>
  Effect.flatMap(Path.Path, (path) => areas(repositoryRoot(path), drafts)),
).pipe(
  Command.withDescription("Show what the split into areas lacks, and the stage at which each area stops."),
);
