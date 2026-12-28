import {
  decodeMessageWorkflowDocument,
  decodeRunWorkflowDocument,
  type MessageWorkflowDocument,
  RunWorkflowDocument,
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
  readonly sendsMessage: boolean;
}

interface Row {
  readonly applies: (fault: Fault) => boolean;
  readonly path?: (fault: Fault) => RefusalPath;
  readonly reason: (fault: Fault) => string;
}

const textParts = /^---\r?\n((?:[\s\S]*?\r?\n)??)---(?:\r?\n|$)([\s\S]*)$/;

const runKeys = Object.keys(RunWorkflowDocument.fields.settings.fields);
const triggerWords = new Set<string>(WorkflowDocumentTrigger.discriminants);
const durationFields = [
  "time-limit",
  "triggers.*.interval",
  "triggers.*.quiet-for",
  "triggers.*.at-most-every",
  "triggers.*.catch-up-at-most",
];

const isAbsent = ({ message }: Fault) => message === "Missing key";
const isExcess = ({ message }: Fault) => message === "Expected no excess property";
const isUnknownSetting = (fault: Fault) => isExcess(fault) && fault.path.length === 1;
const isUnknownParameter = (fault: Fault) => isExcess(fault) && fault.path.length === 3;
const isTriggerItem = ({ field }: Fault) => field === "triggers.*";
const isTimeOf = (when: string) => (fault: Fault) =>
  fault.field === "triggers.*.at" && fault.when === when && !isExcess(fault);
const isTimeOfOnce = isTimeOf("schedule.once");

const pathOfWhen = ({ path }: Fault) => [...path, "when"];

const unknownParameterRow = (key: string, reason: string): Row => ({
  applies: (fault) => isUnknownParameter(fault) && fault.key === key,
  reason: () => reason,
});

const rowsBeforeWrongValue: ReadonlyArray<Row> = [
  {
    applies: (fault) => isUnknownSetting(fault) && !(fault.sendsMessage && runKeys.includes(fault.key)),
    reason: ({ key }) => `"${key}" is not a field of a Workflow`,
  },
  {
    applies: isUnknownSetting,
    reason: ({ key }) => `A Workflow that sends a message has no setting of a Run: "${key}"`,
  },
  {
    applies: (fault) => isAbsent(fault) && !isTriggerItem(fault) && !isTimeOfOnce(fault),
    reason: () => "The document does not have this field",
  },
  {
    applies: (fault) => durationFields.includes(fault.field) && !isExcess(fault),
    reason: () => "Use a number and m, h or d, for example 30m",
  },
  { applies: isTimeOf("schedule.daily"), reason: () => "Use a time of day, for example 09:00" },
  { applies: isTimeOfOnce, reason: () => "Use a date and a time, for example 2026-12-19T12:00" },
];

const rowsAfterWrongValue: ReadonlyArray<Row> = [
  {
    applies: (fault) => isTriggerItem(fault) && isAbsent(fault),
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
  unknownParameterRow("started-by", "Only a GitHub Trigger says who can start a Run"),
  unknownParameterRow("filters", "This Trigger has no filter"),
  unknownParameterRow("where", 'Only the Trigger "A Run of a Workflow ended" has a match'),
  {
    applies: isUnknownParameter,
    reason: ({ when, key }) => `The Trigger "${when}" has no parameter "${key}"`,
  },
];

const rows: ReadonlyArray<Row> = [
  ...rowsBeforeWrongValue,
  {
    applies: (fault) => !rowsAfterWrongValue.some(({ applies }) => applies(fault)),
    reason: ({ message }) => message,
  },
  ...rowsAfterWrongValue,
];

const settingsProblem = (faults: ReadonlyArray<Fault>) =>
  rows.flatMap(({ applies, path, reason }) =>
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

const settingsFaults = (
  { issue }: Schema.SchemaError,
  settings: Settings,
  sendsMessage: boolean,
): ReadonlyArray<Fault> =>
  formatIssue(issue)
    .issues.map(({ message, path = [] }) => ({ message, segments: path.filter(isSegment) }))
    .filter(({ segments }) => segments[0] === "settings")
    .map(({ message, segments: [, ...path] }) => ({
      path,
      field: path.map((segment) => (Predicate.isNumber(segment) ? "*" : segment)).join("."),
      key: String(path.at(-1)),
      message,
      when: whenAt(settings, path),
      sendsMessage,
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
  const aliases: Array<Alias> = [];
  visit(document, {
    Alias: (_key, alias) => {
      if (alias.resolve(document) === undefined) aliases.push(alias);
    },
  });
  return aliases[0];
};

const refusal = (line: number, reason: string, path: RefusalPath = []): WorkflowTextRefusal => ({
  path,
  line,
  reason,
});

const syntaxReason = (message: string) =>
  message
    .split("\n", 1)
    .join("")
    .replace(/ at line \d+, column \d+:?$/, "");

const decodeSettings = Schema.decodeUnknownOption(Settings);

const readFrontMatter = (frontMatter: string) => {
  const lines = new LineCounter();
  const document = parseDocument(frontMatter, { lineCounter: lines });
  const [error] = document.errors;
  if (error) {
    return Result.fail(refusal((error.linePos?.[0].line ?? 1) + 1, syntaxReason(error.message)));
  }
  return Result.try({
    try: () => decodeSettings(document.toJS()),
    catch: (cause) =>
      refusal(
        lineOfNode(lines, unresolvedAlias(document)) ?? 2,
        syntaxReason(String(cause).replace(/^\w+: /, "")),
      ),
  }).pipe(
    Result.flatMap(Result.fromOption(() => refusal(2, "The front matter is not a list of fields"))),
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

export const decodeWorkflowText = (text: string): Result.Result<WorkflowDocument, WorkflowTextRefusal> => {
  const parts = textParts.exec(text);
  if (parts === null) return Result.fail(refusal(1, "The text has no front matter"));
  const [, frontMatter = "", body = ""] = parts;
  const read = readFrontMatter(frontMatter);
  if (Result.isFailure(read)) return Result.fail(read.failure);
  const { settings, lineAt } = read.success;
  const sendsMessage = Object.hasOwn(settings, "sends-to");
  const decoded = decodeForm(settings, body, sendsMessage);
  const faults = Result.isFailure(decoded) ? settingsFaults(decoded.failure, settings, sendsMessage) : [];
  const problem = settingsProblem(faults) ?? resultProblem(settings);
  if (problem) return Result.fail(refusal(lineAt(problem.path), problem.reason, problem.path));
  return Result.mapError(decoded, () =>
    refusal(frontMatter.split("\n").length + 2, emptyBodyReason(sendsMessage)),
  );
};
