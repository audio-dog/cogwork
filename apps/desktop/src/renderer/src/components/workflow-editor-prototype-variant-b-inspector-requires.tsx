// PROTOTYPE — throwaway. The Requires section of the inspector of variant B of the Workflow editor
// prototype (wayfinder ticket #1536): the MCP servers that a Run needs, each with its state (WM-25,
// AM-09), and the Cogwork Tools and Skills that the instructions name, which are not a setting.
// Delete this file with the other workflow-editor-prototype files.

import { Badge } from "@cogwork/ui/components/badge";
import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { RiAddLine, RiCloseLine, RiErrorWarningFill } from "@remixicon/react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import { mcpServerStateLabels, mentionsIn } from "./workflow-editor-prototype-data";
import type { Requirement } from "./workflow-editor-prototype-document-check";
import type { WorkflowView } from "./workflow-editor-prototype-document-read";
import { useDocumentEditor } from "./workflow-editor-prototype-variant-b-context";
import {
  InspectorSection,
  LineLink,
  ProblemList,
  SectionHeader,
  SectionTitle,
  useLineMark,
} from "./workflow-editor-prototype-variant-b-inspector-parts";
import { problemsAt } from "./workflow-editor-prototype-variant-b-problems";

interface RequirementProps {
  readonly requirement: Requirement;
  /** The place of the server in `requires`. */
  readonly index: number;
}

const stateLabelOf = (state: Requirement["state"]) =>
  state === "unknown" ? "No MCP server has this name" : mcpServerStateLabels[state];

function RemoveRequirement({ requirement, index }: RequirementProps) {
  const { actions } = useDocumentEditor();
  return (
    <Button
      size="icon-xs"
      variant="ghost"
      aria-label={`Remove ${requirement.label}`}
      className="shrink-0 text-muted-foreground"
      onClick={() => actions.removeField(["requires", index])}
    >
      <RiCloseLine />
    </Button>
  );
}

function ReadyRequirement({ requirement, index }: RequirementProps) {
  const lineMark = useLineMark(["requires", index]);
  return (
    <li className="flex min-h-7 items-center gap-2 px-2 text-xs" {...lineMark}>
      <span className="size-1.5 shrink-0 rounded-full bg-success" />
      <span className="font-medium">{requirement.label}</span>
      <span className="min-w-0 flex-1 truncate text-muted-foreground">Ready</span>
      <RemoveRequirement requirement={requirement} index={index} />
    </li>
  );
}

/** AM-09: a Run does not start while a required MCP server is not ready. */
function WaitingRequirement({ requirement, index }: RequirementProps) {
  const lineMark = useLineMark(["requires", index]);
  return (
    <li
      className="flex flex-col gap-1 rounded-lg border border-warning/40 bg-warning/10 p-2 text-xs"
      {...lineMark}
    >
      <div className="flex items-center gap-1.5">
        <RiErrorWarningFill className="size-3.5 shrink-0 text-(--wfb-stops)" />
        <span className="font-medium">{requirement.label}</span>
        <span className="min-w-0 flex-1 truncate text-(--wfb-stops)">{stateLabelOf(requirement.state)}</span>
        {requirement.state !== "unknown" && (
          <Button size="xs" variant="outline">
            Connect
          </Button>
        )}
        <RemoveRequirement requirement={requirement} index={index} />
      </div>
      <p>A Run does not start until this server is ready.</p>
    </li>
  );
}

function RequirementRow(props: RequirementProps) {
  if (props.requirement.state === "ready") return <ReadyRequirement {...props} />;
  return <WaitingRequirement {...props} />;
}

function AddServerMenu({ view }: { view: WorkflowView }) {
  const { meta } = useWorkflowEditor();
  const { actions } = useDocumentEditor();
  const servers = meta.catalogs.servers.filter((server) => !view.requires.includes(server.name));
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button size="xs" variant="ghost" disabled={servers.length === 0} />}>
        <RiAddLine data-icon="inline-start" />
        Add
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuGroup>
          {servers.map((server) => (
            <DropdownMenuItem key={server.name} onClick={() => actions.requireServer(server.name)}>
              {server.label}
              <DropdownMenuShortcut>{mcpServerStateLabels[server.state]}</DropdownMenuShortcut>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** An MCP server that the instructions name, and that `requires` does not list. */
function UnlistedServers({ view }: { view: WorkflowView }) {
  const { state } = useWorkflowEditor();
  const { actions } = useDocumentEditor();
  const unlisted = mentionsIn(state.body).filter(
    (mention) => mention.kind === "server" && !view.requires.includes(mention.name),
  );
  if (unlisted.length === 0) return null;
  return (
    <ul className="flex flex-col gap-1">
      {unlisted.map((mention) => (
        <li key={mention.name} className="flex min-h-7 items-center gap-2 px-2 text-xs text-muted-foreground">
          <span className="min-w-0 flex-1">
            The instructions name <span className="font-mono text-foreground">{mention.name}</span>
          </span>
          <Button size="xs" variant="outline" onClick={() => actions.requireServer(mention.name)}>
            Require
          </Button>
        </li>
      ))}
    </ul>
  );
}

/** WM-25: a Workflow has no list of Tools or Skills. The instructions name them. */
function NamedInInstructions() {
  const { state } = useWorkflowEditor();
  const named = mentionsIn(state.body).filter((mention) => mention.kind !== "server");
  if (named.length === 0) return null;
  return (
    <div className="flex flex-col gap-1.5 pt-1">
      <h3 className="text-xs text-muted-foreground">Named in the instructions</h3>
      <ul className="flex flex-wrap gap-1">
        {named.map((mention) => (
          <li key={mention.name}>
            <Badge variant="outline" className="font-mono font-normal" title={mention.description}>
              {mention.name}
              <span className="font-sans text-muted-foreground">
                {mention.kind === "tool" ? "Tool" : "Skill"}
              </span>
            </Badge>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RequiresSection({ view }: { view: WorkflowView }) {
  const { meta } = useWorkflowEditor();
  const editor = useDocumentEditor();
  // The advice for a server that `requires` does not list is the row with "Require".
  const problems = problemsAt(editor.meta.problems, ["requires"]).filter(
    (problem) => problem.kind !== "advice",
  );
  return (
    <InspectorSection>
      <SectionHeader>
        <SectionTitle>Requires</SectionTitle>
        <LineLink path={["requires"]} />
        <div className="ml-auto">
          <AddServerMenu view={view} />
        </div>
      </SectionHeader>
      {meta.requirements.length === 0 && <p className="px-2 text-xs text-muted-foreground">No MCP server</p>}
      <ul className="flex flex-col gap-1">
        {meta.requirements.map((requirement, index) => (
          <RequirementRow key={requirement.name} requirement={requirement} index={index} />
        ))}
      </ul>
      <ProblemList problems={problems} />
      <UnlistedServers view={view} />
      <NamedInInstructions />
    </InspectorSection>
  );
}
