import type { Finding, FindingGroup } from "./finding.ts";
import { blocksOf, marksWithNoEnd, printSpecFile, printTicketBody, servedIds } from "./printed-view.ts";
import { checkRows, type RowIndex, rowsOf, type SpecName, specOfFeature, specsOf } from "./row-index.ts";
import {
  type AcceptanceLine,
  type Feature,
  harnesses,
  type ProofKind,
  proofKindOf,
  Result,
  Row,
} from "./row.ts";

export interface SpecFile {
  readonly spec: SpecName;
  readonly path: string;
  readonly text: string;
}

export interface Ticket {
  readonly number: number;
  readonly open: boolean;
  readonly body: string;
  readonly mergedPullRequests: ReadonlyArray<number>;
}

export interface ProofName {
  readonly kind: ProofKind;
  readonly id: string;
  /** For a Scenario: the row is a step with a picture, and not a tag of the whole Scenario. */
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
  return {
    has: (spec: SpecName, part: string, id: string) => inPart.has(`${spec} ${part} ${id}`),
    hasAnywhere: (id: string) => anywhere.has(id),
  };
};

const servedRowIds = (index: RowIndex, ticket: Ticket) => {
  const named = servedIds(ticket.body) ?? [];
  return [...new Set([...named, ...named.flatMap((id) => index.linesOf(id).map((line): string => line.id))])];
};

