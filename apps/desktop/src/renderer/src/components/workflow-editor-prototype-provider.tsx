// PROTOTYPE — throwaway. The provider of the Workflow editor prototype (wayfinder ticket #1536). It
// is the only file that knows that the Workflows are in atoms and that the place is in the search
// params of the route. Delete this file with the other workflow-editor-prototype files.

import { useAtom, useAtomInitialValues } from "@effect/atom-react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import type { ReactNode } from "react";

import {
  type EditorVariant,
  editorVariantOf,
  nextWorkflowId,
  type SaveOutcome,
  workflowEditorAtoms,
  type WorkflowRecord,
  workflowRecordsAtStart,
} from "../store/workflow-editor-prototype";
import type { WorkflowForm } from "./workflow-editor-prototype-catalog";
import {
  type SaveState,
  WorkflowEditorContext,
  type WorkflowEditorContextValue,
  workflowEditorCatalogs,
  type WorkflowSummary,
} from "./workflow-editor-prototype-context";
import { mcpServers, newWorkflowText } from "./workflow-editor-prototype-data";
import {
  bodyOf,
  type FrontMatterPath,
  type FrontMatterValue,
  removeFrontMatter,
  writeBody,
  writeFrontMatter,
} from "./workflow-editor-prototype-document";
import {
  describeTrigger,
  diagnosticsFor,
  isStopped,
  matchFieldsOf,
  requirementsOf,
} from "./workflow-editor-prototype-document-check";
import { readWorkflow, type WorkflowView } from "./workflow-editor-prototype-document-read";

const noWorkflow: WorkflowRecord = {
  id: "",
  text: "",
  revision: 0,
  on: false,
  lastRun: null,
  newer: null,
  agentChange: null,
};

const newRecord = (id: string, text: string, revision: number): WorkflowRecord => ({
  ...noWorkflow,
  id,
  text,
  revision,
});

/** WM-70 `create`: revision 0 before it says that the chat agent created the Workflow. */
const recordFromAgent = (id: string, text: string): WorkflowRecord => ({
  ...noWorkflow,
  id,
  text,
  revision: 1,
  agentChange: { previousRevision: 0, previousText: "" },
});

const without = <Value,>(entries: Readonly<Record<string, Value>>, id: string) =>
  Object.fromEntries(Object.entries(entries).filter(([key]) => key !== id));

interface SavedWorkflow {
  readonly record: WorkflowRecord;
  readonly view: WorkflowView | null;
}

const otherViews = (saved: ReadonlyArray<SavedWorkflow>, id: string) =>
  saved.flatMap(({ record, view }) => (record.id === id || view === null ? [] : [view]));

const summaryOf = ({ record, view }: SavedWorkflow, peers: ReadonlyArray<WorkflowView>): WorkflowSummary => {
  const [firstTrigger] = view?.triggers ?? [];
  return {
    id: record.id,
    name: view === null || view.name === "" ? "Untitled" : view.name,
    form: view?.form ?? "run",
    sentence: firstTrigger === undefined ? "No Trigger" : describeTrigger(firstTrigger),
    triggerCount: view?.triggers.length ?? 0,
    on: record.on,
    stopped: view !== null && isStopped(view, peers),
    lastRun: record.lastRun,
    revision: record.revision,
    text: record.text,
    changedByAgent: record.agentChange !== null,
  };
};

const saveStateOf = (record: WorkflowRecord, text: string, outcome: SaveOutcome | undefined): SaveState => {
  if (outcome?.kind === "refused") return outcome;
  if (outcome?.kind === "conflict" && record.newer !== null) {
    return { kind: "conflict", newest: record.newer };
  }
  return text === record.text && record.revision > 0 ? { kind: "saved" } : { kind: "unsaved" };
};

/** What a different session saved, for the conflict of WM-21. */
const textOfOtherSession = (text: string) => `${text.trimEnd()}\n\nKeep the pull request small.\n`;

