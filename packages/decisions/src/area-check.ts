import * as Hash from "effect/Hash";

import { type Area, type Audit, isInRange, isNewRowIn, Resolution, rowsBySource } from "./area.ts";
import { type Finding, finding, type FindingGroup } from "./finding.ts";
import { servedIds } from "./printed-view.ts";
import {
  type Evidence,
  needsLine,
  needsListing,
  printIsStale,
  reportSpec,
  reportTickets,
  ticketName,
} from "./report.ts";
import { citedOutsideAScenario, type RowIndex, rowsOf, specFolders } from "./row-index.ts";
import { type AcceptanceLine, type Feature, proofKindOf, Row } from "./row.ts";

export const stages = ["link", "write", "audit", "tickets"] as const;
export type Stage = (typeof stages)[number];

export interface AreaEvidence {
  readonly evidence: Evidence;
  readonly areas: ReadonlyArray<Area>;
  readonly audits: ReadonlyArray<Audit>;
}

const openGroups: Record<Stage, ReadonlyArray<FindingGroup>> = {
  link: ["assumption", "spec", "unlisted", "prototype-line"],
  write: ["assumption"],
  audit: ["assumption"],
  tickets: ["assumption"],
};

const featuresOf = (index: RowIndex, area: Area) => rowsOf(index, area.features).filter(Row.guards.feature);

export const inFeaturesOf = (index: RowIndex, area: Area) =>
  featuresOf(index, area).filter(({ answer }) => answer === "In");

const scopeOf = (index: RowIndex, area: Area) => {
  const features = new Set<string>(area.features);
  const lines = new Set<string>(area.features.flatMap((id) => index.linesOf(id).map((line) => line.id)));
  const listed = new Set<string>(featuresOf(index, area).flatMap(({ bears }) => bears));
  const owned = new Set<string>(area.rows);
  const handedOver = new Set<string>(area.toOthers.map(({ row }) => row));
  const isNew = isInRange(area.assumptionIds);
  const specFile = new RegExp(`^${specFolders[area.spec]}/${area.slug}(-\\d+)?\\.md$`);
  const isOwnedAndUnlisted = (subject: string) =>
    owned.has(subject) && !handedOver.has(subject) && index.listedBy(subject).length === 0;
  const has = (subject: string) =>
    features.has(subject) ||
    lines.has(subject) ||
    listed.has(subject) ||
    isNew(subject) ||
    isOwnedAndUnlisted(subject) ||
    specFile.test(subject);
  return { has, lists: (id: string) => listed.has(id) };
};

const isOpenAt =
  (stage: Stage) =>
  ({ group, message }: Finding) =>
    openGroups[stage].includes(group) || message === printIsStale;

const namesOf = (id: string) =>
  new RegExp(`(^|[^A-Za-z0-9-])${id.replaceAll(".", String.raw`\.`)}(?![0-9a-z-]|\\.\\d)`);

const linkFindings = (
  { evidence: { index }, areas }: AreaEvidence,
  area: Area,
  scope: ReturnType<typeof scopeOf>,
) => {
  const reasonOf = new Map<string, string>(area.notHere.map(({ row, reason }) => [row, reason]));
  const isNewAnywhere = isNewRowIn(areas);
  const rowsFrom = rowsBySource(index.rows);
  const owned = new Set<string>([...area.rows, ...area.toOthers.map(({ row }) => row)]);
  const isPlaced = (id: string) => scope.lists(id) || reasonOf.has(id) || owned.has(id);
  const isLeftOut = (row: Row) => needsListing(row) && !isNewAnywhere(row.id) && !isPlaced(row.id);
  const fromSources = [...new Set(area.reads)].flatMap((source) =>
    rowsFrom(source)
      .filter(isLeftOut)
      .map(({ id }) => finding("area-row", id, `comes from ${source}, which ${area.slug} reads`)),
  );
  const candidates = index.rows.filter((row) => needsListing(row) && !reasonOf.has(row.id));
  const namersOf = (feature: Feature) => {
    const names = namesOf(feature.id);
    const isAnUnlistedNamer = (row: Row) =>
      !feature.bears.includes(row.id) && names.test(`${row.words} ${row.reason ?? ""}`);
    return candidates
      .values()
      .filter(isAnUnlistedNamer)
      .map(({ id }) => finding("area-row", id, `names ${feature.id}, and ${feature.id} does not list it`))
      .toArray();
  };
  const byName = featuresOf(index, area).flatMap(namersOf);
  const isLeftToThisArea = ({ row, feature }: Area["toOthers"][number]) =>
    area.features.includes(feature) &&
    !namesOf(feature).test(reasonOf.get(row) ?? "") &&
    !index.listedBy(row).some((listing) => listing.id === feature);
  const fromOthers = areas.flatMap(({ slug, toOthers }) =>
    toOthers
      .values()
      .filter(isLeftToThisArea)
      .map(({ row, feature }) =>
        finding("area-row", row, `${slug} says that it bears on ${feature}, and ${feature} does not list it`),
      )
      .toArray(),
  );
  const refusedBy = ({ row, feature }: Area["toOthers"][number]) =>
    areas.filter(
      ({ features, notHere }) =>
        features.includes(feature) &&
        notHere.some((entry) => entry.row === row && namesOf(feature).test(entry.reason)),
    );
  const refused = area.toOthers.flatMap((entry) =>
    refusedBy(entry).map(({ slug }) =>
      finding(
        "area-row",
        entry.row,
        `${slug} does not take it for ${entry.feature}: place it in ${area.slug}`,
      ),
    ),
  );
  return [...fromSources, ...byName, ...fromOthers, ...refused];
};

