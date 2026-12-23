import type { AreaEvidence } from "./area-check.ts";
import { type Area, type IdRange, isNewRowIn, rowsBySource } from "./area.ts";
import { finding } from "./finding.ts";
import { type Evidence, isUnlistedIn } from "./report.ts";
import { rowsOf, specOfFeature } from "./row-index.ts";
import { type Feature, Row } from "./row.ts";

const planFinding = (subject: string, message: string) => finding("plan", subject, message);

const slugsOf = (areas: ReadonlyArray<Area>) => areas.map(({ slug }) => slug).join(", ");

const ownerFinding = (subject: string, owners: ReadonlyArray<Area>, none: string) => {
  if (owners.length === 1) return [];
  return [
    planFinding(subject, owners.length === 0 ? none : `${owners.length} areas have it: ${slugsOf(owners)}`),
  ];
};

const ownersBy = (areas: ReadonlyArray<Area>, idsOf: (area: Area) => ReadonlyArray<string>) => {
  const owned = Map.groupBy(
    areas.flatMap((area) => [...new Set(idsOf(area))].map((id) => ({ id, area }))),
    ({ id }) => id,
  );
  return (id: string) => (owned.get(id) ?? []).map(({ area }) => area);
};

const sameSlug = (areas: ReadonlyArray<Area>) =>
  Map.groupBy(areas, ({ slug }) => slug)
    .entries()
    .filter(([, same]) => same.length > 1)
    .map(([slug, same]) =>
      planFinding(slug, `${same.length} records have this slug, and their spec or their IDs differ`),
    )
    .toArray();

const featureOfOtherSpec = (area: Area) => (feature: Feature) => {
  const spec = specOfFeature(feature);
  return spec === area.spec
    ? []
    : [planFinding(area.slug, `names ${feature.id}, a feature of the ${spec} spec`)];
};

const wrongFeatures = ({ index }: Evidence, area: Area) =>
  rowsOf(index, area.features).flatMap((row) =>
    Row.matchOrElse(row, { feature: featureOfOtherSpec(area) }, (other) => [
      planFinding(area.slug, `names ${other.id} as a feature, and that row is a ${other.kind}`),
    ]),
  );

const rangeText = ({ prefix, from, to }: IdRange) => `${prefix}-${from} to ${prefix}-${to}`;

const emptyRanges = (areas: ReadonlyArray<Area>) =>
  areas.flatMap(({ slug, assumptionIds }) =>
    assumptionIds.from > assumptionIds.to
      ? [planFinding(slug, `its IDs ${rangeText(assumptionIds)} are an empty range`)]
      : [],
  );

const overlap = (first: IdRange, second: IdRange) =>
  first.prefix === second.prefix && first.from <= second.to && second.from <= first.to;

const sharedRanges = (areas: ReadonlyArray<Area>) =>
  areas.flatMap((first, position) =>
    areas
      .slice(position + 1)
      .values()
      .filter((second) => overlap(first.assumptionIds, second.assumptionIds))
      .map((second) =>
        planFinding(
          first.slug,
          `its IDs ${rangeText(first.assumptionIds)} and the IDs ${rangeText(second.assumptionIds)} of ${second.slug} overlap`,
        ),
      )
      .toArray(),
  );

const unknownIds = ({ index }: Evidence, area: Area) =>
  [
    ...area.features,
    ...area.rows,
    ...area.notHere.map(({ row }) => row),
    ...area.toOthers.flatMap(({ row, feature }) => [row, feature]),
  ].flatMap((id) =>
    index.byId.has(id) ? [] : [planFinding(area.slug, `names ${id}, and no row has this ID`)],
  );

const wrongHandOver =
  ({ index }: Evidence, area: Area) =>
  ({ row, feature }: Area["toOthers"][number]) => {
    const target = index.byId.get(feature);
    const isAFeatureOfADifferentArea =
      target === undefined || (Row.guards.feature(target) && !area.features.includes(feature));
    return isAFeatureOfADifferentArea
      ? []
      : [planFinding(area.slug, `gives ${row} to ${feature}, and that is not a feature of a different area`)];
  };

const emptyReads = ({ index }: Evidence, area: Area) => {
  const rowsFrom = rowsBySource(index.rows);
  return area.reads.flatMap((source) =>
    rowsFrom(source).length > 0
      ? []
      : [planFinding(area.slug, `reads ${source}, and no row has this source`)],
  );
};

const auditsOfNoArea = (areas: ReadonlyArray<Area>, audits: AreaEvidence["audits"]) => {
  const slugs = new Set(areas.map(({ slug }) => slug));
  return [...new Set(audits.map(({ area }) => area))].flatMap((slug) =>
    slugs.has(slug) ? [] : [planFinding(slug, "an audit record names this area, and no area has this slug")],
  );
};

export const planFindings = ({ evidence, areas, audits }: AreaEvidence) => {
  const featureOwners = ownersBy(areas, ({ features }) => features);
  const rowOwners = ownersBy(areas, ({ rows }) => rows);
  const isUnlisted = isUnlistedIn(evidence);
  const isNewRow = isNewRowIn(areas);
  const hasOrNeedsAnOwner = (row: Row) =>
    rowOwners(row.id).length > 0 || (isUnlisted(row) && !isNewRow(row.id));
  return [
    ...sameSlug(areas),
    ...areas.flatMap((area) => [
      ...wrongFeatures(evidence, area),
      ...unknownIds(evidence, area),
      ...area.toOthers.flatMap(wrongHandOver(evidence, area)),
      ...emptyReads(evidence, area),
    ]),
    ...auditsOfNoArea(areas, audits),
    ...emptyRanges(areas),
    ...sharedRanges(areas),
    ...evidence.index.rows
      .filter(Row.guards.feature)
      .flatMap(({ id }) => ownerFinding(id, featureOwners(id), "no area has this feature")),
    ...evidence.index.rows
      .filter(hasOrNeedsAnOwner)
      .flatMap(({ id }) =>
        ownerFinding(id, rowOwners(id), "no feature lists it, and no area has it in `rows`"),
      ),
  ];
};
