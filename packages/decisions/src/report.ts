import * as DateTime from "effect/DateTime";

import type { Finding, FindingGroup } from "./finding.ts";
import {
  blocksOf,
  fileNameOf,
  marksWithNoEnd,
  namedInOtherTickets,
  ownFeaturesOf,
  printSpecFiles,
  printTicketBody,
  referenceFolder,
  servedIds,
  type SpecFile,
  withoutFences,
} from "./printed-view.ts";
import { checkRows, type RowIndex, rowsOf, type SpecName, specOfFeature, specsOf } from "./row-index.ts";
import {
  type AcceptanceLine,
  type Feature,
  harnesses,
  isReplaced,
  isWordsOrLayout,
  needsPicture,
  type ProofKind,
  proofKindOf,
  Result,
  Row,
} from "./row.ts";

export interface Ticket {
  readonly number: number;
  readonly draft?: string;
  readonly open: boolean;
  readonly body: string;
  readonly mergedPullRequests: ReadonlyArray<MergedPullRequest>;
}

export interface MergedPullRequest {
  readonly number: number;
  readonly mergeCommit: string;
}

export interface ProofName {
  readonly kind: ProofKind;
  readonly id: string;
  readonly step: boolean;
  readonly file: string;
}

export interface Evidence {
  readonly index: RowIndex;
  readonly specFiles: ReadonlyArray<SpecFile>;
  readonly tickets: ReadonlyArray<Ticket>;
  readonly proofNames: ReadonlyArray<ProofName>;
  readonly results: ReadonlyArray<Result>;
}

const issueBodyLimit = 65_536;

export const ticketName = ({ number, draft }: Ticket) => draft ?? `#${number}`;

const missingProof = {
  scenario: "no Scenario has it as a tag or as a step",
  "harness-case": "no case of the Harness test set names it",
  "module-test": "no test of a module names it",
  "structure-check": "no structure check names it",
  document: "no document has it in a `Proves:` line",
};

const placementsOf = (specFiles: ReadonlyArray<SpecFile>) => {
  const placed = specFiles.flatMap(({ spec, text }) =>
    blocksOf(text).flatMap(({ part, ids }) => ids.map((id) => ({ spec, part, id }))),
  );
  const inPart = new Set(placed.map(({ spec, part, id }) => `${spec} ${part} ${id}`));
  const anywhere = new Set(placed.map(({ id }) => id));
  const inRowsPart = new Set(placed.flatMap(({ part, id }) => (part === "rows" ? [id] : [])));
  return {
    has: (spec: SpecName, part: string, id: string) => inPart.has(`${spec} ${part} ${id}`),
    hasAnywhere: (id: string) => anywhere.has(id),
    hasInRowsPart: (id: string) => inRowsPart.has(id),
  };
};

const found = (group: FindingGroup, subject: string, message: string | undefined): ReadonlyArray<Finding> =>
  message === undefined ? [] : [{ group, subject, message }];

const servedRowIds = (index: RowIndex, ticket: Ticket) => {
  const named = servedIds(ticket.body) ?? [];
  const ofNamedFeatures = rowsOf(index, named)
    .filter(Row.guards.feature)
    .flatMap((feature) => [...index.linesOf(feature.id).map(({ id }) => id), ...feature.bears]);
  return [...new Set<string>([...named, ...ofNamedFeatures])];
};