/** What the chat agent wrote: one setting in the front matter and one line of the instructions. */
const textOfAgent = (text: string, view: WorkflowView | null) => {
  const withSetting =
    view?.form === "message"
      ? writeFrontMatter(text, ["new-session"], !view.newSession)
      : writeFrontMatter(text, ["time-limit"], "30m");
  return `${withSetting.trimEnd()}\n\nDo not change a file outside this Project.\n`;
};

const withUnixLineEnds = (text: string) => text.replaceAll("\r\n", "\n");

const withNewerRevision = (record: WorkflowRecord) => ({
  ...record,
  newer: { revision: record.revision + 1, text: textOfOtherSession(record.text) },
});

const replacedByAgent = (record: WorkflowRecord, replaced: string) => ({
  ...record,
  text: withUnixLineEnds(replaced),
  revision: record.revision + 1,
  newer: null,
  agentChange: { previousRevision: record.revision, previousText: record.text },
});

const startStates: ReadonlyArray<{
  readonly state: string;
  readonly change: (record: WorkflowRecord) => WorkflowRecord;
}> = [
  { state: "newer-revision", change: withNewerRevision },
  {
    state: "agent-change",
    change: (record) => replacedByAgent(record, textOfAgent(record.text, readWorkflow(record.text).view)),
  },
];

const recordsAtStart = (workflowId: string | undefined, state: string | undefined) => {
  const change = startStates.find((candidate) => candidate.state === state)?.change;
  if (change === undefined) return workflowRecordsAtStart;
  const open = workflowRecordsAtStart.find((record) => record.id === workflowId) ?? workflowRecordsAtStart[0];
  return workflowRecordsAtStart.map((record) => (record === open ? change(record) : record));
};

