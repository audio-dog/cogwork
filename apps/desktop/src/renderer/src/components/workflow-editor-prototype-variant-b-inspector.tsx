// PROTOTYPE — throwaway. The inspector of variant B ("Document") of the Workflow editor prototype
// (wayfinder ticket #1536): the form at the right of the text. Its sections follow the document,
// and each control reads the text and writes into it. A Workflow that sends a message has only the
// Triggers and the settings of the message (WM-04). Delete this file with the other
// workflow-editor-prototype files.

import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cogwork/ui/components/empty";
import { Switch } from "@cogwork/ui/components/switch";
import { cn } from "@cogwork/ui/lib/utils";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import type { WorkflowView } from "./workflow-editor-prototype-document-read";
import { useDocumentEditor } from "./workflow-editor-prototype-variant-b-context";
import { AgentSection } from "./workflow-editor-prototype-variant-b-inspector-agent";
import {
  ChoiceSelect,
  InspectorSection,
  LineLink,
  SectionHeader,
  SectionTitle,
  SettingRow,
  withCurrent,
} from "./workflow-editor-prototype-variant-b-inspector-parts";
import { RequiresSection } from "./workflow-editor-prototype-variant-b-inspector-requires";
import { ResultSection } from "./workflow-editor-prototype-variant-b-inspector-result";
import { TriggersSection } from "./workflow-editor-prototype-variant-b-inspector-triggers";
import { type Problem, problemLabels } from "./workflow-editor-prototype-variant-b-problems";
import { MarkIcon } from "./workflow-editor-prototype-variant-b-rows";

function ProblemRow({ problem }: { problem: Problem }) {
  const { actions } = useDocumentEditor();
  const { line } = problem;
  return (
    <li>
      <button
        type="button"
        disabled={line === null}
        className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-xs outline-none hover:bg-muted/60 focus-visible:bg-muted/60"
        onClick={() => {
          if (line !== null) actions.goToLine(line);
        }}
      >
        <span
          className={cn(
            "mt-0.5 flex shrink-0 [&_svg]:size-3.5",
            problem.kind === "refused" && "text-destructive",
            problem.kind === "stops" && "text-(--wfb-stops)",
            problem.kind === "advice" && "text-muted-foreground",
          )}
        >
          <MarkIcon kind={problem.kind} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="font-medium">{problemLabels[problem.kind]}. </span>
          <span className="text-muted-foreground">{problem.message}</span>
        </span>
        {line !== null && (
          <span className="shrink-0 font-mono text-[11px] text-muted-foreground">L{line}</span>
        )}
      </button>
    </li>
  );
}

/** WM-22: the refusal of the decode, the Diagnostics that stop the Workflow, and the advice. */
function ProblemsSection() {
  const { meta } = useDocumentEditor();
  if (meta.problems.length === 0) return null;
  return (
    <InspectorSection>
      <SectionHeader>
        <SectionTitle>Problems</SectionTitle>
        <span className="text-xs text-muted-foreground tabular-nums opacity-60">{meta.problems.length}</span>
      </SectionHeader>
      <ul className="-mx-2 flex flex-col">
        {meta.problems.map((problem) => (
          <ProblemRow
            key={`${problem.kind}:${problem.path.join(".")}:${problem.message}`}
            problem={problem}
          />
        ))}
      </ul>
    </InspectorSection>
  );
}

/** WM-60: the text goes to the queue of a chat thread, and `new-session` starts a new Session first. */
function MessageSection({ view }: { view: WorkflowView }) {
  const { meta } = useWorkflowEditor();
  const { actions } = useDocumentEditor();
  const threads = meta.catalogs.threads.map((thread) => ({
    value: thread.id,
    label: thread.project === null ? thread.title : `${thread.title}, ${thread.project}`,
  }));
  const writeNewSession = (on: boolean) => {
    if (on) return actions.setField(["new-session"], true);
    actions.removeField(["new-session"]);
  };
  return (
    <InspectorSection>
      <SectionHeader>
        <SectionTitle>Message</SectionTitle>
        <LineLink path={["sends-to"]} />
      </SectionHeader>
      <SettingRow label="Sends to" path={["sends-to"]}>
        <ChoiceSelect
          label="Sends to"
          choices={withCurrent(threads, view.sendsTo)}
          value={view.sendsTo}
          placeholder="Choose a chat thread"
          onChoose={(thread) => actions.setField(["sends-to"], thread)}
        />
      </SettingRow>
      <SettingRow label="New session" path={["new-session"]}>
        <Switch
          size="sm"
          aria-label="New session"
          checked={view.newSession}
          onCheckedChange={writeNewSession}
        />
      </SettingRow>
    </InspectorSection>
  );
}

/** With no front matter that parses, the document has no setting that a form can show. */
function NoForm() {
  return (
    <Empty className="flex-1">
      <EmptyHeader>
        <EmptyTitle>No form</EmptyTitle>
        <EmptyDescription>The front matter does not parse.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

function FormSections() {
  const { meta } = useWorkflowEditor();
  if (meta.view === null) return <NoForm />;
  if (meta.view.form === "message") {
    return (
      <>
        <TriggersSection view={meta.view} />
        <MessageSection view={meta.view} />
      </>
    );
  }
  return (
    <>
      <TriggersSection view={meta.view} />
      <AgentSection view={meta.view} />
      <RequiresSection view={meta.view} />
      <ResultSection view={meta.view} />
    </>
  );
}

export function DocumentInspector() {
  return (
    <aside
      aria-label="Settings"
      className="flex w-[clamp(18rem,42%,22rem)] shrink-0 flex-col overflow-x-hidden overflow-y-auto border-l"
    >
      <ProblemsSection />
      <FormSections />
    </aside>
  );
}
