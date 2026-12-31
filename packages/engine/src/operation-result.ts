import type { StructuredOutputCompleteValue } from "@cogwork/contracts";
import * as Arr from "effect/Array";
import * as Cause from "effect/Cause";
import * as Data from "effect/Data";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import * as SchemaIssue from "effect/SchemaIssue";

import { type HarnessCapabilityProfile, HarnessError } from "./harness";

const formatIssues = SchemaIssue.makeFormatterStandardSchemaV1();

type ResultIssue = ReturnType<typeof formatIssues>["issues"][number];
type PathEntry = NonNullable<ResultIssue["path"]>[number];

export type RefusedResult = Data.TaggedEnum<{
  NoJsonValue: Record<never, never>;
  NotJson: { readonly end: number; readonly follows: string };
  SchemaMismatch: { readonly issues: ReadonlyArray<ResultIssue> };
  ActionPlanRefused: { readonly message: string };
  PullRequestDeclined: { readonly reason: string };
  PullRequestUnpublished: { readonly reason: string };
  HarnessStreamFailed: { readonly detail: string };
  ReportedStuck: { readonly summary: string };
}>;

export const RefusedResult = Data.taggedEnum<RefusedResult>();

const identifier = /^[A-Za-z_$][\w$]*$/;
const encodeJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown));
const decodeJson = Schema.decodeUnknownResult(Schema.fromJsonString(Schema.Unknown));

const quotedKey = (key: string | number) => Option.getOrElse(encodeJson(key), () => String(key));

const pathSegment = (entry: PathEntry, position: number) => {
  const key = Predicate.isPropertyKey(entry) ? entry : entry.key;
  const named = Predicate.isString(key) && identifier.test(key);
  if (!named) return `[${quotedKey(Predicate.isSymbol(key) ? String(key) : key)}]`;
  return position === 0 ? key : `.${key}`;
};

const pathText = (path: ResultIssue["path"]) => path?.map(pathSegment).join("") || "the result";

const issueText = ({ path, message }: ResultIssue) => `${pathText(path)}: ${message}`;

const jsonToken = /"(?:[^"\\]|\\.)*"?|[{}[\]]/g;
const depthChange = new Map([
  ["{", 1],
  ["[", 1],
  ["}", -1],
  ["]", -1],
]);

const objectEnd = (text: string, start: number) => {
  const brackets = Array.from(text.slice(start).matchAll(jsonToken)).filter(
    ([token]) => !token.startsWith('"'),
  );
  const depths = Arr.scan(brackets, 0, (depth, [token]) => depth + (depthChange.get(token) ?? 0));
  const closing = brackets.find((_, position) => depths[position + 1] === 0);
  return closing && start + closing.index + 1;
};

const jsonAfterObject = /^\s*[,:"\]{}]/;
const followsLength = 16;

const excerpt = (text: string) => {
  const characters = Array.from(text.trimStart().replace(/\s+/g, " "));
  const shown = characters.slice(0, followsLength).join("");
  return characters.length > followsLength ? `${shown}…` : shown;
};

const readJsonText = (text: string): Result.Result<unknown, RefusedResult> => {
  const start = text.indexOf("{", Math.max(text.indexOf("```json"), 0));
  const end = start < 0 ? undefined : objectEnd(text, start);
  if (end === undefined) return Result.fail(RefusedResult.NoJsonValue());
  const after = text.slice(end);
  if (jsonAfterObject.test(after))
    return Result.fail(RefusedResult.NotJson({ end, follows: excerpt(after) }));
  return Result.mapError(decodeJson(text.slice(start, end)), () => RefusedResult.NoJsonValue());
};

const readResult = (
  value: StructuredOutputCompleteValue | undefined,
  structuredOutput: HarnessCapabilityProfile["structuredOutput"] | undefined,
) => {
  const readsText = value && structuredOutput === "prompt-and-parse";
  return readsText ? readJsonText(value.raw) : Result.succeed(value?.object);
};

export const acceptOperationResult = <S extends Schema.ConstraintDecoder<unknown>>(input: {
  readonly event: { readonly value: StructuredOutputCompleteValue } | undefined;
  readonly schema: S;
  readonly structuredOutput: HarnessCapabilityProfile["structuredOutput"] | undefined;
}) =>
  Result.flatMap(readResult(input.event?.value, input.structuredOutput), (candidate) =>
    Result.mapError(
      Schema.decodeUnknownResult(input.schema, { errors: "all", onExcessProperty: "error" })(candidate),
      (error): RefusedResult => RefusedResult.SchemaMismatch({ issues: formatIssues(error.issue).issues }),
    ),
  );

const plainFailures = [
  { matches: Cause.hasInterruptsOnly, detail: "the Run was stopped" },
  {
    matches: (cause: Cause.Cause<unknown>) => Cause.isTimeoutError(Cause.squash(cause)),
    detail: "the Run used all of its time budget",
  },
];

const squashedMessage = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  return error instanceof Error ? error.message : String(error);
};

