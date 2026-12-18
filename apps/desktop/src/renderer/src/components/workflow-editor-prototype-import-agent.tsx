// PROTOTYPE — throwaway. The section "What the agent can do" of the review page of an import: the
// Harness, the Permission mode in plain words, where the agent works, and the Projects, with a
// picker for a Project that this machine does not have (wayfinder ticket #1536). Delete this file
// with the other workflow-editor-prototype files.

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cogwork/ui/components/select";

import type { PermissionModeKey } from "./workflow-editor-prototype-catalog";
import { harnessWords, permissionModeWords } from "./workflow-editor-prototype-chat-words";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import { matchFieldsOf } from "./workflow-editor-prototype-document-check";
import type { WorkflowView } from "./workflow-editor-prototype-document-read";
import { type ImportProject, useWorkflowImport } from "./workflow-editor-prototype-import-context";
import { ReviewSection, settingName, settingRows, Warning } from "./workflow-editor-prototype-import-parts";

/** What each Permission mode lets the agent do, in one sentence. */
const permissionSentences: Readonly<Record<PermissionModeKey, string>> = {
  supervised: "The agent asks before it runs a command or changes a file.",
  "auto-accept-edits": "The agent changes files with no question. It asks before it runs a command.",
  auto: "The agent works with no question. A safety check stops a command that has a risk.",
  "full-access": "The agent works with no question and with no safety check.",
};

function PermissionMode({ view }: { view: WorkflowView }) {
  if (view.permissionMode === null) return <span>The default of this machine</span>;
  return (
    <div className="flex flex-col gap-1.5">
      <span>
        <span className="font-medium">{permissionModeWords(view)}.</span>{" "}
        {permissionSentences[view.permissionMode]}
      </span>
      {view.permissionMode === "full-access" && (
        <Warning>The agent can do what you can do on this machine.</Warning>
      )}
    </div>
  );
}

const placeWords = (view: WorkflowView) => {
  if (view.worksIn === "worktree") return "A worktree of the Project, one for each Run";
  if (view.worksIn === "project") return "The Project folder";
  return "The default of this machine";
};

/** WM-05: `projects` of the file names Projects of a different machine. The picker writes `projects`. */
function ProjectPicker({ project }: { project: ImportProject }) {
  const { actions } = useWorkflowImport();
  const { meta } = useWorkflowEditor();
  const items = meta.catalogs.projects.map((name) => ({ value: name, label: name }));
  return (
    <Select
      items={items}
      value={project.mappedTo}
      onValueChange={(value) => {
        if (value !== null) actions.mapProject(project.name, value);
      }}
    >
      <SelectTrigger
        size="sm"
        aria-label={`The Project of this machine in place of ${project.name}`}
        className="w-60"
      >
        <SelectValue placeholder="Use a Project of this machine" />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

function ProjectRow({ project }: { project: ImportProject }) {
  if (project.known) return <span>{project.name}</span>;
  return (
    <div className="flex flex-col gap-1.5">
      {project.mappedTo === null ? (
        <Warning>This machine has no Project {project.name}.</Warning>
      ) : (
        <span>In place of {project.name}</span>
      )}
      <ProjectPicker project={project} />
    </div>
  );
}

function Projects() {
  const { meta } = useWorkflowImport();
  if (meta.projects.length === 0) return <span>Each Project of this machine</span>;
  return (
    <ul className="flex flex-col gap-2">
      {meta.projects.map((project) => (
        <li key={project.name}>
          <ProjectRow project={project} />
        </li>
      ))}
    </ul>
  );
}

const resultWords = (view: WorkflowView) => {
  const fields = matchFieldsOf(view.result).map((field) => field.name);
  return fields.length === 0 ? "It declares a result" : `It declares a result: ${fields.join(", ")}`;
};

/** The limits and the result, when the file has them. */
function LimitRows({ view }: { view: WorkflowView }) {
  return (
    <>
      {view.timeLimit !== null && (
        <>
          <dt className={settingName}>Time limit</dt>
          <dd>{view.timeLimit} for each Run</dd>
        </>
      )}
      {view.runsPerItem !== null && (
        <>
          <dt className={settingName}>Runs</dt>
          <dd className="tabular-nums">At most {view.runsPerItem} for each item</dd>
        </>
      )}
      {view.result !== null && (
        <>
          <dt className={settingName}>Result</dt>
          <dd>{resultWords(view)}</dd>
        </>
      )}
    </>
  );
}

export function AgentSection({ view }: { view: WorkflowView }) {
  return (
    <ReviewSection title="What the agent can do">
      <dl className={settingRows}>
        <dt className={settingName}>Harness</dt>
        <dd>{view.planMode ? `${harnessWords(view)}, in plan mode` : harnessWords(view)}</dd>
        <dt className={settingName}>Permission mode</dt>
        <dd>
          <PermissionMode view={view} />
        </dd>
        <dt className={settingName}>Where it works</dt>
        <dd>{placeWords(view)}</dd>
        <dt className={settingName}>Projects</dt>
        <dd>
          <Projects />
        </dd>
        <LimitRows view={view} />
      </dl>
    </ReviewSection>
  );
}

/** WM-60: a Workflow that sends a message has no setting of an agent. */
export function MessageSection({ view }: { view: WorkflowView }) {
  const { meta } = useWorkflowEditor();
  const thread = meta.catalogs.threads.find((candidate) => candidate.id === view.sendsTo);
  return (
    <ReviewSection title="Where the message goes">
      <dl className={settingRows}>
        <dt className={settingName}>Chat thread</dt>
        <dd>
          {thread === undefined ? (
            <Warning>This machine has no chat thread {view.sendsTo}.</Warning>
          ) : (
            thread.title
          )}
        </dd>
        <dt className={settingName}>Session</dt>
        <dd>{view.newSession ? "A new Session first" : "The Session of the thread"}</dd>
      </dl>
    </ReviewSection>
  );
}
