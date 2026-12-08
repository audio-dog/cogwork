import * as Cause from "effect/Cause";
import * as Data from "effect/Data";
import * as Exit from "effect/Exit";
import { flow } from "effect/Function";
import * as Schema from "effect/Schema";

import { TrimmedNonEmptyString } from "./base-schemas";
import { WorkflowDocument, WorkflowNodeId } from "./workflow";

export const WorkflowDiagnosticCode = Schema.Literals([
  "schema",
  "unknown-target",
  "duplicate-id",
  "duplicate-transition",
  "unknown-reference",
  "self-hand-off",
  "unknown-catalog-entry",
  "unknown-option",
  "unknown-model",
  "no-trigger",
  "uncovered-outcome",
  "conflicting-hand-offs",
  "empty-instruction",
  "missing-option",
  "profile-too-narrow",
  "no-workspace",
  "item-kind-mismatch",
  "filter-not-applicable",
  "connection-not-ready",
  "need-not-ready",
  "harness-unavailable",
  "no-harness",
  "workspace-not-registered",
  "worktree-setup-undeclared",
  "system-unbound",
  "unreachable-operation",
  "option-not-listed",
  "hand-off-and-trigger",
  "anchored-deny-rule",
]);
export type WorkflowDiagnosticCode = typeof WorkflowDiagnosticCode.Type;

export const WorkflowDiagnosticClass = Schema.Literals(["malformed", "incomplete", "advisory"]);
export type WorkflowDiagnosticClass = typeof WorkflowDiagnosticClass.Type;

export const WorkflowDiagnosticLocation = Schema.Struct({
  trigger: Schema.NullOr(WorkflowNodeId),
  operation: Schema.NullOr(WorkflowNodeId),
  question: Schema.NullOr(WorkflowNodeId),
  choice: Schema.NullOr(WorkflowNodeId),
  field: Schema.String,
});
export type WorkflowDiagnosticLocation = typeof WorkflowDiagnosticLocation.Type;

export const WorkflowDiagnostic = Schema.Struct({
  code: WorkflowDiagnosticCode,
  class: WorkflowDiagnosticClass,
  location: WorkflowDiagnosticLocation,
  message: TrimmedNonEmptyString,
});
export type WorkflowDiagnostic = typeof WorkflowDiagnostic.Type;

const rootLocation: WorkflowDiagnosticLocation = {
  trigger: null,
  operation: null,
  question: null,
  choice: null,
  field: "document",
} satisfies WorkflowDiagnosticLocation;

export const location = (
  field: string,
  values: Partial<Pick<WorkflowDiagnosticLocation, "trigger" | "operation" | "question" | "choice">> = {},
) => ({ ...rootLocation, ...values, field });

export const diagnostic = (
  code: WorkflowDiagnosticCode,
  diagnosticClass: WorkflowDiagnosticClass,
  message: string,
  diagnosticLocation: WorkflowDiagnosticLocation = rootLocation,
) => ({ code, class: diagnosticClass, location: diagnosticLocation, message }) satisfies WorkflowDiagnostic;

export const unknownTarget = (target: string, field: string) =>
  diagnostic("unknown-target", "malformed", `No ${field} has id ${target}`, location(field));

export type Decoded<A> = Data.TaggedEnum<{
  Ok: { readonly value: A };
  Refused: { readonly diagnostics: ReadonlyArray<WorkflowDiagnostic> };
}>;
interface DecodedDefinition extends Data.TaggedEnum.WithGenerics<1> {
  readonly taggedEnum: Decoded<this["A"]>;
}
export const Decoded = Data.taggedEnum<DecodedDefinition>();

export const ok = <A>(value: A): Decoded<A> => Decoded.Ok({ value });

export const refused = <A>(diagnostics: ReadonlyArray<WorkflowDiagnostic>): Decoded<A> =>
  Decoded.Refused({ diagnostics });

export const decodeWorkflowDocumentValue = flow(
  Schema.decodeUnknownExit(WorkflowDocument, { errors: "all", onExcessProperty: "error" }),
  Exit.match({
    onFailure: (cause) =>
      refused<WorkflowDocument>([
        diagnostic("schema", "malformed", Cause.pretty(cause), location("document")),
      ]),
    onSuccess: ok,
  }),
);
