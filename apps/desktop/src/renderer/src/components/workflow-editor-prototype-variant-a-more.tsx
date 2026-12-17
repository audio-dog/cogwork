// PROTOTYPE — throwaway. The "More" chip in the footer of the composer of variant A of the
// Workflow editor (wayfinder ticket #1536): the settings that a person changes less often — the
// time limit, the Runs for one item, and the result fields. Delete this file with the other
// workflow-editor-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Input } from "@cogwork/ui/components/input";
import { Popover, PopoverContent, PopoverTrigger } from "@cogwork/ui/components/popover";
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
import { useMarkTarget, useSettingWrites } from "./workflow-editor-prototype-variant-a-ui";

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

/** The chip shows how many of its settings the document has. Advice about the result shows on it. */
export function MoreChip() {
  const { meta } = useWorkflowEditor();
  const mark = useMarkTarget(["result"]);
  const { view } = meta;
  if (view === null) return null;
  const count = [view.timeLimit, view.runsPerItem, view.result].filter((value) => value !== null).length;
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            {...mark}
            size="sm"
            variant="ghost"
            className={cn(chipClassName, markedClassName, count === 0 && quietChipClassName)}
          />
        }
      >
        <RiEqualizerLine data-icon="inline-start" />
        More
        {count > 0 && <span className="font-normal text-muted-foreground tabular-nums">{count}</span>}
        <DiagnosticMark path={["result"]} />
      </PopoverTrigger>
      <PopoverContent side="top" align="end" className="w-[26rem] gap-4 p-3">
        <div className="flex gap-4">
          <TimeLimitSetting />
          <RunsPerItemSetting />
        </div>
        <ResultSetting />
      </PopoverContent>
    </Popover>
  );
}
