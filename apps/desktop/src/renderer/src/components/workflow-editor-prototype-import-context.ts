// PROTOTYPE — throwaway. The context of the review page of an import of the Workflow editor
// prototype (wayfinder ticket #1536): the text that the person chose, and what the person must know
// before the Workflow exists. Delete this file with the other workflow-editor-prototype files.

import { createContext, use } from "react";

import type { WorkflowSummary } from "./workflow-editor-prototype-context";
import type { Diagnostic, Requirement } from "./workflow-editor-prototype-document-check";
import type { WorkflowReading } from "./workflow-editor-prototype-document-read";
import type { ImportSample } from "./workflow-editor-prototype-import-samples";

/** A Project that the file names. */
export interface ImportProject {
  readonly name: string;
  /** This machine has a Project with this name. */
  readonly known: boolean;
  /** The Project of this machine that the person chose for it. */
  readonly mappedTo: string | null;
}

export interface WorkflowImportContextValue {
  readonly state: {
    /** The text that the person chose: a file, a paste, or a sample. */
    readonly text: string;
    readonly fileName: string | null;
    /** The review of the text shows, not the choice of the text. */
    readonly reviewing: boolean;
    readonly dragging: boolean;
    /** The name of the copy. Empty when no Workflow has the name of the file. */
    readonly copyName: string;
  };
  readonly actions: {
    readonly setText: (text: string) => void;
    /** Reads the file as text, and shows the review. */
    readonly chooseFile: (file: File) => void;
    readonly chooseSample: (sample: ImportSample) => void;
    readonly setDragging: (dragging: boolean) => void;
    readonly review: () => void;
    readonly changeText: () => void;
    readonly setCopyName: (name: string) => void;
    /** Writes `projects`: the Project of the file becomes a Project of this machine. */
    readonly mapProject: (name: string, project: string) => void;
    /** Makes the Workflow, off, and opens it in the editor. */
    readonly importWorkflow: () => void;
    readonly cancel: () => void;
  };
  readonly meta: {
    /** The text of the Workflow that the import makes: the name of the copy and the mapped Projects are in it. */
    readonly importText: string;
    readonly reading: WorkflowReading;
    /** The name in the file. */
    readonly sourceName: string;
    /** The Workflow that has the name in the file. */
    readonly nameTaken: WorkflowSummary | undefined;
    /** No Workflow has the name that the import gives. */
    readonly nameFree: boolean;
    readonly projects: ReadonlyArray<ImportProject>;
    readonly diagnostics: ReadonlyArray<Diagnostic>;
    readonly requirements: ReadonlyArray<Requirement>;
    readonly canImport: boolean;
  };
}

export const WorkflowImportContext = createContext<WorkflowImportContextValue | null>(null);

export function useWorkflowImport() {
  const value = use(WorkflowImportContext);
  if (!value) throw new Error("useWorkflowImport needs a WorkflowImportProvider");
  return value;
}
