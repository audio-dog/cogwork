import type { AreaEvidence } from "./area-check.ts";
import { type Area, type IdRange, isNewRowIn, type SourceFiles } from "./area.ts";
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

const ownersBy = <Key>(areas: ReadonlyArray<Area>, keysOf: (area: Area) => ReadonlyArray<Key>) => {
  const owned = Map.groupBy(
    areas.flatMap((area) => [...new Set(keysOf(area))].map((key) => ({ key, area }))),
    ({ key }) => key,
  );
  return (key: Key) => (owned.get(key) ?? []).map(({ area }) => area);
};

const sameSlug = (areas: ReadonlyArray<Area>) =>
  Map.groupBy(areas, ({ slug }) => slug)
    .entries()
    .filter(([, same]) => same.length > 1)
    .map(([slug, same]) => planFinding(slug, `${same.length} areas have this slug`))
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

const rangesOf = (areas: ReadonlyArray<Area>) =>
  areas.flatMap(({ slug, referenceIds, assumptionIds }) =>
    [referenceIds, assumptionIds].map((range) => ({ slug, range })),
  );

const overlap = (first: IdRange, second: IdRange) =>
  first.prefix === second.prefix && first.from <= second.to && second.from <= first.to;

const rangeText = ({ prefix, from, to }: IdRange) => `${prefix}-${from} to ${prefix}-${to}`;

const emptyRanges = (areas: ReadonlyArray<Area>) =>
  rangesOf(areas).flatMap(({ slug, range }) =>
    range.from > range.to ? [planFinding(slug, `its IDs ${rangeText(range)} are an empty range`)] : [],
  );

const sharedRanges = (areas: ReadonlyArray<Area>) =>
  rangesOf(areas).flatMap((first, position, ranges) =>
    ranges
      .slice(position + 1)
      .filter((second) => overlap(first.range, second.range))
      .map((second) =>
        planFinding(
          first.slug,
          `its IDs ${rangeText(first.range)} and the IDs ${rangeText(second.range)} of ${second.slug} overlap`,
        ),
      ),
  );

const emptyReads = (files: SourceFiles, area: Area) => {
  const read = files.matchingAll(area.reads);
  return [
    ...area.reads
      .filter((glob) => files.matching(glob).length === 0)
      .map((glob) => planFinding(area.slug, `reads ${glob}, and no file has this path`)),
    ...area.noRow
      .filter(({ file }) => !read.has(file))
      .map(({ file }) => planFinding(area.slug, `gives a reason for ${file}, and does not read it`)),
  ];
};

const unknownRows = ({ index }: Evidence, area: Area) =>
  [
    ...area.features,
    ...area.rows,
    ...area.notHere.map(({ row }) => row),
    ...area.handoffs.flatMap(({ row, to }) => [row, to]),
  ].flatMap((id) =>
    index.byId.has(id) ? [] : [planFinding(area.slug, `names ${id}, and no row has this ID`)],
  );

const handoffsToNoFeature = ({ index }: Evidence, area: Area) =>
  rowsOf(
    index,
    area.handoffs.map(({ to }) => to),
  ).flatMap((row) =>
    Row.guards.feature(row)
      ? []
      : [planFinding(area.slug, `hands a row to ${row.id}, and that row is a ${row.kind}`)],
  );

const auditsOfNoArea = (areas: ReadonlyArray<Area>, audits: AreaEvidence["audits"]) => {
  const slugs = new Set(areas.map(({ slug }) => slug));
  return [...new Set(audits.map(({ area }) => area))].flatMap((slug) =>
    slugs.has(slug) ? [] : [planFinding(slug, "an audit record names this area, and no area has this slug")],
  );
};

export const planFindings = ({ evidence, areas, audits, files }: AreaEvidence) => {
  const featureOwners = ownersBy(areas, ({ features }) => features);
  const rowOwners = ownersBy(areas, ({ rows }) => rows);
  const readers = ownersBy(areas, ({ reads }) => [...files.matchingAll(reads)]);
  const isUnlisted = isUnlistedIn(evidence);
  const isNewRow = isNewRowIn(areas);
  const hasOrNeedsAnOwner = (row: Row) =>
    rowOwners(row.id).length > 0 || (isUnlisted(row) && !isNewRow(row.id));
  return [
    ...sameSlug(areas),
    ...areas.flatMap((area) => [
      ...wrongFeatures(evidence, area),
      ...unknownRows(evidence, area),
      ...handoffsToNoFeature(evidence, area),
      ...emptyReads(files, area),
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
    ...files.checkedOut.flatMap((file) =>
      ownerFinding(file, readers(file), "no area reads it, and no pattern excludes it"),
    ),
  ];
};
