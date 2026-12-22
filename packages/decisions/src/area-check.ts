import * as Hash from "effect/Hash";

import { type Area, type Audit, isInRange, isNewRowOf, type SourceFiles } from "./area.ts";
import type { Finding, FindingGroup } from "./finding.ts";
import { type Evidence, needsLine, needsListing, printIsStale, reportSpec } from "./report.ts";
import { type RowIndex, rowsOf, specFolders, specNames } from "./row-index.ts";
import { type AcceptanceLine, type Feature, proofKindOf, Row } from "./row.ts";

export const stages = ["enumerate", "write", "audit"] as const;
export type Stage = (typeof stages)[number];

export interface AreaEvidence {
  readonly evidence: Evidence;
  readonly areas: ReadonlyArray<Area>;
  readonly audits: ReadonlyArray<Audit>;
  readonly files: SourceFiles;
}

const found = (group: FindingGroup, subject: string, message: string): Finding => ({
  group,
  subject,
  message,
});

const openGroups: Record<Stage, ReadonlyArray<FindingGroup>> = {
  enumerate: ["assumption", "spec", "unlisted", "prototype-line"],
  write: ["assumption"],
  audit: ["assumption"],
};

const featuresOf = (index: RowIndex, area: Area) => rowsOf(index, area.features).filter(Row.guards.feature);

const scopeOf = (index: RowIndex, area: Area) => {
  const features = new Set<string>(area.features);
  const listed = new Set<string>(featuresOf(index, area).flatMap(({ bears }) => bears));
  const owned = new Set<string>(area.rows);
  const isNew = isNewRowOf(area);
  const specFile = new RegExp(`^${specFolders[area.spec]}/${area.slug}(-\\d+)?\\.md$`);
  const has = (subject: string) =>
    features.has(subject) ||
    features.has(subject.replace(/\.\d+$/, "")) ||
    listed.has(subject) ||
    isNew(subject) ||
    (owned.has(subject) && index.listedBy(subject).length === 0) ||
    specFile.test(subject);
  return { has, lists: (id: string) => listed.has(id) };
};

const isOpenAt = (stage: Stage) => {
  const groups = new Set(openGroups[stage]);
  return ({ group, message }: Finding) => groups.has(group) || (group === "view" && message === printIsStale);
};

const sourceFindings = ({ files }: AreaEvidence, area: Area, scope: ReturnType<typeof scopeOf>) => {
  const hasNoRow = new Set(area.noRow.map(({ file }) => file));
  const isNew = isNewRowOf(area);
  const givesARow = (file: string) => files.rowsFrom(file).some(({ id }) => scope.lists(id) || isNew(id));
  return [...new Set(area.reads.flatMap(files.matching))].flatMap((file) =>
    hasNoRow.has(file) || givesARow(file)
      ? []
      : [found("area-source", file, `${area.slug} reads it, and \`noRow\` gives no reason`)],
  );
};

const rowFindings = (
  { evidence: { index }, areas, files }: AreaEvidence,
  area: Area,
  scope: ReturnType<typeof scopeOf>,
) => {
  const isNotHere = new Set<string>(area.notHere.map(({ row }) => row));
  const isHandedOff = new Set<string>(area.handoffs.map(({ row }) => row));
  const isNewAnywhere = (id: string) => areas.some((other) => isNewRowOf(other)(id));
  const isPlaced = (id: string) => scope.lists(id) || isNotHere.has(id);
  const fromReadFiles = [...new Set(area.reads.flatMap(files.matching))].flatMap((file) =>
    files
      .rowsFrom(file)
      .filter((row) => needsListing(row) && !isNewAnywhere(row.id) && !isPlaced(row.id))
      .map(({ id }) => found("area-row", id, `comes from ${file}, which ${area.slug} reads`)),
  );
  const ownReferences = index.rows
    .filter(Row.guards["reference-item"])
    .filter(({ id }) => isInRange(area.referenceIds)(id) && !scope.lists(id) && !isHandedOff.has(id))
    .map(({ id }) =>
      found("area-row", id, `is a reference row of ${area.slug}, and none of its features lists it`),
    );
  const isHandedHere = ({ row, to }: Area["handoffs"][number]) =>
    area.features.includes(to) &&
    !isNotHere.has(row) &&
    !index.listedBy(row).some((feature) => feature.id === to);
  const handedHere = areas.flatMap(({ slug, handoffs }) =>
    handoffs
      .values()
      .filter(isHandedHere)
      .map(({ row, to }) => found("area-row", row, `${slug} hands it to ${to}, and ${to} does not list it`))
      .toArray(),
  );
  return [...fromReadFiles, ...ownReferences, ...handedHere];
};

const isShownInAScenario = (row: Row) =>
  proofKindOf(row) === "scenario" && !Row.isAnyOf(["acceptance-line", "journey", "feature"])(row);

const coveredOutsideAScenario = (index: RowIndex, feature: Feature) =>
  rowsOf(index, feature.bears)
    .filter(Row.guards.assumption)
    .flatMap((assumption) => (proofKindOf(assumption) === "scenario" ? [] : (assumption.cites ?? [])));

