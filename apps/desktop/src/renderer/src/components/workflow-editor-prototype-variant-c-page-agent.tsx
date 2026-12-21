// PROTOTYPE — throwaway. The part "The agent" of the reading view of variant C of the Workflow
// editor: the settings of the Run as one sentence, with each value as a control, and the limits
// that the document sets (wayfinder ticket #1536). Delete this file with the other
// workflow-editor-prototype files.

import { harnessOf } from "./workflow-editor-prototype-catalog";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import type { FrontMatterPath, FrontMatterValue } from "./workflow-editor-prototype-document";
import { earlierWords } from "./workflow-editor-prototype-variant-c-changes";
import { useVariantC, useWorkflowView } from "./workflow-editor-prototype-variant-c-context";
import {
  addedMark,
  Changed,
  DiagnosticMark,
  diagnosticsAt,
  PartHeading,
  removedMark,
} from "./workflow-editor-prototype-variant-c-marks";
import { ChecksValue, ChoiceValue } from "./workflow-editor-prototype-variant-c-values";
import {
  defaultHarness,
  defaultPermissionMode,
  defaultRunsPerItem,
  defaultTimeLimit,
  durationWords,
  harnessWords,
  modelWords,
  permissionModeWords,
  projectsWords,
  type SettingKey,
  worksInWords,
} from "./workflow-editor-prototype-variant-c-words";

/** The words of a setting before the change of the chat agent. `null`: the setting has no change. */
function useEarlierWords(key: SettingKey) {
  const { meta } = useVariantC();
  return earlierWords(meta.previous, useWorkflowView(), key);
}

// The menu value of "the document does not set this field".
const unset = "";

const asText = (choice: string): FrontMatterValue => choice;

/** What a menu does with a choice: it writes the field, and the choice of the default removes it. */
function useFieldChoice(path: FrontMatterPath, valueOf = asText) {
  const { actions } = useWorkflowEditor();
  return (choice: string) => {
    if (choice === unset) {
      actions.removeField(path);
      return;
    }
    actions.setField(path, valueOf(choice));
  };
}

function HarnessValue() {
  const { meta } = useWorkflowEditor();
  const view = useWorkflowView();
  const choose = useFieldChoice(["harness"]);
  return (
    <ChoiceValue
      label="Harness"
      text={harnessWords(view)}
      tone={view.harness === null ? "quiet" : "plain"}
      value={view.harness ?? unset}
      choices={[
        { value: unset, label: `Default (${harnessOf(defaultHarness).label})` },
        ...meta.catalogs.harnesses.map((harness) => ({ value: harness.key, label: harness.label })),
      ]}
      onChoose={choose}
    />
  );
}

function ModelValue() {
  const view = useWorkflowView();
  const models = harnessOf(view.harness ?? defaultHarness).models;
  const choose = useFieldChoice(["model"]);
  return (
    <ChoiceValue
      label="Model"
      text={modelWords(view)}
      value={view.model ?? unset}
      choices={[
        { value: unset, label: "Default model" },
        ...models.map((model) => ({ value: model.key, label: model.label })),
      ]}
      onChoose={choose}
    />
  );
}

const worksInChoices = [
  { value: unset, label: "Default (a worktree)" },
  { value: "worktree", label: "A worktree" },
  { value: "project", label: "The Project folder" },
];

function WorksInValue() {
  const view = useWorkflowView();
  const choose = useFieldChoice(["works-in"]);
  return (
    <ChoiceValue
      label="Where the Run works"
      text={worksInWords(view)}
      tone={view.worksIn === null ? "quiet" : "plain"}
      value={view.worksIn ?? unset}
      choices={worksInChoices}
      onChoose={choose}
    />
  );
}

const eachProject = "each";

