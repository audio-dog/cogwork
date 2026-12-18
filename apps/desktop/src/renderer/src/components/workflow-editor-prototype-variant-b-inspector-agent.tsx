// PROTOTYPE — throwaway. The Agent section of the inspector of variant B of the Workflow editor
// prototype (wayfinder ticket #1536): the settings of the agent of a Run. A setting that the
// document does not have shows the default as a placeholder, and a setting that it has can go back
// to the default, which removes the key. Delete this file with the other workflow-editor-prototype
// files.

import { Checkbox } from "@cogwork/ui/components/checkbox";
import { Input } from "@cogwork/ui/components/input";
import { Switch } from "@cogwork/ui/components/switch";

import { harnessOf } from "./workflow-editor-prototype-catalog";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import type { WorkflowView } from "./workflow-editor-prototype-document-read";
import { useDocumentEditor } from "./workflow-editor-prototype-variant-b-context";
import {
  ChoiceSelect,
  InspectorSection,
  LineLink,
  NoDefault,
  SectionHeader,
  SectionTitle,
  SettingRow,
  UseDefault,
  useLineMark,
  withCurrent,
} from "./workflow-editor-prototype-variant-b-inspector-parts";

interface SectionProps {
  readonly view: WorkflowView;
}

// WM-28: the defaults of a Run are settings. The prototype has no settings, so these are fixed.
const defaults = {
  harness: "claude",
  permissionMode: "Auto",
  worksIn: "A worktree",
  timeLimit: "2h",
  runsPerItem: "5",
} as const;

function HarnessRow({ view }: SectionProps) {
  const { meta } = useWorkflowEditor();
  const { actions } = useDocumentEditor();
  return (
    <SettingRow label="Harness" path={["harness"]}>
      <ChoiceSelect
        label="Harness"
        choices={meta.catalogs.harnesses.map((harness) => ({ value: harness.key, label: harness.label }))}
        value={view.harness}
        placeholder={harnessOf(defaults.harness).label}
        onChoose={(harness) => actions.setField(["harness"], harness)}
      />
      {view.harness !== null ? <UseDefault path={["harness"]} /> : <NoDefault />}
    </SettingRow>
  );
}

function ModelRow({ view }: SectionProps) {
  const { actions } = useDocumentEditor();
  const { models } = harnessOf(view.harness ?? defaults.harness);
  const choices = models.map((model) => ({ value: model.key, label: model.label }));
  return (
    <SettingRow label="Model" path={["model"]}>
      <ChoiceSelect
        label="Model"
        choices={withCurrent(choices, view.model)}
        value={view.model}
        placeholder={models[0].label}
        onChoose={(model) => actions.setField(["model"], model)}
      />
      {view.model !== null ? <UseDefault path={["model"]} /> : <NoDefault />}
    </SettingRow>
  );
}

function PermissionModeRow({ view }: SectionProps) {
  const { meta } = useWorkflowEditor();
  const { actions } = useDocumentEditor();
  return (
    <SettingRow label="Permission mode" path={["permission-mode"]}>
      <ChoiceSelect
        label="Permission mode"
        choices={meta.catalogs.permissionModes.map((mode) => ({ value: mode.key, label: mode.label }))}
        value={view.permissionMode}
        placeholder={defaults.permissionMode}
        onChoose={(mode) => actions.setField(["permission-mode"], mode)}
      />
      {view.permissionMode !== null ? <UseDefault path={["permission-mode"]} /> : <NoDefault />}
    </SettingRow>
  );
}

/** Off is the default, so off removes the key. */
function PlanModeRow({ view }: SectionProps) {
  const { actions } = useDocumentEditor();
  const write = (on: boolean) => {
    if (on) return actions.setField(["plan-mode"], true);
    actions.removeField(["plan-mode"]);
  };
  return (
    <SettingRow label="Plan mode" path={["plan-mode"]}>
      <Switch size="sm" aria-label="Plan mode" checked={view.planMode} onCheckedChange={write} />
    </SettingRow>
  );
}

const worksInChoices = [
  { value: "worktree", label: "A worktree" },
  { value: "project", label: "The Project folder" },
];