const makeChain = ({ index, specFiles, tickets, proofNames }: Evidence) => {
  const placements = placementsOf(specFiles);
  const ticketsByRow = Map.groupBy(
    tickets.flatMap((ticket) => servedRowIds(index, ticket).map((id) => ({ id, ticket }))),
    ({ id }) => id,
  );
  const chainLengthOf = chainLengthIn(index);
  const servingTickets = (row: Row) => (ticketsByRow.get(row.id) ?? []).map(({ ticket }) => ticket);
  const proofs = new Set(proofNames.map(({ kind, id }) => `${kind} ${id}`));
  const steps = new Set(proofNames.flatMap(({ step, id }) => (step ? [id] : [])));

  const featureSpecGap = (feature: Feature) => {
    const spec = specOfFeature(feature);
    const part = feature.answer === "In" ? "features" : "out-of-scope";
    if (!placements.has(spec, part, feature.id)) {
      return `is ${feature.answer}, and no ${part} part of the ${spec} spec names it`;
    }
    const lacksLine = feature.answer === "In" && index.linesOf(feature.id).length === 0;
    return lacksLine ? "has no acceptance line" : undefined;
  };

  const lineSpecGap = (line: AcceptanceLine) => {
    const featureIsPlaced = rowsOf(index, [line.feature])
      .filter(Row.guards.feature)
      .some((feature) => placements.has(specOfFeature(feature), "features", feature.id));
    return featureIsPlaced ? undefined : `no features part of a spec names its feature ${line.feature}`;
  };

  const listedRowSpecGap = (row: Row) => {
    const isPrinted =
      placements.hasAnywhere(row.id) ||
      index.listedBy(row.id).some((feature) => placements.hasAnywhere(feature.id));
    return isPrinted ? undefined : "no part of a spec names it, or a feature that lists it";
  };

  const specGap = (row: Row) =>
    Row.matchOrElse(row, { feature: featureSpecGap, "acceptance-line": lineSpecGap }, listedRowSpecGap);

  const ticketGap = (row: Row) =>
    servingTickets(row).length > 0
      ? undefined
      : "no `Serves:` line of a build ticket names it, or a feature that has it";

  const mergeGap = (row: Row) => {
    const serving = servingTickets(row);
    if (serving.some((ticket) => ticket.mergedPullRequests.length > 0)) return undefined;
    return `no merged pull request closes ${serving.map(ticketName).join(", ")}`;
  };

  const proofGap = (row: Row) => {
    const kind = proofKindOf(row);
    if (kind === "none") return undefined;
    const proof = Row.guards["acceptance-line"](row)
      ? { exists: steps.has(row.id), missing: "no Scenario declares it as a step" }
      : { exists: proofs.has(`${kind} ${row.id}`), missing: missingProof[kind] };
    return proof.exists ? undefined : proof.missing;
  };

  const links: ReadonlyArray<{
    readonly group: FindingGroup;
    readonly gap: (row: Row) => string | undefined;
  }> = [
    { group: "spec", gap: specGap },
    { group: "ticket", gap: ticketGap },
    { group: "merge", gap: mergeGap },
    { group: "proof", gap: proofGap },
  ];

  const firstGap = (row: Row, linkCount: number) => {
    const linksOfRow = links.slice(0, Math.min(linkCount, chainLengthOf(row)));
    const broken = linksOfRow
      .values()
      .map(({ group, gap }) => ({ group, message: gap(row) }))
      .find(({ message }) => message !== undefined);
    return broken === undefined ? [] : found(broken.group, row.id, broken.message);
  };

  return {
    gapToSpec: (row: Row) => firstGap(row, 1),
    gapToTicket: (row: Row) => firstGap(row, 2),
    gapToProof: (row: Row) => firstGap(row, links.length),
    isMerged: (row: Row) => firstGap(row, links.length - 1).length === 0,
    mergeCommitsOf: (row: Row) =>
      servingTickets(row).flatMap(({ mergedPullRequests }) =>
        mergedPullRequests.map(({ mergeCommit }) => mergeCommit),
      ),
    unproven: (row: Row) => found("proof", row.id, proofGap(row)),
  };
};

const flag = (group: FindingGroup, applies: (row: Row) => boolean, message: string) => (row: Row) =>
  found(group, row.id, applies(row) ? message : undefined);

export const needsLine = (row: Row) =>
  Row.guards["prototype-item"](row) && !isWordsOrLayout(row) && !isReplaced(row);

export const needsListing = Row.isAnyOf(["decision", "inference", "finding", "prototype-item", "assumption"]);

const isRejected = (row: Row) => Row.guards.assumption(row) && row.state === "rejected";

const isBuiltIn = (index: RowIndex) => (row: Row) => {
  const listings = index.listedBy(row.id);
  const isOfABuiltFeature = listings.length === 0 || listings.some(({ answer }) => answer === "In");
  return needsListing(row) && !isReplaced(row) && !isRejected(row) && isOfABuiltFeature;
};

const chainLengthIn = (index: RowIndex) => {
  const lengths: ReadonlyArray<{ readonly applies: (row: Row) => boolean; readonly links: number }> = [
    { applies: (row) => proofKindOf(row) !== "none", links: 4 },
    { applies: isBuiltIn(index), links: 3 },
  ];
  return (row: Row) => lengths.find(({ applies }) => applies(row))?.links ?? 1;
};