function ProjectsValue() {
  const { actions, meta } = useWorkflowEditor();
  const view = useWorkflowView();
  const selected = view.projects === "each" ? [] : view.projects;
  const toggle = (key: string) => {
    const next = selected.includes(key) ? selected.filter((name) => name !== key) : [...selected, key];
    actions.setField(["projects"], key === eachProject || next.length === 0 ? "each" : next);
  };
  return (
    <ChecksValue
      label="Projects"
      text={projectsWords(view)}
      checks={[
        { key: eachProject, label: "Each Project", checked: view.projects === "each" },
        ...meta.catalogs.projects.map((name) => ({
          key: name,
          label: name,
          checked: selected.includes(name),
        })),
      ]}
      onToggle={toggle}
    />
  );
}

function PermissionModeValue() {
  const { meta } = useWorkflowEditor();
  const view = useWorkflowView();
  const fallback = meta.catalogs.permissionModes.find((mode) => mode.key === defaultPermissionMode);
  const choose = useFieldChoice(["permission-mode"]);
  return (
    <ChoiceValue
      label="Permission mode"
      text={permissionModeWords(view)}
      tone={view.permissionMode === null ? "quiet" : "plain"}
      value={view.permissionMode ?? unset}
      choices={[
        { value: unset, label: `Default (${fallback?.label ?? defaultPermissionMode})` },
        ...meta.catalogs.permissionModes.map((mode) => ({ value: mode.key, label: mode.label })),
      ]}
      onChoose={choose}
    />
  );
}

/** " with GPT-5.6": only for a document that sets the model, or that had one before the change. */
function ModelWords() {
  const view = useWorkflowView();
  const earlier = useEarlierWords("model");
  if (view.model === null && earlier === null) return null;
  return (
    <>
      {" with "}
      <Changed earlier={earlier}>{view.model === null ? undefined : <ModelValue />}</Changed>
    </>
  );
}

/** "Codex, in a worktree, in each Project, in Full access." */
function RunSentence() {
  const earlier = {
    harness: useEarlierWords("harness"),
    worksIn: useEarlierWords("worksIn"),
    projects: useEarlierWords("projects"),
    permissionMode: useEarlierWords("permissionMode"),
  };
  return (
    <p>
      <Changed earlier={earlier.harness}>
        <HarnessValue />
      </Changed>
      <ModelWords />
      {", in "}
      <Changed earlier={earlier.worksIn}>
        <WorksInValue />
      </Changed>
      {", in "}
      <Changed earlier={earlier.projects}>
        <ProjectsValue />
      </Changed>
      {", in "}
      <Changed earlier={earlier.permissionMode}>
        <PermissionModeValue />
      </Changed>
      .
    </p>
  );
}

/** How a setting that only some documents have differs between the two revisions. */
type Presence = "absent" | "removed" | "added" | "present";

/** `earlier`: the words of the earlier revision. `null`: no change. Empty: that revision had none. */
const presenceOf = (present: boolean, earlier: string | null): Presence => {
  if (present) return earlier === "" ? "added" : "present";
  return earlier === null || earlier === "" ? "absent" : "removed";
};

const timeLimits = ["30m", "1h", "2h", "4h", "1d"];

function TimeLimitValue() {
  const limit = useWorkflowView().timeLimit ?? defaultTimeLimit;
  const listed = timeLimits.includes(limit) ? timeLimits : [limit, ...timeLimits];
  const choose = useFieldChoice(["time-limit"]);
  return (
    <ChoiceValue
      label="Time limit"
      text={durationWords(limit)}
      value={limit}
      choices={[
        { value: unset, label: `Default (${durationWords(defaultTimeLimit)})` },
        ...listed.map((value) => ({ value, label: durationWords(value) })),
      ]}
      onChoose={choose}
    />
  );
}