export function WorkflowEditorProvider({ children }: { children: ReactNode }) {
  const search = useSearch({ from: "/layout-prototype" });
  const navigate = useNavigate({ from: "/layout-prototype" });
  useAtomInitialValues([[workflowEditorAtoms.records, recordsAtStart(search.workflow, search.state)]]);
  const [records, setRecords] = useAtom(workflowEditorAtoms.records);
  const [drafts, setDrafts] = useAtom(workflowEditorAtoms.drafts);
  const [outcomes, setOutcomes] = useAtom(workflowEditorAtoms.outcomes);
  const [importOpen, setImportOpen] = useAtom(workflowEditorAtoms.importOpen);

  const open = records.find((candidate) => candidate.id === search.workflow) ?? records[0] ?? noWorkflow;
  const text = drafts[open.id] ?? open.text;
  const reading = readWorkflow(text);
  const saved = records.map((record) => ({ record, view: readWorkflow(record.text).view }));
  const recordOf = (id: string) => records.find((candidate) => candidate.id === id);

  const showWorkflow = (id: string | undefined) => {
    setImportOpen(false);
    return navigate({
      search: (current) => ({ ...current, surface: "workflows", workflow: id }),
      replace: true,
    });
  };

  const changeRecord = (id: string, change: Partial<WorkflowRecord>) =>
    setRecords(records.map((record) => (record.id === id ? { ...record, ...change } : record)));

  const dropDraft = (id: string) => {
    setDrafts(without(drafts, id));
    setOutcomes(without(outcomes, id));
  };

  const setText = (next: string) => {
    setDrafts({ ...drafts, [open.id]: next });
    if (outcomes[open.id]?.kind === "refused") setOutcomes(without(outcomes, open.id));
  };

  const setField = (path: FrontMatterPath, value: FrontMatterValue) =>
    setText(writeFrontMatter(text, path, value));

  const addRecord = (record: WorkflowRecord) => setRecords([...records, record]);

  const deleteWorkflow = (id: string) => {
    setRecords(records.filter((record) => record.id !== id));
    dropDraft(id);
    if (id === open.id) return showWorkflow(records.find((record) => record.id !== id)?.id);
  };

  const save = () => {
    if (reading.kind === "refused") {
      setOutcomes({ ...outcomes, [open.id]: { kind: "refused", refusal: reading.refusal } });
      return;
    }
    if (open.newer !== null) {
      setOutcomes({ ...outcomes, [open.id]: { kind: "conflict" } });
      return;
    }
    changeRecord(open.id, { text, revision: open.revision + 1, agentChange: null });
    dropDraft(open.id);
  };

  const createWorkflow = (form: WorkflowForm) => {
    const id = nextWorkflowId(records);
    addRecord(newRecord(id, newWorkflowText[form], 0));
    return showWorkflow(id);
  };

  const importWorkflow = (imported: string) => {
    const id = nextWorkflowId(records);
    const importedText = withUnixLineEnds(imported);
    addRecord(newRecord(id, importedText, readWorkflow(importedText).kind === "decoded" ? 1 : 0));
    return showWorkflow(id);
  };

  const createFromAgent = (created: string) => {
    const id = nextWorkflowId(records);
    addRecord(recordFromAgent(id, withUnixLineEnds(created)));
    return id;
  };

  const replaceFromAgent = (id: string, replaced: string) => {
    const record = recordOf(id);
    if (record === undefined) return;
    changeRecord(id, replacedByAgent(record, replaced));
    dropDraft(id);
  };

  const undoAgentChange = (id = open.id) => {
    const record = recordOf(id);
    if (!record?.agentChange) return;
    if (record.agentChange.previousRevision === 0) return deleteWorkflow(id);
    changeRecord(id, {
      text: record.agentChange.previousText,
      revision: record.revision + 1,
      agentChange: null,
    });
    dropDraft(id);
  };

  const reloadNewest = () => {
    if (open.newer === null) return;
    changeRecord(open.id, { text: open.newer.text, revision: open.newer.revision, newer: null });
    dropDraft(open.id);
  };

  const value: WorkflowEditorContextValue = {
    state: {
      variant: editorVariantOf(search.editor),
      workflowId: open.id,
      text,
      savedText: open.text,
      body: bodyOf(text),
      revision: open.revision,
      on: open.on,
      lastRun: open.lastRun,
      save: saveStateOf(open, text, outcomes[open.id]),
      importOpen,
      agentChange: open.agentChange,
    },
    actions: {
      openWorkflow: showWorkflow,
      openWorkflowNamed: (name) =>
        showWorkflow(saved.find(({ view }) => view?.name === name)?.record.id ?? open.id),
      setVariant: (variant: EditorVariant) =>
        navigate({ search: (current) => ({ ...current, editor: variant }), replace: true }),
      setText,
      setField,
      removeField: (path) => setText(removeFrontMatter(text, path)),
      setBody: (body) => setText(writeBody(text, body)),
      requireServer: (name) => {
        const requires = reading.view?.requires ?? [];
        if (!requires.includes(name)) setField(["requires"], [...requires, name]);
      },
      save,
      discard: () => dropDraft(open.id),
      setOn: (on, id = open.id) => changeRecord(id, { on }),
      createWorkflow,
      deleteWorkflow,
      openImport: () => setImportOpen(true),
      closeImport: () => setImportOpen(false),
      importWorkflow,
      createFromAgent,
      replaceFromAgent,
      undoAgentChange,
      acceptAgentChange: (id = open.id) => changeRecord(id, { agentChange: null }),
      simulateNewerRevision: () => changeRecord(open.id, withNewerRevision(open)),
      simulateAgentChange: () => replaceFromAgent(open.id, textOfAgent(open.text, reading.view)),
      reloadNewest,
    },
    meta: {
      reading,
      view: reading.view,
      diagnostics:
        reading.view === null ? [] : diagnosticsFor(text, reading.view, otherViews(saved, open.id)),
      requirements: reading.view === null ? [] : requirementsOf(reading.view, mcpServers),
      workflows: saved.map((workflow) => summaryOf(workflow, otherViews(saved, workflow.record.id))),
      matchFields: (workflowName) =>
        matchFieldsOf(saved.find(({ view }) => view?.name === workflowName)?.view?.result ?? null),
      catalogs: workflowEditorCatalogs,
    },
  };

  return <WorkflowEditorContext value={value}>{children}</WorkflowEditorContext>;
}
