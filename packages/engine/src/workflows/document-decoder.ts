import {
  decodeMessageWorkflowDocument,
  decodeRunWorkflowDocument,
  type MessageWorkflowDocument,
  RunWorkflowDocument,
  triggerCatalog,
  type TriggerCatalogEntry,
  WorkflowDocumentTrigger,
  type WorkflowTextRefusal,
} from "@cogwork/contracts";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import * as SchemaIssue from "effect/SchemaIssue";
import {
  type Alias,
  type Document,
  isMap,
  isNode,
  isScalar,
  isSeq,
  LineCounter,
  parseDocument,
  visit,
} from "yaml";

import { resultCheck } from "./result-check";

type RefusalPath = WorkflowTextRefusal["path"];
type WorkflowDocument = RunWorkflowDocument | MessageWorkflowDocument;

const Settings = Schema.Record(Schema.String, Schema.Unknown);
type Settings = typeof Settings.Type;

interface Fault {
  readonly path: RefusalPath;
  readonly field: string;
  readonly key: string;
  readonly message: string;
  readonly when: string;
}

interface RefusalCase {
  readonly applies: (fault: Fault) => boolean;
  readonly path?: (fault: Fault) => RefusalPath;
  readonly reason: (fault: Fault) => string;
}

const textParts = /^---\r?\n((?:[\s\S]*?\r?\n)??)---(?:\r?\n|$)([\s\S]*)$/;

const runKeys = Object.keys(RunWorkflowDocument.fields.settings.fields);
const triggerWords = new Set<string>(WorkflowDocumentTrigger.discriminants);
const parameterKinds = new Map(
  triggerCatalog.flatMap(({ key, parameters }) =>
    parameters.map(({ name, kind }) => [`${key} ${name}`, kind] as const),
  ),
);

const isMissing = ({ message }: Fault) => message === "Missing key";
const isEmptyList = (fault: Fault) => isMissing(fault) && fault.field.endsWith(".*");
const isAbsent = (fault: Fault) => isMissing(fault) && !isEmptyList(fault);
const isExcess = ({ message }: Fault) => message === "Expected no excess property";
const isUnknownSetting = (fault: Fault) => isExcess(fault) && fault.path.length === 1;
const isUnknownParameter = (fault: Fault) => isExcess(fault) && fault.path.length === 3;
const isTriggerItem = ({ field }: Fault) => field === "triggers.*";
const isParameterOf =
  (kind: TriggerCatalogEntry["parameters"][number]["kind"]) =>
  ({ path, key, when }: Fault) =>
    path.length === 3 && parameterKinds.get(`${when} ${key}`) === kind;
const isDuration = isParameterOf("duration");
const isDateTime = isParameterOf("date-time");

const pathOfWhen = ({ path }: Fault) => [...path, "when"];

const unknownParameterCase = (key: string, reason: string): RefusalCase => ({
  applies: (fault) => isUnknownParameter(fault) && fault.key === key,
  reason: () => reason,
});

const refusalCasesByPriority: ReadonlyArray<RefusalCase> = [
  {
    applies: (fault) => isUnknownSetting(fault) && !runKeys.includes(fault.key),
    reason: ({ key }) => `"${key}" is not a field of a Workflow`,
  },
  {
    applies: isUnknownSetting,
    reason: ({ key }) => `A Workflow that sends a message has no setting of a Run: "${key}"`,
  },
  {
    applies: (fault) => isAbsent(fault) && !isDateTime(fault),
    reason: () => "The document does not have this field",
  },
  {
    applies: (fault) => fault.field === "time-limit" || isDuration(fault),
    reason: () => "Use a number and m, h or d, for example 30m",
  },
  { applies: isParameterOf("time-of-day"), reason: () => "Use a time of day, for example 09:00" },
  { applies: isDateTime, reason: () => "Use a date and a time, for example 2026-12-19T12:00" },
  {
    applies: (fault) => isEmptyList(fault) && !isTriggerItem(fault),
    path: ({ path }) => path.slice(0, -1),
    reason: () => "Use a list with at least one item",
  },
  {
    applies: (fault) => !isTriggerItem(fault) && !isUnknownParameter(fault),
    reason: ({ message }) => message,
  },
  {
    applies: (fault) => isTriggerItem(fault) && isEmptyList(fault),
    path: () => ["triggers"],
    reason: () => "A Workflow needs a Trigger",
  },
  { applies: (fault) => isTriggerItem(fault) && fault.when === "", reason: () => "A Trigger needs `when`" },
  {
    applies: (fault) => isTriggerItem(fault) && !triggerWords.has(fault.when),
    path: pathOfWhen,
    reason: ({ when }) => `No Trigger has the key "${when}"`,
  },
  {
    applies: isTriggerItem,
    path: pathOfWhen,
    reason: () => "A Workflow that sends a message has only schedule Triggers",
  },
  unknownParameterCase("started-by", "Only a GitHub Trigger says who can start a Run"),
  unknownParameterCase("filters", "This Trigger has no filter"),
  unknownParameterCase("where", 'Only the Trigger "A Run of a Workflow ended" has a match'),
  {
    applies: isUnknownParameter,
    reason: ({ when, key }) => `The Trigger "${when}" has no parameter "${key}"`,
  },
];

const settingsProblem = (faults: ReadonlyArray<Fault>) =>
  refusalCasesByPriority.flatMap(({ applies, path, reason }) =>
    faults.flatMap((fault) =>
      applies(fault) ? [{ path: path?.(fault) ?? fault.path, reason: reason(fault) }] : [],
    ),
  )[0];