/** "A Run stops after 1 hour.", for a document that sets the time limit (WM-44). */
function TimeLimitSentence() {
  const earlier = useEarlierWords("timeLimit");
  const presence = presenceOf(useWorkflowView().timeLimit !== null, earlier);
  if (presence === "absent") return null;
  if (presence === "removed") {
    return (
      <p>
        <del className={removedMark}>A Run stops after {earlier}.</del>
      </p>
    );
  }
  if (presence === "added") {
    return (
      <p>
        <ins className={addedMark}>
          A Run stops after <TimeLimitValue />.
        </ins>
      </p>
    );
  }
  return (
    <p>
      {"A Run stops after "}
      <Changed earlier={earlier}>
        <TimeLimitValue />
      </Changed>
      .
    </p>
  );
}

const runCounts = [1, 3, 5, 10, 20];

const asCount = (choice: string): FrontMatterValue => Number(choice);

function RunsPerItemValue() {
  const count = useWorkflowView().runsPerItem ?? defaultRunsPerItem;
  const listed = runCounts.includes(count) ? runCounts : [count, ...runCounts];
  const choose = useFieldChoice(["runs-per-item"], asCount);
  return (
    <ChoiceValue
      label="Runs for one item"
      text={`${count}`}
      value={`${count}`}
      choices={[
        { value: unset, label: `Default (${defaultRunsPerItem})` },
        ...listed.map((value) => ({ value: `${value}`, label: `${value}` })),
      ]}
      onChoose={choose}
    />
  );
}

/** "One item gets at most 20 Runs in 24 hours.", for a document that sets the limit (WM-45). */
function RunsPerItemSentence() {
  const earlier = useEarlierWords("runsPerItem");
  const presence = presenceOf(useWorkflowView().runsPerItem !== null, earlier);
  if (presence === "absent") return null;
  if (presence === "removed") {
    return (
      <p>
        <del className={removedMark}>One item gets at most {earlier} Runs in 24 hours.</del>
      </p>
    );
  }
  if (presence === "added") {
    return (
      <p>
        <ins className={addedMark}>
          One item gets at most <RunsPerItemValue /> Runs in 24 hours.
        </ins>
      </p>
    );
  }
  return (
    <p>
      {"One item gets at most "}
      <Changed earlier={earlier}>
        <RunsPerItemValue />
      </Changed>
      {" Runs in 24 hours."}
    </p>
  );
}

const planChoices = [
  { value: "on", label: "Plan mode on" },
  { value: unset, label: "Plan mode off" },
];

const asOn = (): FrontMatterValue => true;

/** "It makes a plan first, and waits for a person.", with the mark of a Harness that has no plan mode. */
function PlanWords() {
  const { meta } = useWorkflowEditor();
  const diagnostics = diagnosticsAt(meta.diagnostics, ["plan-mode"]);
  const choose = useFieldChoice(["plan-mode"], asOn);
  return (
    <>
      {"It makes "}
      <ChoiceValue
        label="Plan mode"
        text="a plan"
        tone={diagnostics.length > 0 ? "warned" : "plain"}
        value="on"
        choices={planChoices}
        onChoose={choose}
      />
      {" first, and waits for a person. "}
      <DiagnosticMark diagnostics={diagnostics} />
    </>
  );
}

function PlanModeSentence() {
  const presence = presenceOf(useWorkflowView().planMode, useEarlierWords("planMode"));
  if (presence === "absent") return null;
  if (presence === "removed") {
    return (
      <p>
        <del className={removedMark}>It makes a plan first, and waits for a person.</del>
      </p>
    );
  }
  if (presence === "added") {
    return (
      <p>
        <ins className={addedMark}>
          <PlanWords />
        </ins>
      </p>
    );
  }
  return (
    <p>
      <PlanWords />
    </p>
  );
}

/** "The agent": the Run form only. A Workflow that sends a message has no setting of an agent. */
export function AgentPart() {
  return (
    <section className="flex flex-col gap-2">
      <PartHeading>The agent</PartHeading>
      <div className="flex flex-col gap-1.5">
        <RunSentence />
        <PlanModeSentence />
        <TimeLimitSentence />
        <RunsPerItemSentence />
      </div>
    </section>
  );
}