function WorksInRow({ view }: SectionProps) {
  const { actions } = useDocumentEditor();
  return (
    <SettingRow label="Works in" path={["works-in"]}>
      <ChoiceSelect
        label="Works in"
        choices={worksInChoices}
        value={view.worksIn}
        placeholder={defaults.worksIn}
        onChoose={(place) => actions.setField(["works-in"], place)}
      />
      {view.worksIn !== null ? <UseDefault path={["works-in"]} /> : <NoDefault />}
    </SettingRow>
  );
}

const projectChoices = [
  { value: "each", label: "Each Project" },
  { value: "named", label: "Named Projects" },
];

function ProjectCheckbox({ name, chosen }: { name: string; chosen: ReadonlyArray<string> }) {
  const { actions } = useDocumentEditor();
  const lineMark = useLineMark(["projects"]);
  const checked = chosen.includes(name);
  const write = (on: boolean) =>
    actions.setField(["projects"], on ? [...chosen, name] : chosen.filter((project) => project !== name));
  return (
    <label className="flex min-h-6 items-center gap-2 text-xs" {...lineMark}>
      {/* A list of Projects with no Project does not decode, so the last one stays. */}
      <Checkbox checked={checked} disabled={checked && chosen.length === 1} onCheckedChange={write} />
      {name}
    </label>
  );
}

/** PM-27: a Workflow is for each Project, or for a list of Projects. The document must have the key. */
function ProjectsRows({ view }: SectionProps) {
  const { meta } = useWorkflowEditor();
  const { actions } = useDocumentEditor();
  const named = view.projects === "each" ? null : view.projects;
  const choose = (value: string) =>
    actions.setField(["projects"], value === "each" ? "each" : meta.catalogs.projects.slice(0, 1));
  return (
    <>
      <SettingRow label="Projects" path={["projects"]}>
        <ChoiceSelect
          label="Projects"
          choices={projectChoices}
          value={named === null ? "each" : "named"}
          onChoose={choose}
        />
        <NoDefault />
      </SettingRow>
      {named !== null && (
        <div className="flex flex-col pl-30">
          {meta.catalogs.projects.map((name) => (
            <ProjectCheckbox key={name} name={name} chosen={named} />
          ))}
        </div>
      )}
    </>
  );
}

function TimeLimitRow({ view }: SectionProps) {
  const { actions } = useDocumentEditor();
  const write = (value: string) => {
    if (value === "") return actions.removeField(["time-limit"]);
    actions.setField(["time-limit"], value);
  };
  return (
    <SettingRow label="Time limit" path={["time-limit"]}>
      <Input
        aria-label="Time limit"
        className="h-7 text-xs md:text-xs"
        placeholder={defaults.timeLimit}
        value={view.timeLimit ?? ""}
        onChange={(event) => write(event.currentTarget.value)}
      />
      {view.timeLimit !== null ? <UseDefault path={["time-limit"]} /> : <NoDefault />}
    </SettingRow>
  );
}

function RunsPerItemRow({ view }: SectionProps) {
  const { actions } = useDocumentEditor();
  const write = (value: string) => {
    if (value === "") return actions.removeField(["runs-per-item"]);
    if (!Number.isNaN(Number(value))) actions.setField(["runs-per-item"], Number(value));
  };
  return (
    <SettingRow label="Runs for one item" path={["runs-per-item"]}>
      <Input
        type="number"
        min={1}
        aria-label="Runs for one item"
        className="h-7 text-xs md:text-xs"
        placeholder={defaults.runsPerItem}
        value={view.runsPerItem ?? ""}
        onChange={(event) => write(event.currentTarget.value)}
      />
      {view.runsPerItem !== null ? <UseDefault path={["runs-per-item"]} /> : <NoDefault />}
    </SettingRow>
  );
}

export function AgentSection({ view }: SectionProps) {
  return (
    <InspectorSection>
      <SectionHeader>
        <SectionTitle>Agent</SectionTitle>
        <LineLink path={["harness"]} />
      </SectionHeader>
      <HarnessRow view={view} />
      <ModelRow view={view} />
      <PermissionModeRow view={view} />
      <PlanModeRow view={view} />
      <WorksInRow view={view} />
      <ProjectsRows view={view} />
      <TimeLimitRow view={view} />
      <RunsPerItemRow view={view} />
    </InspectorSection>
  );
}
