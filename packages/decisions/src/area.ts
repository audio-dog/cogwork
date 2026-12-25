import * as Hash from "effect/Hash";
import * as Schema from "effect/Schema";

import { specNames } from "./row-index.ts";
import { type Row, RowId } from "./row.ts";

const IdRange = Schema.Struct({
  prefix: Schema.NonEmptyString,
  from: Schema.Int,
  to: Schema.Int,
});
export type IdRange = typeof IdRange.Type;

// A slug that ends with a number would take the second spec file of a different area: `threads-2.md`.
const Slug = Schema.String.check(Schema.isPattern(/^[a-z](?:[a-z0-9-]*[a-z])?$/));

export const Area = Schema.Struct({
  slug: Slug,
  spec: Schema.Literals(specNames),
  about: Schema.NonEmptyString,
  features: Schema.Array(RowId),
  rows: Schema.Array(RowId),
  assumptionIds: IdRange,
  reads: Schema.Array(Schema.NonEmptyString),
  notHere: Schema.Array(Schema.Struct({ row: RowId, reason: Schema.NonEmptyString })),
  toOthers: Schema.Array(Schema.Struct({ row: RowId, feature: RowId })),
});
export type Area = typeof Area.Type;

export const digestOf = (text: string) => (Hash.string(text) >>> 0).toString(16).padStart(8, "0");

export const AreaFile = Schema.fromJsonString(Schema.Array(Area));

const headOf = ({ spec, assumptionIds: { prefix, from, to } }: Area) => `${spec} ${prefix} ${from} ${to}`;

const joinOneSlug = (records: ReadonlyArray<Area>) => {
  const [first] = records;
  const canJoin = first !== undefined && new Set(records.map(headOf)).size === 1;
  if (!canJoin) return records;
  return [
    {
      ...first,
      features: [...new Set(records.flatMap(({ features }) => features))],
      rows: [...new Set(records.flatMap(({ rows }) => rows))],
      reads: [...new Set(records.flatMap(({ reads }) => reads))],
      notHere: records.flatMap(({ notHere }) => notHere),
      toOthers: records.flatMap(({ toOthers }) => toOthers),
    },
  ];
};

export const joinAreaRecords = (records: ReadonlyArray<Area>) =>
  [...Map.groupBy(records, ({ slug }) => slug).values()].flatMap(joinOneSlug);

export const Resolution = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("fixed"), rows: Schema.Array(RowId) }),
  Schema.Struct({ kind: Schema.Literal("rejected"), reason: Schema.NonEmptyString }),
]).pipe(Schema.toTaggedUnion("kind"));

export const Audit = Schema.Struct({
  area: Slug,
  round: Schema.Int,
  feature: Schema.optionalKey(RowId),
  read: Schema.NonEmptyString,
  listed: Schema.Int,
  covered: Schema.Int,
  items: Schema.Array(
    Schema.Struct({
      words: Schema.NonEmptyString,
      source: Schema.NonEmptyString,
      verdict: Schema.Literals(["in-part", "not-covered", "wrong"]),
      rows: Schema.Array(RowId),
      resolution: Schema.optionalKey(Resolution),
    }),
  ),
});
export type Audit = typeof Audit.Type;

const headOfAudit = ({ area, round, feature, read, listed, covered }: Audit) =>
  [area, round, feature, read, listed, covered].join(" ");

export const joinAuditRecords = (records: ReadonlyArray<Audit>) =>
  [...Map.groupBy(records, headOfAudit).values()].flatMap(([first, ...more]) =>
    first === undefined
      ? []
      : [
          {
            ...first,
            items: [first, ...more]
              .flatMap(({ items }) => items)
              .filter(
                (item, position, items) =>
                  items.findIndex((other) => other.source === item.source && other.words === item.words) ===
                  position,
              ),
          },
        ],
  );

export const AuditFile = Schema.fromJsonString(Schema.Array(Audit));

export const isInRange =
  ({ prefix, from, to }: IdRange) =>
  (id: string) => {
    const digits = id.startsWith(`${prefix}-`) ? id.slice(prefix.length + 1) : "";
    const number = /^[1-9]\d*$/.test(digits) ? Number(digits) : Number.NaN;
    return number >= from && number <= to;
  };

export const isNewRowIn = (areas: ReadonlyArray<Area>) => (id: string) =>
  areas.some((area) => isInRange(area.assumptionIds)(id));

export const sourceOf = (link: string) => link.replace(/#L\d+(?:-L\d+)?$/, "");

export const rowsBySource = (rows: ReadonlyArray<Row>) => {
  const bySource = Map.groupBy(
    rows.flatMap((row) => [...new Set(row.sources.map(sourceOf))].map((source) => ({ source, row }))),
    ({ source }) => source,
  );
  return (source: string) => (bySource.get(sourceOf(source)) ?? []).map(({ row }) => row);
};
