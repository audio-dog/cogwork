import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

export const rowIdSource = String.raw`[A-Z]{1,3}(?:-[A-Z]{1,3})?-[A-Z]?\d{1,4}[a-z]?(?:\.\d{1,3})?`;

export const RowId = Schema.String.check(Schema.isPattern(new RegExp(`^${rowIdSource}$`))).pipe(
  Schema.brand("RowId"),
);
export type RowId = typeof RowId.Type;

export const ProofKind = Schema.Literals([
  "scenario",
  "harness-case",
  "module-test",
  "structure-check",
  "document",
]);
export type ProofKind = typeof ProofKind.Type;

const Proof = Schema.Union([ProofKind, Schema.Struct({ none: Schema.NonEmptyString })]);

const common = {
  id: RowId,
  ticket: Schema.Int,
  system: Schema.Literals(["shared", "chat", "afk"]),
  words: Schema.NonEmptyString,
  reason: Schema.optionalKey(Schema.String),
  sources: Schema.Array(Schema.String),
  proof: Proof,
  formerId: Schema.optionalKey(Schema.String),
};

export const Row = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("feature"),
    ...common,
    answer: Schema.Literals(["In", "Later", "Never", "Out (map)"]),
    does: Schema.optionalKey(Schema.NonEmptyString),
    files: Schema.optionalKey(Schema.Array(Schema.NonEmptyString)),
    bears: Schema.Array(RowId),
  }),
  Schema.Struct({ kind: Schema.Literal("decision"), ...common }),
  Schema.Struct({
    kind: Schema.Literal("rule"),
    ...common,
    when: Schema.optionalKey(Schema.Literals([...ProofKind.literals, "prototype-item", "feature"])),
  }),
  Schema.Struct({ kind: Schema.Literal("inference"), ...common }),
  Schema.Struct({ kind: Schema.Literal("finding"), ...common }),
  Schema.Struct({
    kind: Schema.Literal("prototype-item"),
    ...common,
    aspect: Schema.Literals(["behaviour", "state", "words", "layout"]),
  }),
  Schema.Struct({
    kind: Schema.Literal("acceptance-line"),
    ...common,
    feature: RowId,
    cites: Schema.Array(RowId),
  }),
  Schema.Struct({ kind: Schema.Literal("journey"), ...common, features: Schema.NonEmptyArray(RowId) }),
  Schema.Struct({
    kind: Schema.Literal("assumption"),
    ...common,
    state: Schema.Literals(["open", "accepted", "rejected"]),
    cites: Schema.optionalKey(Schema.Array(RowId)),
  }),
]).pipe(Schema.toTaggedUnion("kind"));
export type Row = typeof Row.Type;
export type Feature = Extract<Row, { readonly kind: "feature" }>;
export type AcceptanceLine = Extract<Row, { readonly kind: "acceptance-line" }>;

export const RowFile = Schema.fromJsonString(Schema.Array(Row));

export const proofKindOf = (row: Row) => (Predicate.isString(row.proof) ? row.proof : "none");

export const isWordsOrLayout = (row: Row) =>
  Row.guards["prototype-item"](row) && row.aspect !== "behaviour" && row.aspect !== "state";

export const isReplaced = (row: Row) => row.words.startsWith("Replaced by ");

const isProductRow = (row: Row) =>
  Predicate.isString(row.proof) || !row.proof.none.startsWith("not a product row");

export const needsPicture = (row: Row) => isWordsOrLayout(row) && !isReplaced(row) && isProductRow(row);

export const harnesses = ["claude-code", "codex", "cursor"] as const;

export const Result = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("live-run"),
    journey: RowId,
    harness: Schema.Literals(harnesses),
    passed: Schema.Boolean,
    commit: Schema.String.check(Schema.isPattern(/^[0-9a-f]{40}$/)),
    date: Schema.NonEmptyString,
    cliVersion: Schema.String,
    authentication: Schema.optionalKey(Schema.Literal("ramp-router")),
  }),
  Schema.Struct({ kind: Schema.Literal("picture-compare"), row: RowId, agrees: Schema.Boolean }),
]).pipe(Schema.toTaggedUnion("kind"));
export type Result = typeof Result.Type;

export const ResultFile = Schema.fromJsonString(Schema.Array(Result));