const formatIssue = SchemaIssue.makeFormatterStandardSchemaV1();
const isSegment = Predicate.or(Predicate.isString, Predicate.isNumber);

const whenAt = ({ triggers }: Settings, [, index]: RefusalPath) => {
  const trigger: unknown = Array.isArray(triggers) ? triggers[Number(index)] : undefined;
  return Predicate.hasProperty(trigger, "when") && Predicate.isString(trigger.when) ? trigger.when : "";
};

const settingsFaults = ({ issue }: Schema.SchemaError, settings: Settings) =>
  formatIssue(issue)
    .issues.map(({ message, path = [] }) => ({ message, segments: path.filter(isSegment) }))
    .filter(({ segments }) => segments[0] === "settings")
    .map(({ message, segments: [, ...path] }) => ({
      path,
      field: path.map((segment) => (Predicate.isNumber(segment) ? "*" : segment)).join("."),
      key: String(path.at(-1)),
      message,
      when: whenAt(settings, path),
    }));

const nodeAt = (document: Document, path: RefusalPath) => {
  const parent = path.length === 1 ? document.contents : document.getIn(path.slice(0, -1), true);
  const last = path.at(-1);
  if (isMap(parent)) {
    return parent.items.find(({ key }) => isScalar(key) && String(key.value) === last)?.key;
  }
  return isSeq(parent) ? parent.items[Number(last)] : undefined;
};

const lineOfNode = (lines: LineCounter, node: ReturnType<typeof nodeAt>) =>
  isNode(node) && node.range ? lines.linePos(node.range[0]).line + 1 : undefined;

const lineOf = (document: Document, lines: LineCounter, path: RefusalPath): number => {
  if (path.length === 0) return 2;
  return lineOfNode(lines, nodeAt(document, path)) ?? lineOf(document, lines, path.slice(0, -1));
};

const unresolvedAlias = (document: Document) => {
  const anchors = new Set<string>();
  const unresolved: Array<Alias> = [];
  visit(document, {
    Value: (_key, { anchor }) => {
      if (anchor) anchors.add(anchor);
    },
    Alias: (_key, alias) => {
      if (anchors.has(alias.source)) return undefined;
      unresolved.push(alias);
      return visit.BREAK;
    },
  });
  return unresolved[0];
};

const refusal = (line: number, reason: string, path: RefusalPath = []) => ({ path, line, reason });

const syntaxReason = (message: string) =>
  message
    .split("\n", 1)
    .join("")
    .replace(/ at line \d+, column \d+:?$/, "");

const decodeSettings = Schema.decodeUnknownOption(Settings);

const longestFrontMatter = 65_536;

const readFrontMatter = (frontMatter: string) => {
  if (frontMatter.length > longestFrontMatter) {
    return Result.fail(refusal(2, `The front matter is longer than ${longestFrontMatter} characters`));
  }
  const lines = new LineCounter();
  const document = parseDocument(frontMatter, { lineCounter: lines, logLevel: "error" });
  const [error] = document.errors;
  if (error) {
    return Result.fail(refusal((error.linePos?.[0].line ?? 1) + 1, syntaxReason(error.message)));
  }
  const alias = unresolvedAlias(document);
  if (alias) {
    return Result.fail(refusal(lineOfNode(lines, alias) ?? 2, `The alias "*${alias.source}" has no anchor`));
  }
  return Result.fromOption(decodeSettings(document.toJS()), () =>
    refusal(2, "The front matter is not a list of fields"),
  ).pipe(
    Result.map((settings) => ({ settings, lineAt: (path: RefusalPath) => lineOf(document, lines, path) })),
  );
};

const resultProblem = ({ result }: Settings) =>
  Predicate.isObject(result) ? Option.getOrUndefined(Result.getFailure(resultCheck(result))) : undefined;

const emptyBodyReason = (sendsMessage: boolean) =>
  sendsMessage ? "A Workflow that sends a message needs the text" : "A Workflow needs instructions";

const decodeForm = (
  settings: Settings,
  body: string,
  sendsMessage: boolean,
): Result.Result<WorkflowDocument, Schema.SchemaError> => {
  const decode = sendsMessage ? decodeMessageWorkflowDocument : decodeRunWorkflowDocument;
  return decode({ settings: { ...settings, triggers: settings.triggers ?? [] }, body }, { errors: "all" });
};

const readWorkflowText = (text: string): Result.Result<WorkflowDocument, WorkflowTextRefusal> => {
  const parts = textParts.exec(text);
  if (parts === null) return Result.fail(refusal(1, "The text has no front matter"));
  const [, frontMatter = "", body = ""] = parts;
  const read = readFrontMatter(frontMatter);
  if (Result.isFailure(read)) return Result.fail(read.failure);
  const { settings, lineAt } = read.success;
  const sendsMessage = Object.hasOwn(settings, "sends-to");
  const decoded = decodeForm(settings, body, sendsMessage);
  const faults = Result.isFailure(decoded) ? settingsFaults(decoded.failure, settings) : [];
  const problem = settingsProblem(faults) ?? resultProblem(settings);
  if (problem) return Result.fail(refusal(lineAt(problem.path), problem.reason, problem.path));
  return Result.mapError(decoded, () =>
    refusal(frontMatter.split("\n").length + 2, emptyBodyReason(sendsMessage)),
  );
};

export const decodeWorkflowText = (text: string) =>
  Result.try({
    try: () => readWorkflowText(text),
    catch: (cause) => refusal(2, syntaxReason(String(cause).replace(/^\w+: /, ""))),
  }).pipe(Result.flatMap((read) => read));
