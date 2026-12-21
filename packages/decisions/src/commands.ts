import * as Command from "effect/cli/Command";
import * as Flag from "effect/cli/Flag";
import * as Console from "effect/Console";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Path from "effect/Path";

import {
  readCommitsHeldBy,
  readProofNames,
  readResults,
  readRowIndex,
  readSpecFiles,
  writeFile,
} from "./checkout.ts";
import { DecisionsError, GapsFound } from "./decisions-error.ts";
import { renderFindings } from "./finding.ts";
import { GitHub } from "./github.ts";
import { printSpecFile, printTicketBody } from "./printed-view.ts";
import { reportAll, reportPullRequest, reportSpec } from "./report.ts";
import { type SpecName, specNames } from "./row-index.ts";
import { Result } from "./row.ts";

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
  yield* Console.log(renderFindings(`${title}, ${evidence.index.rows.length} row(s)`, findings));
  if (findings.length > 0) return yield* new GapsFound();
});

export const print = Effect.fn("Decisions.print")(function* (root: string) {
  const github = yield* GitHub;
  const [index, specFiles, tickets] = yield* Effect.all(
    [readRowIndex(root), readSpecFiles(root), github.tickets],
    { concurrency: "unbounded" },
  );
  const staleFiles = specFiles
    .values()
    .map(({ path, text }) => ({ path, text, printed: printSpecFile(index, text) }))
    .filter(({ text, printed }) => printed !== text)
    .toArray();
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
  yield* Console.log(
    [
      `Wrote ${staleFiles.length} spec file(s) and ${staleTickets.length} ticket body(ies).`,
      ...staleFiles.map(({ path }) => `  ${path}`),
      ...staleTickets.map(({ number }) => `  #${number}`),
    ].join("\n"),
  );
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