const featureLineFindings = (index: RowIndex, feature: Feature) => {
  const cited = new Set<string>([
    ...index.linesOf(feature.id).flatMap(({ cites }) => cites),
    ...coveredOutsideAScenario(index, feature),
  ]);
  return rowsOf(index, feature.bears)
    .filter((row) => (needsLine(row) || isShownInAScenario(row)) && !cited.has(row.id))
    .map(({ id }) => found("feature-line", id, `${feature.id} has it in \`bears\``));
};

const sentencesIn = (words: string) => words.split(/[.!?]["”]?\s+/).filter((part) => part !== "").length;

const describesAText =
  /\b(says that|that says|that names|which says|a text that|with a message that|an error that says)\b/i;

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
    ...formRules.flatMap(({ breaks, message }) => (breaks(line.words) ? [message] : [])),
  ].map((message) => found("line-form", line.id, message));
};

const writeFindings = ({ evidence: { index } }: AreaEvidence, area: Area) =>
  featuresOf(index, area)
    .filter(({ answer }) => answer === "In")
    .flatMap((feature) => [
      ...featureLineFindings(index, feature),
      ...index.linesOf(feature.id).flatMap(lineFindings(feature)),
    ]);

const textOf = ({ id, words }: Row, ...more: ReadonlyArray<string>) => [id, words, ...more].join("\n");

export const textReadOf = (index: RowIndex, areas: ReadonlyArray<Area>) => (feature: Feature) => {
  const isNew = (id: string) => areas.some((area) => isNewRowOf(area)(id));
  const lines = index.linesOf(feature.id).map((line) => textOf(line, ...line.cites.toSorted()));
  const written = rowsOf(index, feature.bears).flatMap((row) =>
    isNew(row.id) ? [textOf(row, proofKindOf(row))] : [],
  );
  const text = [...feature.bears.toSorted(), ...lines.toSorted(), ...written.toSorted()].join("\n");
  return (Hash.string(text) >>> 0).toString(16).padStart(8, "0");
};

const auditFindingsOf =
  (rounds: ReadonlyArray<Audit>, textRead: (feature: Feature) => string) => (feature: Feature) => {
    const ofFeature = rounds.filter((round) => round.feature === feature.id);
    const newest = ofFeature.toSorted((first, second) => second.round - first.round).at(0);
    if (newest === undefined) return [found("audit", feature.id, "no audit round has it")];
    const fixed = newest.items.filter(({ resolution }) => resolution?.kind === "fixed");
    const text = textRead(feature);
    const isRead = fixed.length > 0 || newest.read === text;
    return [
      ...ofFeature.flatMap(({ round, items }) =>
        items.flatMap(({ resolution, words }) =>
          resolution === undefined
            ? [`round ${round} has an item with no resolution: ${words.slice(0, 80)}`]
            : [],
        ),
      ),
      ...(fixed.length === 0
        ? []
        : [
            `round ${newest.round} had ${fixed.length} item(s) to fix: a new auditor reads the feature again`,
          ]),
      ...(isRead
        ? []
        : [
            `round ${newest.round} read the text ${newest.read}, and the text is now ${text}: a new auditor reads the feature again`,
          ]),
    ].map((message) => found("audit", feature.id, message));
  };

const auditFindings = ({ evidence: { index }, areas, audits }: AreaEvidence, area: Area) =>
  featuresOf(index, area)
    .filter(({ answer }) => answer === "In")
    .flatMap(
      auditFindingsOf(
        audits.filter((audit) => audit.area === area.slug),
        textReadOf(index, areas),
      ),
    );

export const areaCheckOf = (areaEvidence: AreaEvidence) => {
  const { evidence } = areaEvidence;
  const ofSpec = new Map(specNames.map((spec) => [spec, reportSpec(evidence, spec)] as const));
  const stageFindings: Record<
    Stage,
    (area: Area, scope: ReturnType<typeof scopeOf>) => ReadonlyArray<Finding>
  > = {
    enumerate: (area, scope) => [
      ...sourceFindings(areaEvidence, area, scope),
      ...rowFindings(areaEvidence, area, scope),
    ],
    write: (area) => writeFindings(areaEvidence, area),
    audit: (area) => auditFindings(areaEvidence, area),
  };
  return (area: Area, stage: Stage) => {
    const scope = scopeOf(evidence.index, area);
    const reported = (ofSpec.get(area.spec) ?? []).filter(
      (finding) => scope.has(finding.subject) && !isOpenAt(stage)(finding),
    );
    const reached = stages.slice(0, stages.indexOf(stage) + 1);
    return [...reported, ...reached.flatMap((each) => stageFindings[each](area, scope))];
  };
};

export const stopOf = (check: ReturnType<typeof areaCheckOf>, area: Area) =>
  stages
    .values()
    .map((stage) => ({ stage, findings: check(area, stage) }))
    .find(({ findings }) => findings.length > 0);
