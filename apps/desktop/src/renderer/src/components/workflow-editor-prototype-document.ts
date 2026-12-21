// PROTOTYPE — throwaway. The text of a Workflow document: the front matter, the body, and the
// writes of a form control that keep what a person wrote (wayfinder ticket #1536). Delete this
// file with the other workflow-editor-prototype files.

import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import type * as Schema from "effect/Schema";
import {
  Document,
  isCollection,
  isMap,
  isNode,
  isPair,
  isScalar,
  isSeq,
  type Node,
  type Pair,
  parseDocument,
  type Scalar,
  visit,
  YAMLSeq,
} from "yaml";

import { fieldOrder } from "./workflow-editor-prototype-catalog";

export type FrontMatterValue = Schema.Json;
export type FrontMatterPath = ReadonlyArray<string | number>;

export interface DocumentParts {
  /** The lines between the two fences, each with its line end. `null`: the text has no front matter. */
  readonly frontMatter: string | null;
  /** The text after the second fence, with the empty line that follows the fence. */
  readonly body: string;
}

const fence = "---\n";

export const splitDocument = (text: string): DocumentParts => {
  if (!text.startsWith(fence)) return { frontMatter: null, body: text };
  const end = text.indexOf(`\n${fence}`, fence.length - 1);
  if (end === -1) return { frontMatter: null, body: text };
  return { frontMatter: text.slice(fence.length, end + 1), body: text.slice(end + 1 + fence.length) };
};

export const joinDocument = (parts: DocumentParts) =>
  parts.frontMatter === null ? parts.body : `${fence}${parts.frontMatter}${fence}${parts.body}`;

/** The instructions as a person edits them: the body without the empty line after the fence. */
export const bodyOf = (text: string) => {
  const { frontMatter, body } = splitDocument(text);
  return frontMatter !== null && body.startsWith("\n") ? body.slice(1) : body;
};

export const writeBody = (text: string, body: string) => {
  const { frontMatter } = splitDocument(text);
  return joinDocument({ frontMatter, body: frontMatter === null ? body : `\n${body}` });
};

// `yaml` prints `[ a, b ]`, and the documents have `[a, b]` beside `{ a: b }`. The print of a flow
// list without the padding keeps each line that a write does not change.
const withoutPadding = (list: YAMLSeq) => {
  list.toString = (context, onComment, onChompKeep) =>
    YAMLSeq.prototype.toString.call(
      list,
      context && { ...context, flowCollectionPadding: "" },
      onComment,
      onChompKeep,
    );
};

const printed = (document: Document) => {
  if (isMap(document.contents) && document.contents.items.length === 0) return "";
  visit(document, {
    Seq: (_key, list) => {
      if (list.flow) withoutPadding(list);
    },
  });
  return document.toString({ lineWidth: 0 });
};

const isLeaf = (value: FrontMatterValue): value is string | number | boolean | null =>
  value === null || Predicate.isString(value) || Predicate.isNumber(value) || Predicate.isBoolean(value);

/** How many maps are inside the value. A list of maps never goes on one line. */
const mapDepth = (value: FrontMatterValue): number => {
  if (isLeaf(value)) return 0;
  if (Array.isArray(value)) return value.every(isLeaf) ? 0 : Number.POSITIVE_INFINITY;
  return 1 + Math.max(0, ...Object.values(value).map(mapDepth));
};

type Ancestors = ReadonlyArray<Document | Node | Pair>;

const keyAbove = (ancestors: Ancestors, path: FrontMatterPath) => {
  const parent = ancestors.at(-1);
  if (parent === undefined) return path.at(-1);
  return isPair(parent) && isScalar(parent.key) ? parent.key.value : undefined;
};

const isListItem = (ancestors: Ancestors, path: FrontMatterPath) => {
  const parent = ancestors.at(-1);
  return parent === undefined ? Predicate.isNumber(path.at(-1)) : isSeq(parent);
};

/**
 * A node for a value, in the style of the documents: a short list and a small map on one line
 * (`[linear]`, `{ verdict: approved }`), and a Trigger, the filters and a result schema as blocks.
 */
const styledNode = (document: Document, path: FrontMatterPath, value: FrontMatterValue) => {
  const node = document.createNode(value);
  visit(node, {
    Seq: (_key, list, ancestors) => {
      list.flow = list.items.every((item) => isScalar(item)) && keyAbove(ancestors, path) !== "filters";
    },
    Map: (_key, map, ancestors) => {
      map.flow = mapDepth(map.toJSON()) <= 2 && !isListItem(ancestors, path);
    },
  });
  return node;
};

const quotedTypes: ReadonlyArray<Scalar.Type | undefined> = ["QUOTE_DOUBLE", "QUOTE_SINGLE"];
const blockTypes: ReadonlyArray<Scalar.Type | undefined> = ["BLOCK_FOLDED", "BLOCK_LITERAL"];

/** The token of a scalar on one line, with the quotes of the scalar that it replaces. */
const scalarToken = (value: FrontMatterValue, replaces?: Scalar): Option.Option<string> => {
  if (!isLeaf(value) || blockTypes.includes(replaces?.type)) return Option.none();
  const token = new Document(value);
  if (isScalar(token.contents) && quotedTypes.includes(replaces?.type)) token.contents.type = replaces?.type;
  const text = token.toString({ lineWidth: 0 }).trimEnd();
  return text.includes("\n") ? Option.none() : Option.some(text);
};

