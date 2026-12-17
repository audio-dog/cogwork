// PROTOTYPE — throwaway. The "More" chip in the footer of the composer of variant A of the
// Workflow editor (wayfinder ticket #1536): the settings that a person changes less often — plan
// mode, the time limit, the Runs for one item, and the result fields. Delete this file with the other
// workflow-editor-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Input } from "@cogwork/ui/components/input";
import { Label } from "@cogwork/ui/components/label";
import { Popover, PopoverContent, PopoverTrigger } from "@cogwork/ui/components/popover";
import { Switch } from "@cogwork/ui/components/switch";
import { cn } from "@cogwork/ui/lib/utils";
import { RiEqualizerLine } from "@remixicon/react";
import type { ReactNode } from "react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import type { FrontMatterPath } from "./workflow-editor-prototype-document";
import { chipClassName, quietChipClassName } from "./workflow-editor-prototype-variant-a-chips";
import { DiagnosticMark, markedClassName } from "./workflow-editor-prototype-variant-a-diagnostic";
import { closePopoverOnEnter, DurationField } from "./workflow-editor-prototype-variant-a-duration";
import { ResultSetting } from "./workflow-editor-prototype-variant-a-result";
import { durationParts } from "./workflow-editor-prototype-variant-a-trigger-sentence";
import { useDiagnosticsAt, useMarkTarget, useSettingWrites } from "./workflow-editor-prototype-variant-a-ui";

/** One setting of the popover: its name, "Use the default" when the document has a value, and its control. */
function Setting({
  title,
  path,
  hasValue,
  children,
}: {
  title: string;
  path: FrontMatterPath;
  hasValue: boolean;
  children: ReactNode;
}) {
  const writes = useSettingWrites();
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <div className="flex h-5 items-center text-xs font-medium text-muted-foreground">
        {title}
        <Button
          size="xs"
          variant="link"
          className="ms-auto h-auto p-0 font-normal"
          disabled={!hasValue}
          onClick={() => writes.remove(path)}
        >
          Use the default
        </Button>
      </div>
      {children}
    </div>
  );
}

function TimeLimitSetting() {
  const { meta } = useWorkflowEditor();
  const writes = useSettingWrites();
  const path = ["time-limit"];
  const timeLimit = meta.view?.timeLimit ?? null;
  function change(duration: string) {
    if (durationParts(duration).count === "") return writes.remove(path);
    writes.set(path, duration);
  }
  return (
    <Setting title="Time limit" path={path} hasValue={timeLimit !== null}>
      <DurationField label="Time limit" value={timeLimit ?? ""} onChange={change} />
    </Setting>
  );
}

function RunsPerItemSetting() {
  const { meta } = useWorkflowEditor();
  const writes = useSettingWrites();
  const path = ["runs-per-item"];
  const runs = meta.view?.runsPerItem ?? null;
  function change(typed: string) {
    const digits = typed.replaceAll(/\D/g, "");
    if (digits === "") return writes.remove(path);
    writes.set(path, Number(digits));
  }
  return (
    <Setting title="Runs for one item" path={path} hasValue={runs !== null}>
      <Input
        aria-label="Runs for one item"
        inputMode="numeric"
        placeholder="0"
        className="tabular-nums"
        value={runs === null ? "" : String(runs)}
        onChange={(event) => change(event.currentTarget.value)}
        onKeyDown={closePopoverOnEnter}
      />
    </Setting>
  );
}

const planModePath = ["plan-mode"];

/**
 * WM-06: in plan mode the agent writes a plan, and the Run waits until a person accepts it. Plan
 * mode is off with no key, so the switch removes the key when a person turns it off.
 */
function PlanModeSetting() {
  const { meta } = useWorkflowEditor();
  const writes = useSettingWrites();
  const diagnostics = useDiagnosticsAt(planModePath);
  function change(on: boolean) {
    if (!on) return writes.remove(planModePath);
    writes.set(planModePath, true);
  }
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <Switch
          id="workflow-plan-mode"
          size="sm"
          checked={meta.view?.planMode ?? false}
          onCheckedChange={change}
        />
        <Label htmlFor="workflow-plan-mode">Wait for approval of a plan</Label>
      </div>
      {diagnostics.map((diagnostic) => (
        <p key={diagnostic.message} className="text-xs text-destructive">
          {diagnostic.message}
        </p>
      ))}
    </div>
  );
}

/**
 * The chip shows how many of its settings the document has. Advice about the result shows on it.
 * A Diagnostic about plan mode stops the Workflow, so its banner points at this chip.
 */
export function MoreChip() {
  const { meta } = useWorkflowEditor();
  const mark = useMarkTarget(planModePath);
  const stops = useDiagnosticsAt(planModePath).some((diagnostic) => diagnostic.class === "stops");
  const { view } = meta;
  if (view === null) return null;
  const values = [view.timeLimit, view.runsPerItem, view.result].filter((value) => value !== null);
  const count = values.length + (view.planMode ? 1 : 0);
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            {...mark}
            size="sm"
            variant="ghost"
            className={cn(
              chipClassName,
              markedClassName,
              count === 0 && quietChipClassName,
              stops && "bg-destructive/10 text-destructive hover:bg-destructive/15 hover:text-destructive",
            )}
          />
        }
      >
        <RiEqualizerLine data-icon="inline-start" />
        More
        {count > 0 && <span className="font-normal text-muted-foreground tabular-nums">{count}</span>}
        <DiagnosticMark path={["result"]} />
        <DiagnosticMark path={planModePath} />
      </PopoverTrigger>
      <PopoverContent side="top" align="end" className="w-[26rem] gap-4 p-3">
        <PlanModeSetting />
        <div className="flex gap-4">
          <TimeLimitSetting />
          <RunsPerItemSetting />
        </div>
        <ResultSetting />
      </PopoverContent>
    </Popover>
  );
}