const isShownInAScenario = (row: Row) =>
  proofKindOf(row) === "scenario" && !Row.isAnyOf(["acceptance-line", "journey", "feature"])(row);

const featureLineFindings = (index: RowIndex, feature: Feature) => {
  const listed = rowsOf(index, feature.bears);
  const cited = new Set<string>([
    ...index.linesOf(feature.id).flatMap(({ cites }) => cites),
    ...citedOutsideAScenario(listed),
  ]);
  const lacksALine = (row: Row) => (needsLine(row) || isShownInAScenario(row)) && !cited.has(row.id);
  return listed
    .filter(lacksALine)
    .map(({ id }) => finding("feature-line", id, `${feature.id} has it in \`bears\``));
};

const sentencesIn = (words: string) => words.split(/[.!?]["”]?\s+/).filter((part) => part !== "").length;

const describesAText =
  /\b(says that|that says|that names|which says|a text that|with a message that|an error that says)\b/i;

const outsideQuotes = (words: string) => words.replaceAll(/"[^"]*"|“[^”]*”/g, '""');

const formRules: ReadonlyArray<{ readonly breaks: (words: string) => boolean; readonly message: string }> = [
  { breaks: (words) => /\bmust\b/.test(words), message: 'has the word "must"' },
  { breaks: (words) => sentencesIn(words) < 2, message: "has one sentence: a line has a start and a result" },
  { breaks: (words) => describesAText.test(words), message: "describes a text, and does not quote it" },
  {
    breaks: (words) => /\[[A-Z]{1,3}-/.test(words),
    message: "names a row in brackets: put the row into `cites`",
  },
];

const lineFindings = (feature: Feature) => (line: AcceptanceLine) => {
  const hasNoSource = line.cites.length === 0 && line.sources.length === 0;
  return [
    ...line.cites
      .filter((id) => !feature.bears.includes(id))
      .map((id) => `cites ${id}, and ${feature.id} does not have it in \`bears\``),
    ...(hasNoSource ? ["its `cites` and its `sources` are empty"] : []),
    ...formRules.flatMap(({ breaks, message }) => (breaks(outsideQuotes(line.words)) ? [message] : [])),
  ].map((message) => finding("line-form", line.id, message));
};

const writeFindings = ({ evidence: { index } }: AreaEvidence, area: Area) =>
  inFeaturesOf(index, area).flatMap((feature) => [
    ...featureLineFindings(index, feature),
    ...index.linesOf(feature.id).flatMap(lineFindings(feature)),
  ]);

const textOf = ({ id, words, sources }: Row, ...more: ReadonlyArray<string>) =>
  [id, words, ...sources, ...more].join("\n");

const listedTextOf = (row: Row) =>
  Row.guards.assumption(row)
    ? textOf(row, proofKindOf(row), row.state, ...(row.cites ?? []).toSorted())
    : textOf(row, proofKindOf(row));

export const textReadOf = (index: RowIndex) => (feature: Feature) => {
  const lines = index.linesOf(feature.id).map((line) => textOf(line, ...line.cites.toSorted()));
  const listed = rowsOf(index, feature.bears).map(listedTextOf);
  const ofFeature = textOf(feature, feature.answer, feature.does ?? "", ...(feature.files ?? []));
  const text = [ofFeature, ...lines.toSorted(), ...listed.toSorted()].join("\n");
  return (Hash.string(text) >>> 0).toString(16).padStart(8, "0");
};

const countFaults: ReadonlyArray<{ readonly applies: (round: Audit) => boolean; readonly message: string }> =
  [
    { applies: ({ listed }) => listed <= 0, message: "lists no behaviour" },
    { applies: ({ listed, covered }) => covered > listed, message: "covers more behaviours than it lists" },
    {
      applies: ({ listed, covered, items }) => items.length < listed - covered,
      message: "has fewer items than behaviours that are not covered",
    },
  ];

const roundFaults = (rounds: ReadonlyArray<Audit>) => [
  ...Map.groupBy(rounds, ({ round }) => round)
    .entries()
    .filter(([, same]) => same.length > 1)
    .map(([round, same]) => `${same.length} records have the round ${round}`),
  ...rounds.flatMap((round) =>
    countFaults.flatMap(({ applies, message }) =>
      applies(round) ? [`round ${round.round} ${message}`] : [],
    ),
  ),
  ...rounds.flatMap(({ round, items }) =>
    items.flatMap(({ resolution, words }) =>
      resolution === undefined
        ? [`round ${round} has an item with no resolution: ${words.slice(0, 80)}`]
        : [],
    ),
  ),
];

const subjectFindings = (rounds: ReadonlyArray<Audit>, subject: string, text: string) => {
  const newest = rounds.toSorted((first, second) => second.round - first.round).at(0);
  if (newest === undefined) return [finding("audit", subject, "no audit round has it")];
  const fixed = newest.items.filter(
    ({ resolution }) => resolution !== undefined && Resolution.guards.fixed(resolution),
  ).length;
  const isStale = fixed === 0 && newest.read !== text;
  return [
    ...roundFaults(rounds),
    ...(fixed === 0
      ? []
      : [`round ${newest.round} had ${fixed} item(s) to fix: a new auditor reads it again`]),
    ...(isStale
      ? [
          `round ${newest.round} read the text ${newest.read}, and the text is now ${text}: a new auditor reads it again`,
        ]
      : []),
  ].map((message) => finding("audit", subject, message));
};

const auditFindingsOf =
  (rounds: ReadonlyArray<Audit>, textRead: (feature: Feature) => string) => (feature: Feature) =>
    subjectFindings(
      rounds.filter((round) => round.feature === feature.id),
      feature.id,
      textRead(feature),
    );

export const rowsTextReadOf = (index: RowIndex, area: Area) => {
  const rows = rowsOf(index, area.rows).map(listedTextOf);
  const placed = [
    ...area.toOthers.map(({ row, feature }) => `${row} ${feature}`),
    ...area.notHere.map(({ row }) => row),
  ];
  const text = [area.slug, ...rows.toSorted(), ...placed.toSorted()].join("\n");
  return (Hash.string(text) >>> 0).toString(16).padStart(8, "0");
};

const auditFindings = ({ evidence: { index }, audits }: AreaEvidence, area: Area) => {
  const rounds = audits.filter((audit) => audit.area === area.slug);
  const inFeatures = inFeaturesOf(index, area);
  const audited = new Set<string>(inFeatures.map(({ id }) => id));
  const ofTheRows = rounds.filter(({ feature }) => feature === undefined);
  const needsARowsAudit = inFeatures.length === 0;
  return [
    ...inFeatures.flatMap(auditFindingsOf(rounds, textReadOf(index))),
    ...(needsARowsAudit ? subjectFindings(ofTheRows, area.slug, rowsTextReadOf(index, area)) : []),
    ...rounds.flatMap(({ feature, round }) =>
      feature === undefined || audited.has(feature)
        ? []
        : [finding("audit", feature, `round ${round} reads it, and it is not an In feature of ${area.slug}`)],
    ),
    ...(needsARowsAudit
      ? []
      : ofTheRows.map(({ round }) =>
          finding(
            "audit",
            area.slug,
            `round ${round} reads the rows of the area, and the area has In features`,
          ),
        )),
  ];
};

const ticketGroups: ReadonlyArray<FindingGroup> = ["ticket-ids", "ticket-size", "ticket-blocker"];

export const areaCheckOf = (areaEvidence: AreaEvidence) => {
  const { evidence } = areaEvidence;
  const inATicket = reportTickets(evidence).filter(
    ({ group }) => group === "ticket" || ticketGroups.includes(group),
  );
  const namesOfTicketsFor = (scope: ReturnType<typeof scopeOf>) =>
    new Set(evidence.tickets.filter(({ body }) => (servedIds(body) ?? []).some(scope.has)).map(ticketName));
  const ofSpec = { chat: reportSpec(evidence, "chat"), workflows: reportSpec(evidence, "workflows") };
  const stageFindings: Record<
    Stage,
    (area: Area, scope: ReturnType<typeof scopeOf>) => ReadonlyArray<Finding>
  > = {
    link: (area, scope) => linkFindings(areaEvidence, area, scope),
    write: (area) => writeFindings(areaEvidence, area),
    audit: (area) => auditFindings(areaEvidence, area),
    tickets: (_area, scope) => {
      const ofArea = namesOfTicketsFor(scope);
      return inATicket.filter(({ group, subject }) =>
        ticketGroups.includes(group) ? ofArea.has(subject) : scope.has(subject),
      );
    },
  };
  return (area: Area, stage: Stage) => {
    const scope = scopeOf(evidence.index, area);
    const isOpen = isOpenAt(stage);
    const blocksTheArea = (reported: Finding) => scope.has(reported.subject) && !isOpen(reported);
    const reported = ofSpec[area.spec].filter(blocksTheArea);
    const reached = stages.slice(0, stages.indexOf(stage) + 1);
    return [...reported, ...reached.flatMap((each) => stageFindings[each](area, scope))];
  };
};

export const stopOf = (check: ReturnType<typeof areaCheckOf>, area: Area) =>
  stages
    .values()
    .map((stage) => ({ stage, findings: check(area, stage) }))
    .find(({ findings }) => findings.length > 0);