const makeChain = ({ index, specFiles, tickets, proofNames }: Evidence) => {
  const placements = placementsOf(specFiles);
  const ticketsByRow = Map.groupBy(
    tickets.flatMap((ticket) => servedRowIds(index, ticket).map((id) => ({ id, ticket }))),
    ({ id }) => id,
  );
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

  const ticketGap = (row: Row) => {
    if (servingTickets(row).length > 0) return undefined;
    const orItsFeature = Row.guards["acceptance-line"](row) ? `, or its feature ${row.feature}` : "";
    return `no \`Serves:\` line of a build ticket names it${orItsFeature}`;
  };

  const mergeGap = (row: Row) => {
    const serving = servingTickets(row);
    if (serving.some((ticket) => ticket.mergedPullRequests.length > 0)) return undefined;
    return `no merged pull request closes ${serving.map(({ number }) => `#${number}`).join(", ")}`;
  };

  const proofGap = (row: Row) => {
    const kind = proofKindOf(row);
    if (kind === "none") return undefined;
    if (Row.guards["acceptance-line"](row)) {
      return steps.has(row.id) ? undefined : "no Scenario declares it as a step";
    }
    return proofs.has(`${kind} ${row.id}`) ? undefined : missingProof[kind];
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

  /** A row with a proof of none is done when it is in a spec. */
  const firstGap = (row: Row, linkCount: number): ReadonlyArray<Finding> => {
    const linksOfRow = links.slice(0, proofKindOf(row) === "none" ? 1 : linkCount);
    const broken = linksOfRow
      .values()
      .map(({ group, gap }) => ({ group, message: gap(row) }))
      .find(({ message }) => message !== undefined);
    return broken?.message === undefined
      ? []
      : [{ group: broken.group, subject: row.id, message: broken.message }];
  };

  const unproven = (row: Row): ReadonlyArray<Finding> => {
    const message = proofGap(row);
    return message === undefined ? [] : [{ group: "proof", subject: row.id, message }];
  };

  return {
    gapToSpec: (row: Row) => firstGap(row, 1),
    gapToProof: (row: Row) => firstGap(row, links.length),
    isMerged: (row: Row) => firstGap(row, 3).length === 0,
    unproven,
  };
};

const flag =
  (group: FindingGroup, applies: (row: Row) => boolean, message: string) =>
  (row: Row): ReadonlyArray<Finding> =>
    applies(row) ? [{ group, subject: row.id, message }] : [];

const isBehaviourOrState = (row: Row) =>
  Row.guards["prototype-item"](row) && (row.aspect === "behaviour" || row.aspect === "state");

const isWordsOrLayout = (row: Row) => Row.guards["prototype-item"](row) && !isBehaviourOrState(row);

const needsListing = Row.isAnyOf(["decision", "inference", "finding", "prototype-item", "assumption"]);

const specStageFlags = (index: RowIndex) => [
  flag(
    "unlisted",
    (row) => needsListing(row) && index.listedBy(row.id).length === 0,
    "no feature has it in `bears`",
  ),
  flag(
    "prototype-line",
    (row) => isBehaviourOrState(row) && !index.isCited(row.id),
    "no acceptance line has it in `cites`",
  ),
  flag(
    "assumption",
    (row) => Row.guards.assumption(row) && row.state === "open",
    "the maintainer did not accept or reject it",
  ),
];

const pictureFlag = (results: ReadonlyArray<Result>) => {
  const agreed = new Set(
    results.filter(Result.guards["picture-compare"]).flatMap(({ agrees, row }) => (agrees ? [row] : [])),
  );
  return flag(
    "prototype-picture",
    (row) => isWordsOrLayout(row) && !agreed.has(row.id),
    "no result of a picture compare says that the built screen agrees",
  );
};

const liveRunFlag = ({ index, results }: Evidence, isMerged: (row: Row) => boolean) => {
  const passed = new Set(
    results
      .filter(Result.guards["live-run"])
      .flatMap((run) => (run.passed ? [`${run.journey} ${run.harness}`] : [])),
  );
  return (row: Row): ReadonlyArray<Finding> => {
    if (!Row.guards.journey(row)) return [];
    if (!rowsOf(index, row.features).every(isMerged)) return [];
    const missing = harnesses.filter((harness) => !passed.has(`${row.id} ${harness}`));
    if (missing.length === 0) return [];
    return [{ group: "live-run", subject: row.id, message: `no live run passed on ${missing.join(", ")}` }];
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
  return messages.map((message): Finding => ({ group: "ticket-ids", subject: `#${ticket.number}`, message }));
};

const ticketViewFindings = (index: RowIndex, ticket: Ticket): ReadonlyArray<Finding> =>
  ticket.open && printTicketBody(index, ticket.body) !== ticket.body
    ? [{ group: "view", subject: `#${ticket.number}`, message: "run `pnpm decisions print`" }]
    : [];

const ticketFindings = (index: RowIndex) => (ticket: Ticket) => [
  ...ticketIdFindings(index, ticket),
  ...ticketViewFindings(index, ticket),
];

const specFileFindings =
  (index: RowIndex) =>
  ({ path, text }: SpecFile) => {
    const unknownIds = blocksOf(text)
      .flatMap(({ ids }) => ids)
      .filter((id) => !index.byId.has(id));
    return [
      ...unknownIds.map(unknownIdMessage(index)),
      ...(marksWithNoEnd(text) > 0 ? ["a mark has no `<!-- decisions:end -->`"] : []),
      ...(printSpecFile(index, text) === text ? [] : ["run `pnpm decisions print`"]),
    ].map((message): Finding => ({ group: "view", subject: path, message }));
  };

const buildTickets = (tickets: ReadonlyArray<Ticket>) =>
  tickets.filter((ticket) => servedIds(ticket.body) !== undefined);

/** Each row, to the end of its chain, and each flag. */
export const reportAll = (evidence: Evidence): ReadonlyArray<Finding> => {
  const { index, specFiles, results } = evidence;
  const chain = makeChain(evidence);
  const finders = [
    chain.gapToProof,
    ...specStageFlags(index),
    pictureFlag(results),
    liveRunFlag(evidence, chain.isMerged),
  ];
  return [
    ...checkRows(index),
    ...index.rows.flatMap((row) => finders.flatMap((find) => find(row))),
    ...buildTickets(evidence.tickets).flatMap(ticketFindings(index)),
    ...specFiles.flatMap(specFileFindings(index)),
  ];
};

/** The completion test of a spec ticket. Nothing is built then, so the chain stops at "in a spec". */
export const reportSpec = (evidence: Evidence, spec: SpecName): ReadonlyArray<Finding> => {
  const { index, specFiles } = evidence;
  const finders = [makeChain(evidence).gapToSpec, ...specStageFlags(index)];
  return [
    ...checkRows(index),
    ...index.rows
      .filter((row) => specsOf(index, row).includes(spec))
      .flatMap((row) => finders.flatMap((find) => find(row))),
    ...specFiles.filter((file) => file.spec === spec).flatMap(specFileFindings(index)),
  ];
};

/** The gate of a pull request (DC-12). `closedTickets`: the tickets that the pull request closes. */
export const reportPullRequest = (
  evidence: Evidence,
  closedTickets: ReadonlyArray<Ticket>,
): ReadonlyArray<Finding> => {
  const { index, specFiles } = evidence;
  const tickets = buildTickets(closedTickets);
  const servedIdsOfTickets = [...new Set(tickets.flatMap((ticket) => servedRowIds(index, ticket)))];
  return [
    ...checkRows(index),
    ...rowsOf(index, servedIdsOfTickets).flatMap(makeChain(evidence).unproven),
    ...tickets.flatMap(ticketFindings(index)),
    ...specFiles.flatMap(specFileFindings(index)),
  ];
};
