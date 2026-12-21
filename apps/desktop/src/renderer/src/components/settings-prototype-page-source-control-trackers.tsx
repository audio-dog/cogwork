// PROTOTYPE — throwaway (#1739).
import { Badge } from "@cogwork/ui/components/badge";
import { LinearIcon } from "@cogwork/ui/components/brand-icons";
import { Button } from "@cogwork/ui/components/button";
import { Input } from "@cogwork/ui/components/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cogwork/ui/components/select";
import { useAtom } from "@effect/atom-react";
import { RiCloseLine } from "@remixicon/react";
import * as Atom from "effect/reactivity/Atom";
import { useId } from "react";

import { useSettingsPrototype } from "./settings-prototype-context";
import type { PrototypeProject } from "./settings-prototype-data";
import { SettingsRow } from "./settings-prototype-layout";
import { DiscoveryRow, ExternalInlineLink } from "./settings-prototype-page-source-control-row";

interface LinearTeam {
  readonly key: string;
  readonly name: string;
}

type TeamBindings = Readonly<Record<string, ReadonlyArray<string>>>;

const linearTeams: ReadonlyArray<LinearTeam> = [
  { key: "ENG", name: "Engineering" },
  { key: "DES", name: "Design" },
  { key: "PLT", name: "Platform" },
];

const linearAccount = "Sam Rivera";
const linearWorkspace = "Acme";
const rejectedKey = "rejected";
const apiKeyInputId = "issue-tracker-linear";

type ConnectionState = "disconnected" | "connected" | "rejected";

const linkedSummaries: ReadonlyArray<{
  readonly applies: (linked: number) => boolean;
  readonly text: (linked: number) => string;
}> = [
  {
    applies: (linked) => linked === 0,
    text: () =>
      `Connected as ${linearAccount} · no projects linked yet. Link one to a Linear team to list its issues.`,
  },
  { applies: (linked) => linked === 1, text: () => `Connected as ${linearAccount} · 1 project linked` },
  { applies: () => true, text: (linked) => `Connected as ${linearAccount} · ${linked} projects linked` },
];

const summaries: Readonly<Record<ConnectionState, (linked: number) => string>> = {
  disconnected: () => "Not connected. Add your personal API key to list its issues.",
  rejected: () => "The saved credential was rejected.",
  connected: (linked) => linkedSummaries.find((summary) => summary.applies(linked))?.text(linked) ?? "",
};

const teamNames = (keys: ReadonlyArray<string>) =>
  keys.map((key) => linearTeams.find((team) => team.key === key)?.name ?? key).join(", ");

function ProjectBindingRow({
  project,
  teams,
  onChange,
}: {
  project: PrototypeProject;
  teams: ReadonlyArray<string>;
  onChange: (teams: ReadonlyArray<string>) => void;
}) {
  return (
    <SettingsRow
      title={project.name}
      control={
        <Select multiple value={[...teams]} onValueChange={onChange}>
          <SelectTrigger
            aria-label={`Linear team for ${project.name}`}
            className="w-full @min-[32rem]/settings-row:w-56"
            size="sm"
          >
            <SelectValue>{teams.length === 0 ? "Not bound" : teamNames(teams)}</SelectValue>
          </SelectTrigger>
          <SelectContent className="w-auto min-w-(--anchor-width)">
            <SelectGroup>
              {linearTeams.map((team) => (
                <SelectItem key={team.key} value={team.key}>
                  {team.name} ({team.key})
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      }
    />
  );
}

function ProjectBindings({
  bindings,
  onChange,
}: {
  bindings: TeamBindings;
  onChange: (bindings: TeamBindings) => void;
}) {
  const { meta } = useSettingsPrototype();
  return (
    <>
      <SettingsRow
        title="Projects"
        description="Pick one or more Linear teams for each project. Their issues list beside the repository's own, and agents file new issues in the first one unless asked for another."
      />
      {meta.projects.map((project) => (
        <ProjectBindingRow
          key={project.id}
          project={project}
          teams={bindings[project.id] ?? []}
          onChange={(teams) => onChange({ ...bindings, [project.id]: teams })}
        />
      ))}
    </>
  );
}

const connectionAtom = Atom.family((_instance: string) => Atom.make<ConnectionState>("connected"));
const bindingsAtom = Atom.family((_instance: string) => Atom.make<TeamBindings>({ prj_cogwork: ["ENG"] }));

export function LinearTrackerRow() {
  const instance = useId();
  const [connection, setConnection] = useAtom(connectionAtom(instance));
  const [bindings, setBindings] = useAtom(bindingsAtom(instance));
  const linked = Object.values(bindings).filter((teams) => teams.length > 0).length;
  const connected = connection !== "disconnected";
  const commit = (text: string) => {
    const key = text.trim();
    if (key === "") return;
    setConnection(key === rejectedKey ? "rejected" : "connected");
  };
  return (
    <DiscoveryRow
      icon={LinearIcon}
      dotClassName={connection === "connected" ? "bg-success" : "bg-muted-foreground/35"}
      label="Linear"
      note={
        connection === "connected" ? (
          <span className="truncate text-xs text-muted-foreground">{linearWorkspace}</span>
        ) : null
      }
      badge={connection === "rejected" ? <Badge variant="destructive">Credential rejected</Badge> : null}
      summary={summaries[connection](linked)}
    >
      <SettingsRow
        title={<label htmlFor={apiKeyInputId}>Personal API key</label>}
        description={
          <>
            Stored in the Credential store.{" "}
            <ExternalInlineLink href="https://linear.app/settings/account/security">
              Create one
            </ExternalInlineLink>
          </>
        }
        control={
          <div className="flex w-full min-w-0 items-center gap-2 @min-[32rem]/settings-row:w-56">
            <Input
              id={apiKeyInputId}
              type="password"
              autoComplete="off"
              className="h-7 min-w-0 flex-1"
              placeholder={connected ? "Stored secret, enter a new value to replace" : "Not set"}
              defaultValue=""
              onBlur={(event) => {
                commit(event.target.value);
                event.target.value = "";
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
              }}
            />
            {connected ? (
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                onClick={() => setConnection("disconnected")}
                aria-label="Disconnect Linear"
              >
                <RiCloseLine className="size-3.5" />
              </Button>
            ) : null}
          </div>
        }
      />
      {connection === "connected" ? <ProjectBindings bindings={bindings} onChange={setBindings} /> : null}
    </DiscoveryRow>
  );
}
