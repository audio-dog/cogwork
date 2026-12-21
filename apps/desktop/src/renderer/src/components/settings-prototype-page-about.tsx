// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { useAtom } from "@effect/atom-react";
import * as Atom from "effect/reactivity/Atom";
import { useId } from "react";

import { SettingsPageContainer, SettingsRow } from "./settings-prototype-layout";
import {
  cliCommandTargetId,
  versionTargetId,
  welcomePageTargetId,
} from "./settings-prototype-page-about-data";
import { SettingsLayoutSection } from "./settings-prototype-row";

const appVersion = "0.1.0";
const cliInstallPath = "/usr/local/bin/cogwork";

function AboutVersionTitle() {
  return (
    <span className="inline-flex items-baseline gap-2">
      <span>Version</span>
      <code className="text-[0.625rem] font-medium">
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                className="cursor-pointer rounded-sm text-muted-foreground underline-offset-2 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`Copy version ${appVersion}`}
                onClick={() => navigator.clipboard.writeText(appVersion)}
              />
            }
          >
            {appVersion}
          </TooltipTrigger>
          <TooltipContent side="top">Copy version</TooltipContent>
        </Tooltip>
      </code>
    </span>
  );
}

const cliCommandStates = {
  notInstalled: { description: "Run Cogwork's CLI as `cogwork` from any terminal.", action: "Install" },
  installed: {
    description: `Installed at ${cliInstallPath}. Open a new terminal to use it.`,
    action: "Remove",
  },
} as const;

const cliInstalledAtom = Atom.family((_instance: string) => Atom.make(false));

function CliCommandRow() {
  const [installed, setInstalled] = useAtom(cliInstalledAtom(useId()));
  const { description, action } = cliCommandStates[installed ? "installed" : "notInstalled"];
  return (
    <SettingsRow
      id={cliCommandTargetId}
      title="cogwork command"
      description={description}
      control={
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setInstalled(!installed)}>
            {action}
          </Button>
        </div>
      }
    />
  );
}

export function AboutSettingsPage() {
  return (
    <SettingsPageContainer>
      <SettingsLayoutSection id="about">
        <SettingsRow
          id={versionTargetId}
          title={<AboutVersionTitle />}
          description="Current version of the application."
        />
        <CliCommandRow />
        <SettingsRow
          id={welcomePageTargetId}
          title="Welcome page"
          description="See your agents and import projects."
          control={
            <Button size="sm" variant="outline">
              Open
            </Button>
          }
        />
      </SettingsLayoutSection>
    </SettingsPageContainer>
  );
}
