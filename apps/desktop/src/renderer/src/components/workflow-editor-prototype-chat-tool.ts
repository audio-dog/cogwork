// PROTOTYPE — throwaway. The `workflows` Tool of the chat agent (WM-70), as the scripted chat thread
// of the Workflow editor prototype calls it (wayfinder ticket #1536). Delete this file with the
// other workflow-editor-prototype files.

import * as Schema from "effect/Schema";

/** WM-70: the agent writes a Workflow as one document, and names a Workflow that is there by its name. */
export const WorkflowsInput = Schema.Union([
  Schema.Struct({ action: Schema.Literal("list") }),
  Schema.Struct({ action: Schema.Literal("read"), workflow: Schema.String }),
  Schema.Struct({ action: Schema.Literal("create"), text: Schema.String }),
  Schema.Struct({
    action: Schema.Literal("replace"),
    workflow: Schema.String,
    /** The revision that the agent started from. */
    revision: Schema.Finite,
    text: Schema.String,
  }),
  Schema.Struct({ action: Schema.Literals(["turn-on", "turn-off"]), workflow: Schema.String }),
  Schema.Struct({ action: Schema.Literal("delete"), workflow: Schema.String }),
]);

export type WorkflowsInput = typeof WorkflowsInput.Type;

export type WorkflowsCreateInput = Extract<WorkflowsInput, { readonly action: "create" }>;
export type WorkflowsReplaceInput = Extract<WorkflowsInput, { readonly action: "replace" }>;
/** The calls that show as one line of the work log. */
export type WorkflowsQuietInput = Exclude<WorkflowsInput, WorkflowsCreateInput | WorkflowsReplaceInput>;

export interface WorkflowsDiagnostic {
  readonly class: "stops" | "advice";
  readonly message: string;
}

/** What the Tool gives back. Each action fills the fields that it has. */
export interface WorkflowsOutput {
  /** `list` */
  readonly workflows?: ReadonlyArray<{
    readonly name: string;
    readonly on: boolean;
    readonly revision: number;
  }>;
  /** `read` */
  readonly text?: string;
  readonly on?: boolean;
  readonly revision?: number;
  readonly diagnostics?: ReadonlyArray<WorkflowsDiagnostic>;
}

/** A call that changes a Workflow. It stays in view when the work of its turn folds. */
export const changesWorkflow = (input: WorkflowsInput) => input.action !== "list" && input.action !== "read";
