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
  referenceIds: IdRange,
  assumptionIds: IdRange,
  reads: Schema.Array(Schema.NonEmptyString),
  noRow: Schema.Array(Schema.Struct({ file: Schema.NonEmptyString, reason: Schema.NonEmptyString })),
  notHere: Schema.Array(Schema.Struct({ row: RowId, reason: Schema.NonEmptyString })),
  handoffs: Schema.Array(Schema.Struct({ row: RowId, to: RowId })),
});
export type Area = typeof Area.Type;

export const AreaFile = Schema.fromJsonString(Schema.Array(Area));

export const Root = Schema.Struct({
  name: Slug,
  url: Schema.NonEmptyString,
  checkout: Schema.optionalKey(
    Schema.Struct({
      folder: Schema.NonEmptyString,
      commit: Schema.String.check(Schema.isPattern(/^[0-9a-f]{40}$/)),
      excluded: Schema.Array(
        Schema.Struct({ pattern: Schema.NonEmptyString, reason: Schema.NonEmptyString }),
      ),
    }),
  ),
});
export type Root = typeof Root.Type;

export const RootFile = Schema.fromJsonString(Schema.Array(Root));

export const Resolution = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("fixed"), rows: Schema.Array(RowId) }),
  Schema.Struct({ kind: Schema.Literal("rejected"), reason: Schema.NonEmptyString }),
]).pipe(Schema.toTaggedUnion("kind"));

export const Audit = Schema.Struct({
  area: Slug,
  round: Schema.Int,
  feature: RowId,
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

export const AuditFile = Schema.fromJsonString(Schema.Array(Audit));

export const isInRange =
  ({ prefix, from, to }: IdRange) =>
  (id: string) => {
    const digits = id.startsWith(`${prefix}-`) ? id.slice(prefix.length + 1) : "";
    const number = /^[1-9]\d*$/.test(digits) ? Number(digits) : Number.NaN;
    return number >= from && number <= to;
  };

export const isNewRowOf = (area: Area) => {
  const isReference = isInRange(area.referenceIds);
  const isAssumption = isInRange(area.assumptionIds);
  return (id: string) => isReference(id) || isAssumption(id);
};

export const isNewRowIn = (areas: ReadonlyArray<Area>) => (id: string) =>
  areas.some((area) => isNewRowOf(area)(id));

interface RootFiles {
  readonly root: Root;
  readonly files: ReadonlyArray<string>;
}

const escaped = (text: string) => text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);

const patternOf = (glob: string) =>
  new RegExp(
    `^${escaped(glob)
      .replaceAll(String.raw`\*\*/`, "(?:.*/)?")
      .replaceAll(String.raw`\*\*`, ".*")
      .replaceAll(String.raw`\*`, "[^/]*")}$`,
  );

const matcherOf = (globs: ReadonlyArray<string>) => {
  const patterns = globs.map(patternOf);
  return (text: string) => patterns.some((pattern) => pattern.test(text));
};

const filesToRead = ({ root, files }: RootFiles) => {
  const isExcluded = matcherOf((root.checkout?.excluded ?? []).map(({ pattern }) => pattern));
  return files.flatMap((file) => (isExcluded(file) ? [] : [`${root.name}:${file}`]));
};

export const sourceFilesOf = (roots: ReadonlyArray<RootFiles>, rows: ReadonlyArray<Row>) => {
  const fileOf = (source: string) => {
    const root = roots.find(({ root: { url } }) => source.startsWith(url))?.root;
    return root === undefined ? [] : [`${root.name}:${source.slice(root.url.length).replace(/[#?].*$/, "")}`];
  };
  const rowsByFile = Map.groupBy(
    rows.flatMap((row) => [...new Set(row.sources.flatMap(fileOf))].map((file) => ({ file, row }))),
    ({ file }) => file,
  );
  const checkedOut = roots.flatMap(filesToRead);
  const withNoCheckout = new Set(
    roots.flatMap(({ root }) => (root.checkout === undefined ? [root.name] : [])),
  );
  const hasNoCheckout = (file: string) => withNoCheckout.has(file.slice(0, file.indexOf(":")));
  const known = new Set([...checkedOut, ...rowsByFile.keys().filter(hasNoCheckout)]);
  const matching = (glob: string) => {
    if (glob.includes("*")) return [...known].filter(matcherOf([glob]));
    return known.has(glob) || hasNoCheckout(glob) ? [glob] : [];
  };
  return {
    checkedOut,
    fileOf,
    rowsFrom: (file: string) => (rowsByFile.get(file) ?? []).map(({ row }) => row),
    matching,
    matchingAll: (globs: ReadonlyArray<string>) => new Set(globs.flatMap(matching)),
  };
};
export type SourceFiles = ReturnType<typeof sourceFilesOf>;
