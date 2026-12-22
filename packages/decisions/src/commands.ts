import * as Argument from "effect/cli/Argument";
import * as Command from "effect/cli/Command";
import * as Flag from "effect/cli/Flag";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Stdio from "effect/Stdio";
import * as Stream from "effect/Stream";

import { areaCheckOf, type Stage, stages, stopOf, textReadOf } from "./area-check.ts";
import { planFindings } from "./area-plan.ts";
import { sourceFilesOf } from "./area.ts";
import {
  readAreas,
  readAudits,
  readCommitsHeldBy,
  readProofNames,
  readResults,
  readRootFiles,
  readRowIndex,
  readSpecFiles,
  writeFile,
} from "./checkout.ts";
import { DecisionsError, GapsFound } from "./decisions-error.ts";
import { type Finding, renderFindings } from "./finding.ts";
import { GitHub } from "./github.ts";
import { printSpecFiles, printTicketBody } from "./printed-view.ts";
import { reportAll, reportPullRequest, reportSpec } from "./report.ts";
import { rowsOf, type SpecName, specNames } from "./row-index.ts";
import { type Feature, Result, Row } from "./row.ts";

const isInFeature = (row: Row): row is Feature => Row.guards.feature(row) && row.answer === "In";

// `console.log` does not wait for a pipe. The exit of the process then drops the end of a long report.
const writeOut = Effect.fn("Decisions.writeOut")(function* (text: string) {
  const stdio = yield* Stdio.Stdio;
  yield* Stream.run(Stream.make(`${text}\n`), stdio.stdout()).pipe(
    Effect.mapError((cause) => new DecisionsError({ message: `stdout: ${cause.message}` })),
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

const oneSpec = (spec: SpecName) =>
  Effect.fn("Decisions.oneSpec")(function* (root: string) {
    const local = yield* readLocalEvidence(root);
    const evidence = { ...local, proofNames: [], tickets: [] };
    return { title: `The ${spec} spec`, evidence, findings: reportSpec(evidence, spec) };
  });

const onePullRequest = (pullRequest: number) =>
  Effect.fn("Decisions.onePullRequest")(function* (root: string) {
    const github = yield* GitHub;
    const [local, proofNames, tickets] = yield* Effect.all(
      [readLocalEvidence(root), readProofNames(root), github.ticketsClosedBy(pullRequest)],
      { concurrency: "unbounded" },
    );
    const evidence = { ...local, proofNames, tickets };
    return {
      title: `Pull request ${pullRequest}`,
      evidence,
      findings: reportPullRequest(evidence, tickets),
    };
  });

export const report = Effect.fn("Decisions.report")(function* (
  root: string,
  scope: { readonly spec: Option.Option<SpecName>; readonly pullRequest: Option.Option<number> },
) {
  if (Option.isSome(scope.spec) && Option.isSome(scope.pullRequest)) {
    return yield* new DecisionsError({ message: "Give --spec or --pull-request, and not the two." });
  }
  const read = Option.map(scope.spec, oneSpec).pipe(
    Option.orElse(() => Option.map(scope.pullRequest, onePullRequest)),
    Option.getOrElse(() => allRows),
  );
  const { title, evidence, findings } = yield* read(root);
  yield* writeOut(renderFindings(`${title}, ${evidence.index.rows.length} row(s)`, findings));
  if (findings.length > 0) return yield* new GapsFound();
});

export const print = Effect.fn("Decisions.print")(function* (root: string) {
  const github = yield* GitHub;
  const [index, specFiles, tickets] = yield* Effect.all(
    [readRowIndex(root), readSpecFiles(root), github.tickets],
    { concurrency: "unbounded" },
  );
  const staleFiles = printSpecFiles(index, specFiles).filter(({ text, printed }) => printed !== text);
  const staleTickets = tickets
    .values()
    .filter(({ open }) => open)
    .map(({ number, body }) => ({ number, body, printed: printTicketBody(index, body) }))
    .filter(({ body, printed }) => printed !== body)
    .toArray();
  yield* Effect.forEach(staleFiles, ({ path, printed }) => writeFile(root, path, printed), {
    concurrency: "unbounded",
  });
  yield* Effect.forEach(staleTickets, ({ number, printed }) => github.writeBody(number, printed), {
    concurrency: 1,
  });
  yield* writeOut(
    [
      `Wrote ${staleFiles.length} spec file(s) and ${staleTickets.length} ticket body(ies).`,
      ...staleFiles.map(({ path }) => `  ${path}`),
      ...staleTickets.map(({ number }) => `  #${number}`),
    ].join("\n"),
  );
});

const readAreaEvidence = Effect.fn("Decisions.readAreaEvidence")(function* (root: string) {
  const [local, areas, audits, roots] = yield* Effect.all(
    [readLocalEvidence(root), readAreas(root), readAudits(root), readRootFiles(root)],
    { concurrency: "unbounded" },
  );
  return {
    evidence: { ...local, proofNames: [], tickets: [] },
    areas,
    audits,
    files: sourceFilesOf(roots, local.index.rows),
  };
});

export const area = Effect.fn("Decisions.area")(function* (root: string, slug: string, stage: Stage) {
  const areaEvidence = yield* readAreaEvidence(root);
  const named = areaEvidence.areas.find((each) => each.slug === slug);
  if (named === undefined) return yield* new DecisionsError({ message: `No area has the slug ${slug}.` });
  const findings = areaCheckOf(areaEvidence)(named, stage);
  const { index } = areaEvidence.evidence;
  const textRead = textReadOf(index, areaEvidence.areas);
  const inFeatures = rowsOf(index, named.features).filter(isInFeature);
  yield* writeOut(
    [
      renderFindings(`The area ${slug}, to the stage ${stage}`, findings),
      "",
      "The text of each In feature, for the key `read` of an audit record:",
      ...inFeatures.map((feature) => `  ${feature.id}  ${textRead(feature)}`),
    ].join("\n"),
  );
  if (findings.length > 0) return yield* new GapsFound();
});

const renderStop =
  (width: number) =>
  (slug: string, stop: { readonly stage: Stage; readonly findings: ReadonlyArray<Finding> } | undefined) =>
    `  ${slug.padEnd(width)}  ${stop === undefined ? "closed" : `stops at ${stop.stage}: ${stop.findings.length} finding(s)`}`;

export const areas = Effect.fn("Decisions.areas")(function* (root: string) {
  const areaEvidence = yield* readAreaEvidence(root);
  const plan = planFindings(areaEvidence.evidence, areaEvidence.areas, areaEvidence.files);
  const check = areaCheckOf(areaEvidence);
  const stops = areaEvidence.areas.map((each) => ({ slug: each.slug, stop: stopOf(check, each) }));
  const render = renderStop(Math.max(0, ...stops.map(({ slug }) => slug.length)));
  yield* writeOut(
    [
      renderFindings(`The plan of ${areaEvidence.areas.length} area(s)`, plan),
      "",
      "The stage at which each area stops:",
      ...stops.map(({ slug, stop }) => render(slug, stop)),
    ].join("\n"),
  );
  const isOpen = plan.length > 0 || stops.some(({ stop }) => stop !== undefined);
  if (isOpen) return yield* new GapsFound();
});

const repositoryRoot = (path: Path.Path) => path.resolve(import.meta.dirname, "../../..");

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
  },
  (scope) => Effect.flatMap(Path.Path, (path) => report(repositoryRoot(path), scope)),
).pipe(Command.withDescription("Show the first broken link of each row. Exits with 1 on a gap."));

export const printCommand = Command.make("print", {}, () =>
  Effect.flatMap(Path.Path, (path) => print(repositoryRoot(path))),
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
  },
  ({ slug, stage }) => Effect.flatMap(Path.Path, (path) => area(repositoryRoot(path), slug, stage)),
).pipe(Command.withDescription("Show what one area lacks to complete a stage. Exits with 1 on a gap."));

export const areasCommand = Command.make("areas", {}, () =>
  Effect.flatMap(Path.Path, (path) => areas(repositoryRoot(path))),
).pipe(
  Command.withDescription("Show what the split into areas lacks, and the stage at which each area stops."),
);
