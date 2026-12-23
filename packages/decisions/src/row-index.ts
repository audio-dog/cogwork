import type { Finding } from "./finding.ts";
import { type Feature, proofKindOf, Row } from "./row.ts";

export const specNames = ["chat", "workflows"] as const;
export type SpecName = (typeof specNames)[number];
export const specFolders: Record<SpecName, string> = {
  chat: "docs/spec/chat",
  workflows: "docs/spec/workflows",
};

const areaOf = (id: string) => id.slice(0, id.indexOf("-"));

export const specOfFeature = (feature: Feature): SpecName =>
  areaOf(feature.id) === "AU" ? "workflows" : "chat";

const hasAProofOutsideAScenario = (row: Row) => !["scenario", "none"].includes(proofKindOf(row));

export const citedOutsideAScenario = (rows: ReadonlyArray<Row>) =>
  rows
    .filter(Row.guards.assumption)
    .flatMap((assumption) => (hasAProofOutsideAScenario(assumption) ? (assumption.cites ?? []) : []));

export const indexRows = (rows: ReadonlyArray<Row>) => {
  const byId = new Map<string, Row>(rows.map((row) => [row.id, row]));
  const lines = rows.filter(Row.guards["acceptance-line"]);
  const linesByFeature = Map.groupBy(lines, (line): string => line.feature);
  const featuresByListedRow = Map.groupBy(
    rows.filter(Row.guards.feature).flatMap((feature) => feature.bears.map((id) => ({ id, feature }))),
    ({ id }): string => id,
  );
  const featuresByFile = Map.groupBy(
    rows
      .filter(Row.guards.feature)
      .flatMap((feature) => (feature.files ?? []).map((file) => ({ file, feature }))),
    ({ file }) => file,
  );
  const citedIds = new Set<string>([...lines.flatMap((line) => line.cites), ...citedOutsideAScenario(rows)]);
  const idByFormerId = new Map(
    rows.flatMap((row) => (row.formerId === undefined ? [] : [[row.formerId, row.id] as const])),
  );
  return {
    rows,
    byId,
    linesOf: (featureId: string) => linesByFeature.get(featureId) ?? [],
    listedBy: (id: string) => (featuresByListedRow.get(id) ?? []).map(({ feature }) => feature),
    readersOf: (file: string) => (featuresByFile.get(file) ?? []).map(({ feature }) => feature),
    isCited: (id: string) => citedIds.has(id),
    renamedTo: (formerId: string) => idByFormerId.get(formerId),
  };
};
export type RowIndex = ReturnType<typeof indexRows>;

export const rowsOf = (index: RowIndex, ids: ReadonlyArray<string>) =>
  ids.flatMap((id) => index.byId.get(id) ?? []);

const specsOfFeatures = (index: RowIndex, ids: ReadonlyArray<string>) => [
  ...new Set(rowsOf(index, ids).values().filter(Row.guards.feature).map(specOfFeature)),
];

const specsOfListedRow = (index: RowIndex, row: Row) => {
  const listed = [...new Set(index.listedBy(row.id).map(specOfFeature))];
  return listed.length === 0 ? specNames : listed;
};

export const specsOf = (index: RowIndex, row: Row): ReadonlyArray<SpecName> =>
  Row.matchOrElse(
    row,
    {
      feature: (feature) => [specOfFeature(feature)],
      "acceptance-line": (line) => specsOfFeatures(index, [line.feature]),
      journey: (journey) => specsOfFeatures(index, journey.features),
      rule: () => specNames,
    },
    (listedRow) => specsOfListedRow(index, listedRow),
  );

const dataFinding =
  (subject: string) =>
  (message: string): Finding => ({ group: "data", subject, message });

const duplicateIds = (rows: ReadonlyArray<Row>) =>
  Map.groupBy(rows, (row): string => row.id)
    .entries()
    .filter(([, sameId]) => sameId.length > 1)
    .map(([id, sameId]) => dataFinding(id)(`${sameId.length} rows have this ID`))
    .toArray();

const linkedIds = (row: Row) =>
  Row.matchOrElse(
    row,
    {
      feature: (feature) => ({ rows: feature.bears, features: [] }),
      "acceptance-line": (line) => ({ rows: line.cites, features: [line.feature] }),
      assumption: (assumption) => ({ rows: assumption.cites ?? [], features: [] }),
      journey: (journey) => ({ rows: [], features: journey.features }),
    },
    () => ({ rows: [], features: [] }),
  );

const brokenLinks = (index: RowIndex, row: Row) => {
  const linked = linkedIds(row);
  const absent = [...linked.rows, ...linked.features]
    .values()
    .filter((id) => !index.byId.has(id))
    .map((id) => `links to ${id}, and no row has this ID`);
  const notFeatures = rowsOf(index, linked.features)
    .values()
    .filter((target) => !Row.guards.feature(target))
    .map((target) => `names ${target.id} as a feature, and that row is a ${target.kind}`);
  return [...absent, ...notFeatures].map(dataFinding(row.id));
};

const isFeatureThatIsNotIn = (row: Row) => Row.guards.feature(row) && row.answer !== "In";

const isInFeature = (row: Row) => Row.guards.feature(row) && row.answer === "In";

const proofRules: ReadonlyArray<{
  readonly applies: (row: Row) => boolean;
  readonly allows: (proof: ReturnType<typeof proofKindOf>) => boolean;
  readonly message: string;
}> = [
  {
    applies: isFeatureThatIsNotIn,
    allows: (proof) => proof === "none",
    message: "is a feature that is not In, so its proof must be none",
  },
  {
    applies: isInFeature,
    allows: (proof) => proof !== "none",
    message: "is an In feature, so it must name a proof",
  },
  {
    applies: Row.isAnyOf(["acceptance-line", "journey"]),
    allows: (proof) => proof === "scenario",
    message: "is checked in a Scenario, so its proof must be scenario",
  },
];

const brokenProofRules = (row: Row) =>
  proofRules.flatMap((rule) =>
    rule.applies(row) && !rule.allows(proofKindOf(row)) ? [dataFinding(row.id)(rule.message)] : [],
  );

export const checkRows = (index: RowIndex) => [
  ...duplicateIds(index.rows),
  ...index.rows.flatMap((row) => [...brokenLinks(index, row), ...brokenProofRules(row)]),
];
