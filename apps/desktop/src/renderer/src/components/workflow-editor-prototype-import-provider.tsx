// PROTOTYPE — throwaway. The provider of the review page of an import of the Workflow editor
// prototype (wayfinder ticket #1536). It is the only file that knows that the state of the page is
// in atoms. Delete this file with the other workflow-editor-prototype files.

import { useAtom } from "@effect/atom-react";
import type { ReactNode } from "react";

import { workflowImportAtoms as atoms } from "../store/workflow-editor-prototype-import";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import { writeFrontMatter } from "./workflow-editor-prototype-document";
import { diagnosticsOf, requirementsOf } from "./workflow-editor-prototype-document-check";
import { readWorkflow, type WorkflowView } from "./workflow-editor-prototype-document-read";
import {
  type ImportProject,
  WorkflowImportContext,
  type WorkflowImportContextValue,
} from "./workflow-editor-prototype-import-context";

/** "Review copy", then "Review copy 2": the first one that no Workflow has. */
const freeCopyName = (name: string, taken: ReadonlyArray<string>) =>
  [`${name} copy`, ...Array.from({ length: 20 }, (_, index) => `${name} copy ${index + 2}`)].find(
    (candidate) => !taken.includes(candidate),
  ) ?? `${name} copy`;

const fileProjects = (view: WorkflowView | null) =>
  view === null || view.projects === "each" ? [] : view.projects;

const withName = (text: string, name: string) =>
  name.trim() === "" ? text : writeFrontMatter(text, ["name"], name.trim());

/** The Projects of the file, each one as the Project of this machine that the person chose for it. */
const withProjects = (text: string, projects: ReadonlyArray<ImportProject>) =>
  projects.some((project) => project.mappedTo !== null)
    ? writeFrontMatter(
        text,
        ["projects"],
        [...new Set(projects.map((project) => project.mappedTo ?? project.name))],
      )
    : text;

export function WorkflowImportProvider({ children }: { children: ReactNode }) {
  const editor = useWorkflowEditor();
  const [text, setText] = useAtom(atoms.text);
  const [fileName, setFileName] = useAtom(atoms.fileName);
  const [reviewing, setReviewing] = useAtom(atoms.reviewing);
  const [dragging, setDragging] = useAtom(atoms.dragging);
  const [copyNameChoice, setCopyName] = useAtom(atoms.copyName);
  const [projectMap, setProjectMap] = useAtom(atoms.projectMap);

  const { workflows, catalogs } = editor.meta;
  const names = workflows.map((workflow) => workflow.name);
  const source = readWorkflow(text);
  const sourceView = source.view;
  const sourceName = sourceView?.name ?? "";
  const nameTaken = workflows.find((workflow) => workflow.name === sourceName);
  const copyName = nameTaken === undefined ? "" : (copyNameChoice ?? freeCopyName(sourceName, names));
  const projects = fileProjects(sourceView).map((name) => ({
    name,
    known: catalogs.projects.includes(name),
    mappedTo: projectMap[name] ?? null,
  }));
  // A text that does not decode shows as the file has it, so that the line of the refusal is its line.
  const importText = source.kind === "refused" ? text : withProjects(withName(text, copyName), projects);
  const reading = readWorkflow(importText);
  const nameFree = reading.view !== null && !names.includes(reading.view.name);

  const startReview = () => {
    setCopyName(null);
    setProjectMap({});
    setDragging(false);
    setReviewing(true);
  };

  const startAgain = () => {
    setText("");
    setFileName(null);
    setCopyName(null);
    setProjectMap({});
    setDragging(false);
    setReviewing(false);
  };

  const value: WorkflowImportContextValue = {
    state: { text, fileName, reviewing, dragging, copyName },
    actions: {
      setText: (next) => {
        setText(next);
        setFileName(null);
      },
      chooseFile: (file) => {
        file.text().then(
          (content) => {
            setText(content.replaceAll("\r\n", "\n"));
            setFileName(file.name);
            startReview();
          },
          () => setDragging(false),
        );
      },
      chooseSample: (sample) => {
        setText(sample.text);
        setFileName(sample.fileName);
        startReview();
      },
      setDragging,
      review: startReview,
      changeText: () => setReviewing(false),
      setCopyName,
      mapProject: (name, project) => setProjectMap({ ...projectMap, [name]: project }),
      importWorkflow: () => {
        startAgain();
        editor.actions.importWorkflow(importText);
      },
      cancel: () => {
        startAgain();
        editor.actions.closeImport();
      },
    },
    meta: {
      importText,
      reading,
      sourceName,
      nameTaken,
      nameFree,
      projects,
      diagnostics: diagnosticsOf(
        importText,
        workflows.map((workflow) => workflow.text),
      ),
      requirements: reading.view === null ? [] : requirementsOf(reading.view, catalogs.servers),
      canImport: reading.kind === "decoded" && nameFree,
    },
  };

  return <WorkflowImportContext value={value}>{children}</WorkflowImportContext>;
}