/** The source with only the token of one scalar replaced. */
const withScalarReplaced = (frontMatter: string, target: Scalar, value: FrontMatterValue) =>
  Option.zipWith(
    scalarToken(value, target),
    Option.fromNullishOr(target.range),
    (token, [start, end]) => `${frontMatter.slice(0, start)}${token}${frontMatter.slice(end)}`,
  );

const orderOf = (key: string) => {
  const index = fieldOrder.indexOf(key);
  return index === -1 ? fieldOrder.length : index;
};

const keyOf = (pair: Pair) =>
  isScalar(pair.key) && Predicate.isString(pair.key.value) ? pair.key.value : "";

/** A new field goes before the first field that comes after it in the order of WM-20. */
const indexForField = (fields: ReadonlyArray<Pair>, key: string) => {
  const after = fields.findIndex((pair) => orderOf(keyOf(pair)) > orderOf(key));
  return after === -1 ? fields.length : after;
};

/** Where the line of a new field starts: the end of the field before it. */
const offsetForField = (document: Document, key: string): Option.Option<number> => {
  if (!isMap(document.contents)) return Option.none();
  const { items } = document.contents;
  const before = items[indexForField(items, key) - 1];
  if (before === undefined) return Option.some(0);
  return isNode(before.value) ? Option.fromNullishOr(before.value.range?.[2]) : Option.none();
};

/** The source with one line for a new field. */
const withFieldInserted = (frontMatter: string, document: Document, key: string, value: FrontMatterValue) =>
  Option.zipWith(
    scalarToken(value),
    offsetForField(document, key),
    (token, offset) => `${frontMatter.slice(0, offset)}${key}: ${token}\n${frontMatter.slice(offset)}`,
  );

const addField = (document: Document, key: string, value: FrontMatterValue) => {
  const node = styledNode(document, [key], value);
  if (!isMap(document.contents)) {
    document.set(key, node);
    return;
  }
  const { items } = document.contents;
  items.splice(indexForField(items, key), 0, document.createPair(key, node));
};

const place = (document: Document, path: FrontMatterPath, value: FrontMatterValue) => {
  const [first] = path;
  if (path.length === 1 && Predicate.isString(first) && !document.has(first)) {
    addField(document, first, value);
    return;
  }
  document.setIn(path, isLeaf(value) ? value : styledNode(document, path, value));
};

const parsed = (frontMatter: string) => {
  const document = parseDocument(frontMatter);
  const writable = document.errors.length === 0 && (document.contents === null || isMap(document.contents));
  return writable ? document : null;
};

/** The write that changes only its own bytes: a scalar for a scalar, or a scalar for a new field. */
const spliced = (
  frontMatter: string,
  document: Document,
  path: FrontMatterPath,
  value: FrontMatterValue,
): Option.Option<string> => {
  const target = document.getIn(path, true);
  if (isScalar(target)) return withScalarReplaced(frontMatter, target, value);
  const [first] = path;
  if (path.length !== 1 || !Predicate.isString(first) || document.has(first)) return Option.none();
  return withFieldInserted(frontMatter, document, first, value);
};

const printedWith = (document: Document, path: FrontMatterPath, value: FrontMatterValue) => {
  place(document, path, value);
  return printed(document);
};

const written = (frontMatter: string, path: FrontMatterPath, value: FrontMatterValue) => {
  const document = parsed(frontMatter);
  if (document === null || path.length === 0) return frontMatter;
  return Option.getOrElse(spliced(frontMatter, document, path, value), () =>
    printedWith(document, path, value),
  );
};

/** A list or a map with no item goes with its last item, so the document has no `requires: []`. */
const removeEmptyParents = (document: Document, path: FrontMatterPath) => {
  if (path.length === 0) return;
  const parent = document.getIn(path);
  if (!isCollection(parent) || parent.items.length > 0) return;
  document.deleteIn(path);
  removeEmptyParents(document, path.slice(0, -1));
};

const removed = (frontMatter: string, path: FrontMatterPath) => {
  const document = parsed(frontMatter);
  if (document === null || path.length === 0 || !document.hasIn(path)) return frontMatter;
  document.deleteIn(path);
  removeEmptyParents(document, path.slice(0, -1));
  return printed(document);
};

const withFrontMatter = (text: string, edit: (frontMatter: string) => string) => {
  const { frontMatter, body } = splitDocument(text);
  if (frontMatter === null) return text;
  return joinDocument({ frontMatter: edit(frontMatter), body });
};

/**
 * Sets one value in the front matter and returns the whole text. A scalar for an old scalar
 * replaces only its token, and a scalar for a new field adds one line. Each other write prints the
 * front matter again with the `yaml` Document, which keeps the comments, the order and the style
 * of the documents. A text that does not parse comes back with no change.
 */
export const writeFrontMatter = (text: string, path: FrontMatterPath, value: FrontMatterValue) =>
  withFrontMatter(text, (frontMatter) => written(frontMatter, path, value));

/** Deletes a key or a list item. A path that the document does not have changes nothing. */
export const removeFrontMatter = (text: string, path: FrontMatterPath) =>
  withFrontMatter(text, (frontMatter) => removed(frontMatter, path));