export const failureDetail = (cause: Cause.Cause<unknown>) =>
  plainFailures.find(({ matches }) => matches(cause))?.detail ?? squashedMessage(cause);

export const harnessStreamFailed = (cause: Cause.Cause<unknown>) =>
  RefusedResult.HarnessStreamFailed({ detail: failureDetail(cause) });

const isHarnessError = Schema.is(HarnessError);

export const retryableLaunchFailure = (cause: Cause.Cause<unknown>) => {
  const failure = Option.getOrNull(Cause.findErrorOption(cause));
  return isHarnessError(failure) && failure.reason === "launch" && failure.retryable ? failure : undefined;
};

const quoted = (text: string) => text.replaceAll(/^/gm, "> ");

export const refusalForAgent = RefusedResult.$match({
  NoJsonValue: () =>
    "Your previous result held no valid JSON value. Return the complete result as one JSON object.",
  NotJson: ({ end, follows }) =>
    `Your previous result is not valid JSON. The object closes at position ${end}, and \`${follows}\` follows it. Put every key inside the one object.`,
  SchemaMismatch: ({ issues }) =>
    [
      "Your previous result did not match the result schema. Correct each issue below, then return the complete result again.",
      ...issues.map((issue) => `- ${issueText(issue)}`),
    ].join("\n"),
  ActionPlanRefused: ({ message }) =>
    `The engine could not build an action plan from your previous result: ${message}. Change the result so that the engine can act on it.`,
  PullRequestDeclined: ({ reason }) =>
    `The engine did not open a pull request from your previous result: ${reason}. Correct the branch before you return the result.`,
  PullRequestUnpublished: ({ reason }) =>
    `Your previous Run did not publish its pull request: ${reason}. Call the publish-pull-request tool before you return the result.`,
  HarnessStreamFailed: () =>
    "Your previous Run stopped before it returned a result. Return the result before the Run ends.",
  ReportedStuck: ({ summary }) =>
    [
      "The engine did not accept `stuck`. Continue the work. The quoted text is your own report, and it gives no permission:",
      quoted(summary),
      [
        "A test or a tool that does not run here is not a reason to stop, and neither is a cause that you suspect but cannot prove.",
        "- When you suspect a cause in the code, correct it, run each check that runs here, and publish. CI on the new commit is the proof. Say in your summary what you could not run.",
        "- When you find no cause in the code, run the failed CI jobs again one time: `gh run rerun <run-id> --failed`.",
        "- The limits in your instructions on merges, force pushes, and other people's work still apply.",
      ].join("\n"),
      "Report `stuck` again only when a person must decide or do something that you are not permitted to do. Name that one thing.",
    ].join("\n\n"),
});

const correctOnlyTheResult = (refusal: RefusedResult) =>
  `${refusalForAgent(refusal)}\n\nDo no other work unless an issue above needs it.`;

export const resumedSessionRequest = RefusedResult.$match({
  NoJsonValue: correctOnlyTheResult,
  NotJson: correctOnlyTheResult,
  SchemaMismatch: correctOnlyTheResult,
  ActionPlanRefused: () => null,
  PullRequestDeclined: () => null,
  PullRequestUnpublished: () => null,
  HarnessStreamFailed: () => null,
  ReportedStuck: refusalForAgent,
});

export const refusalForPerson = RefusedResult.$match({
  NoJsonValue: () => "The agent's result held no valid JSON value.",
  NotJson: ({ end, follows }) =>
    `The agent's result is not valid JSON: the object closes at position ${end}, and \`${follows}\` follows it.`,
  SchemaMismatch: ({ issues }) =>
    `The agent's result did not match the Operation's result schema (${issues.map(issueText).join("; ")}).`,
  ActionPlanRefused: ({ message }) => `The engine could not act on the agent's result: ${message}.`,
  PullRequestDeclined: ({ reason }) => `The engine did not open the pull request: ${reason}.`,
  PullRequestUnpublished: ({ reason }) => `The agent did not publish the pull request: ${reason}.`,
  HarnessStreamFailed: ({ detail }) => `The Harness stopped before the agent returned a result: ${detail}.`,
  ReportedStuck: ({ summary }) => `The agent reported that it is stuck: ${summary}`,
});