export const isUnlistedIn = ({ index, specFiles }: Pick<Evidence, "index" | "specFiles">) => {
  const placements = placementsOf(specFiles);
  return (row: Row) =>
    needsListing(row) && index.listedBy(row.id).length === 0 && !placements.hasInRowsPart(row.id);
};

const isOpenAssumption = (row: Row) => Row.guards.assumption(row) && row.state === "open";

const specStageFlags = (evidence: Evidence) => {
  const { index } = evidence;
  const lacksALine = (row: Row) => needsLine(row) && !index.isCited(row.id);
  return [
    flag("unlisted", isUnlistedIn(evidence), "no feature has it in `bears`, and no `rows` part names it"),
    flag("prototype-line", lacksALine, "no acceptance line has it in `cites`"),
    flag("assumption", isOpenAssumption, "the maintainer did not accept or reject it"),
  ];
};

const pictureFlag = ({ index, results }: Evidence) => {
  const agreed = new Set(
    results.filter(Result.guards["picture-compare"]).flatMap(({ agrees, row }) => (agrees ? [row] : [])),
  );
  const lacksAPicture = (row: Row) => needsPicture(row) && isBuiltIn(index)(row) && !agreed.has(row.id);
  return flag(
    "prototype-picture",
    lacksAPicture,
    "no result of a picture compare says that the built screen agrees",
  );
};

export interface LiveRunEvidence {
  readonly commitsHeldBy: ReadonlyMap<string, ReadonlySet<string>>;
  readonly now: DateTime.Utc;
}

const rampRouterCountsUntil = DateTime.makeUnsafe("2027-01-01T00:00:00Z");

type LiveRunResult = Extract<Result, { readonly kind: "live-run" }>;

const liveRunFlag = (
  { index, results }: Evidence,
  chain: ReturnType<typeof makeChain>,
  { commitsHeldBy, now }: LiveRunEvidence,
) => {
  const liveRuns = results.filter(Result.guards["live-run"]);
  const authenticationCounts = (run: LiveRunResult) =>
    run.authentication !== "ramp-router" || DateTime.isLessThan(now, rampRouterCountsUntil);
  return (row: Row) => {
    if (!Row.guards.journey(row)) return [];
    const features = rowsOf(index, row.features);
    if (!features.every(chain.isMerged)) return [];
    const merges = features.flatMap(chain.mergeCommitsOf);
    const holdsEachMerge = (run: LiveRunResult) =>
      merges.every((merge) => commitsHeldBy.get(run.commit)?.has(merge) === true);
    const counts = (run: LiveRunResult) =>
      run.journey === row.id && run.passed && holdsEachMerge(run) && authenticationCounts(run);
    const passedOn = new Set(liveRuns.filter(counts).map(({ harness }) => harness));
    const missing = harnesses.filter((harness) => !passedOn.has(harness));
    return found(
      "live-run",
      row.id,
      missing.length === 0
        ? undefined
        : `no live run passed on ${missing.join(", ")} on a commit that holds each merged pull request of its features`,
    );
  };
};

const unknownIdMessage = (index: RowIndex) => (id: string) => {
  const renamed = index.renamedTo(id);
  const hint = renamed === undefined ? "" : `: it is the old ID of ${renamed}`;
  return `names ${id}, and no row has this ID${hint}`;
};

const ticketIdFindings = (index: RowIndex, ticket: Ticket) => {
  const ids = servedIds(ticket.body) ?? [];
  const messages =
    ids.length === 0
      ? ["the `Serves:` line names no ID"]
      : ids.filter((id) => !index.byId.has(id)).map(unknownIdMessage(index));
  return messages.flatMap((message) => found("ticket-ids", ticketName(ticket), message));
};

const ticketLabel = (ticket: Ticket) => fileNameOf(ticketName(ticket));

const isLive = ({ open, mergedPullRequests }: Ticket) => open || mergedPullRequests.length > 0;

const namedInOtherLiveTickets = (tickets: ReadonlyArray<Ticket>) => {
  const elsewhere = namedInOtherTickets(
    tickets
      .values()
      .filter(isLive)
      .map((ticket) => ({ label: ticketLabel(ticket), body: ticket.body }))
      .toArray(),
  );
  return (ticket: Ticket) => elsewhere(ticketLabel(ticket));
};

export const printedBodyOf = (index: RowIndex, tickets: ReadonlyArray<Ticket>) => {
  const elsewhere = namedInOtherLiveTickets(tickets);
  return (ticket: Ticket) => printTicketBody(index, ticket.body, elsewhere(ticket));
};

type PrintedBody = ReturnType<typeof printedBodyOf>;

const ticketSizeFindings = (printedBody: PrintedBody, ticket: Ticket) => {
  const size = printedBody(ticket).length;
  return found(
    "ticket-size",
    ticketName(ticket),
    size > issueBodyLimit
      ? `its body has ${size} characters, and an issue takes ${issueBodyLimit}`
      : undefined,
  );
};

const blockedByPattern = /^(?:\*\*blocked by:?\*\*:?|#+[ \t]*blocked by:?)[ \t]*(.*)$/im;
const sectionEndPattern = /^(?:#+ |\*\*[^*\n]+\*\*|serves[ \t]*:|<details|<!--)/im;
const itemStartSource = String.raw`(?:[-*+]|\d+[.)])[ \t]+`;
const itemBreakPattern = new RegExp(`\\n(?=${itemStartSource})`);
const itemStartPattern = new RegExp(`^${itemStartSource}`);

const blockedBySectionOf = (body: string) => {
  const text = withoutFences(body).replaceAll("\r\n", "\n");
  const start = blockedByPattern.exec(text);
  if (start === null) return undefined;
  const after = text.slice(start.index + start[0].length);
  return `${start[1] ?? ""}\n${after.slice(0, sectionEndPattern.exec(after)?.index ?? after.length)}`;
};

const blockersOf = (section: string) =>
  section
    .split(itemBreakPattern)
    .map((item) => item.trim().replace(itemStartPattern, "").replaceAll(/[*_]/g, "").replaceAll(/\s+/g, " "))
    .filter((item) => item !== "");

const givesNothing = (blocker: string) => !/\bgives:\s*\S/i.test(blocker) && !/^none\b/i.test(blocker);

const blockerListFaults: ReadonlyArray<{
  readonly applies: (section: string | undefined, blockers: ReadonlyArray<string>) => boolean;
  readonly message: string;
}> = [
  { applies: (section) => section === undefined, message: "the body has no list `Blocked by`" },
  {
    applies: (_section, blockers) => blockers.length === 0,
    message: "the list `Blocked by` is empty: write `None` for a ticket with no blocker",
  },
];

const blockerMessagesOf = (body: string) => {
  const section = blockedBySectionOf(body);
  const blockers = blockersOf(section ?? "");
  const fault = blockerListFaults.find(({ applies }) => applies(section, blockers));
  if (fault !== undefined) return [fault.message];
  return blockers
    .filter(givesNothing)
    .map((blocker) => `the blocker "${blocker.slice(0, 80)}" has no \`Gives:\` text`);
};

const ticketBlockerFindings = (ticket: Ticket) =>
  blockerMessagesOf(ticket.body).flatMap((message) => found("ticket-blocker", ticketName(ticket), message));

export const printIsStale = "run `pnpm decisions print`";

const ticketViewFindings = (printedBody: PrintedBody, ticket: Ticket) => {
  const isStale = ticket.open && printedBody(ticket) !== ticket.body;
  return found("view", ticketName(ticket), isStale ? printIsStale : undefined);
};

const ticketFindings = (index: RowIndex, tickets: ReadonlyArray<Ticket>) => {
  const printedBody = printedBodyOf(index, tickets);
  return (ticket: Ticket) => [...ticketIdFindings(index, ticket), ...ticketViewFindings(printedBody, ticket)];
};

const openTicketFindings = (index: RowIndex, tickets: ReadonlyArray<Ticket>) => {
  const printedBody = printedBodyOf(index, tickets);
  return (ticket: Ticket) =>
    ticket.open ? [...ticketSizeFindings(printedBody, ticket), ...ticketBlockerFindings(ticket)] : [];
};

const unknownIdsIn = (index: RowIndex, text: string) =>
  blocksOf(text)
    .flatMap(({ ids }) => ids)
    .filter((id) => !index.byId.has(id));

const specFileFindings = (index: RowIndex, specFiles: ReadonlyArray<SpecFile>) =>
  printSpecFiles(index, specFiles).flatMap(({ path, text, printed }) =>
    [
      ...unknownIdsIn(index, text).map(unknownIdMessage(index)),
      ...(marksWithNoEnd(text) > 0 ? ["a mark has no `<!-- decisions:end -->`"] : []),
      ...(printed === text ? [] : [printIsStale]),
    ].flatMap((message) => found("view", path, message)),
  );

const buildTickets = (tickets: ReadonlyArray<Ticket>) =>
  tickets.filter((ticket) => servedIds(ticket.body) !== undefined);

export const reportAll = (evidence: Evidence, liveRunEvidence: LiveRunEvidence) => {
  const { index, specFiles } = evidence;
  const chain = makeChain(evidence);
  const finders = [
    chain.gapToProof,
    ...specStageFlags(evidence),
    pictureFlag(evidence),
    liveRunFlag(evidence, chain, liveRunEvidence),
  ];
  return [
    ...checkRows(index),
    ...index.rows.flatMap((row) => finders.flatMap((find) => find(row))),
    ...buildTickets(evidence.tickets).flatMap(ticketFindings(index, evidence.tickets)),
    ...buildTickets(evidence.tickets).flatMap(openTicketFindings(index, evidence.tickets)),
    ...specFileFindings(index, specFiles),
  ];
};

export const reportSpec = (evidence: Evidence, spec: SpecName) => {
  const { index, specFiles } = evidence;
  const finders = [makeChain(evidence).gapToSpec, ...specStageFlags(evidence)];
  return [
    ...checkRows(index),
    ...index.rows
      .filter((row) => specsOf(index, row).includes(spec))
      .flatMap((row) => finders.flatMap((find) => find(row))),
    ...specFileFindings(
      index,
      specFiles.filter((file) => file.spec === spec),
    ),
  ];
};

export const reportTickets = (evidence: Evidence, rows: ReadonlyArray<Row> = evidence.index.rows) => [
  ...checkRows(evidence.index),
  ...rows.flatMap(makeChain(evidence).gapToTicket),
  ...buildTickets(evidence.tickets).flatMap(ticketFindings(evidence.index, evidence.tickets)),
  ...buildTickets(evidence.tickets).flatMap(openTicketFindings(evidence.index, evidence.tickets)),
];

export interface PullRequest {
  readonly number: number;
  readonly body: string;
  readonly closes: ReadonlyArray<Ticket>;
}

const unreadFiles = (index: RowIndex, tickets: ReadonlyArray<Ticket>, { number, body }: PullRequest) =>
  ownFeaturesOf(index, [...new Set(tickets.flatMap((ticket) => servedIds(ticket.body) ?? []))])
    .flatMap((feature) =>
      (feature.files ?? [])
        .filter((file) => ![file, `${referenceFolder}/${file}`].some((path) => body.includes(`\`${path}\``)))
        .map((file) => `its body does not say what the build took from ${file} of ${feature.id}`),
    )
    .flatMap((message) => found("reference", `#${number}`, message));

export const reportPullRequest = (evidence: Evidence, pullRequest: PullRequest) => {
  const { index, specFiles } = evidence;
  const tickets = buildTickets(pullRequest.closes);
  const elsewhere = namedInOtherLiveTickets(evidence.tickets);
  const ownRowIds = (ticket: Ticket) => {
    const named = servedIds(ticket.body) ?? [];
    const inOtherTickets = elsewhere(ticket);
    const isItsOwnWork = (id: string) => named.includes(id) || !inOtherTickets.has(id);
    return servedRowIds(index, ticket).filter(isItsOwnWork);
  };
  const servedIdsOfTickets = [...new Set(tickets.flatMap(ownRowIds))];
  return [
    ...checkRows(index),
    ...rowsOf(index, servedIdsOfTickets).flatMap(makeChain(evidence).unproven),
    ...unreadFiles(index, tickets, pullRequest),
    ...tickets.flatMap(ticketFindings(index, evidence.tickets)),
    ...specFileFindings(index, specFiles),
  ];
};
