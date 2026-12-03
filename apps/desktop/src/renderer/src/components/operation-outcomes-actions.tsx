import { type WorkflowAction, type WorkflowCatalogEntry, type WorkflowOperation } from "@cogwork/contracts";
import { Button } from "@cogwork/ui/components/button";
import { cn } from "@cogwork/ui/lib/utils";
import { RiAddLine, RiArrowRightLine, RiCloseLine } from "@remixicon/react";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { Fragment, type ReactNode, type Ref } from "react";

import { answersKey, outcomeEdits } from "../features/workflow-edits";
import { importReviewMark } from "../features/workflow-import-review";
import { WorkflowEditInput } from "../features/working-copy";
import { useWorkingCopy } from "../features/working-copy-provider";
import { BufferedTextarea } from "./buffered-field";
import { ImportReview, useDismissImportReview } from "./import-review";
import {
  operationIn,
  outcomeIsEmpty,
  pickKey,
  useOperationOutcomes,
  useOutcome,
} from "./operation-outcomes-context";
import { CatalogAppIcon, appOf, CatalogMenu, ParameterMenu } from "./workflow-catalog-menu";

const encodeParameters = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown));

function AddActionMenu({ children }: { readonly children: ReactNode }) {
  const {
    meta: { entries, machine, handOffs },
  } = useOperationOutcomes();
  const {
    meta: { listValues },
  } = useWorkingCopy();
  const { actions } = useOutcome();
  if (!machine) return null;
  return (
    <CatalogMenu.Provider
      entries={entries}
      machine={machine}
      handOffs={handOffs}
      listValues={listValues}
      onChoose={actions.pick}
    >
      {children}
      <CatalogMenu.Content />
    </CatalogMenu.Provider>
  );
}

function AddActionTrigger({ className }: { readonly className: string }) {
  return (
    <AddActionMenu>
      <CatalogMenu.Trigger
        render={
          <Button size="xs" variant="ghost" className={cn("font-normal text-muted-foreground", className)} />
        }
      >
        <RiAddLine data-icon="inline-start" />
        Add Action
      </CatalogMenu.Trigger>
    </AddActionMenu>
  );
}

export function OutcomeHeading({ children }: { readonly children: ReactNode }) {
  const { state } = useOutcome();
  return (
    <div className="flex h-7 items-center gap-2">
      {children}
      {outcomeIsEmpty(state) ? null : (
        <AddActionTrigger className="ms-auto opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100" />
      )}
    </div>
  );
}

export function RemoveOnHover({
  label,
  className,
  onRemove,
}: {
  readonly label: string;
  readonly className: string;
  readonly onRemove: () => void;
}) {
  return (
    <Button
      size="icon-xs"
      variant="ghost"
      aria-label={label}
      className={cn("opacity-0 focus-visible:opacity-100", className)}
      onClick={onRemove}
    >
      <RiCloseLine />
    </Button>
  );
}

// Module-level so the ref callback keeps one identity: an inline one would refocus on every keystroke.
const focusOnAttach = (node: HTMLTextAreaElement | null) => {
  node?.focus();
};

const fieldLabel = (field: string) => {
  const words = field.replaceAll("_", " ");
  return `${words.slice(0, 1).toUpperCase()}${words.slice(1)}`;
};

function HintField({ field, ref }: { readonly field: string; readonly ref?: Ref<HTMLTextAreaElement> }) {
  const {
    state: { operation },
  } = useOperationOutcomes();
  const { actions } = useWorkingCopy();
  const hint = actions.field(
    (record) =>
      operationIn(record, operation)?.hints.find((candidate) => candidate.field === field)?.text ?? "",
    (text) => [WorkflowEditInput.SetHint({ operation: operation.id, field, text: text.trim() || null })],
  );
  return (
    <BufferedTextarea
      ref={ref}
      rows={1}
      label={`What the agent writes for the ${fieldLabel(field).toLowerCase()}`}
      value={hint.value}
      placeholder="What to write"
      className="w-auto max-w-full min-w-24 rounded-sm py-[5px] text-xs leading-4"
      save={hint.save}
    />
  );
}

function Instructions({ entry }: { readonly entry: WorkflowCatalogEntry }) {
  const {
    state: { justPicked },
  } = useOperationOutcomes();
  const { state } = useOutcome();
  const several = entry.agentInputs.length > 1;
  const focusFirst = justPicked === pickKey(state.when, entry.key);
  return (
    <div
      className={cn(
        "grid min-w-0 items-start gap-x-1.5",
        several && "grid-cols-[auto_minmax(0,1fr)]",
        !several && "grid-cols-[minmax(0,1fr)]",
      )}
    >
      {entry.agentInputs.map((field, index) => (
        <Fragment key={field}>
          {several ? (
            <span className="flex h-[26px] items-center text-xs text-muted-foreground">
              {fieldLabel(field)}
            </span>
          ) : null}
          <HintField field={field} ref={focusFirst && index === 0 ? focusOnAttach : undefined} />
        </Fragment>
      ))}
    </div>
  );
}

function ReviewedActionParameter({
  mark,
  children,
}: {
  readonly mark: string | null;
  readonly children: ReactNode;
}) {
  if (mark === null) return children;
  return <ImportReview mark={mark}>{children}</ImportReview>;
}

function ActionLine({ action, index }: { readonly action: WorkflowAction; readonly index: number }) {
  const {
    state: { operation },
    meta: { entries },
  } = useOperationOutcomes();
  const {
    actions,
    meta: { listValues },
  } = useWorkingCopy();
  const { state } = useOutcome();
  const dismissImportReview = useDismissImportReview();
  const entry = entries.find(({ key }) => key === action.entry);
  const name = entry?.name ?? action.entry;
  const transitionIndex = operation.transitions.findIndex(
    (transition) => answersKey(transition.when) === answersKey(state.when),
  );
  return (
    <div className="group/action grid grid-cols-[minmax(0,15rem)_minmax(0,1fr)_auto] items-start gap-2 rounded-md px-1.5 hover:bg-muted/40">
      <span className="flex min-h-[26px] min-w-0 flex-wrap items-center gap-1.5 text-xs">
        <CatalogAppIcon
          app={entry ? appOf(entry) : "cogwork"}
          className="size-3.5 shrink-0 text-muted-foreground"
        />
        <span className="truncate">{name}</span>
        {entry?.parameters.map((parameter) => (
          <ReviewedActionParameter
            key={parameter.id}
            mark={
              transitionIndex < 0
                ? null
                : importReviewMark.actionParameter(operation.id, transitionIndex, index, parameter.id)
            }
          >
            <ParameterMenu
              entry={entry}
              parameter={parameter}
              value={action.parameters.find(({ id }) => id === parameter.id)?.value ?? ""}
              listValues={listValues}
              onChange={(value) => {
                if (transitionIndex >= 0) {
                  dismissImportReview(
                    importReviewMark.actionParameter(operation.id, transitionIndex, index, parameter.id),
                  );
                }
                actions.edit(
                  outcomeEdits.setActionParameter(operation, state.when, index, parameter.id, value, entries),
                );
              }}
            />
          </ReviewedActionParameter>
        ))}
      </span>
      {entry ? <Instructions entry={entry} /> : <span />}
      <RemoveOnHover
        label={`Remove ${name}`}
        className="mt-0.5 group-hover/action:opacity-100"
        onRemove={() => actions.edit(outcomeEdits.removeAction(operation, state.when, index, entries))}
      />
    </div>
  );
}

function HandOffLine({ target }: { readonly target: WorkflowOperation["id"] }) {
  const {
    state: { operation },
    meta: { workflowDocument },
  } = useOperationOutcomes();
  const { actions } = useWorkingCopy();
  const { state } = useOutcome();
  const name = workflowDocument.operations.find(({ id }) => id === target)?.name ?? target;
  return (
    <div className="group/action flex h-7 items-center gap-1.5 rounded-md px-1.5 text-xs hover:bg-muted/40">
      <RiArrowRightLine className="size-3.5 text-muted-foreground" />
      <span className="font-medium">{name}</span>
      <RemoveOnHover
        label={`Stop handing off to ${name}`}
        className="ms-auto group-hover/action:opacity-100"
        onRemove={() => actions.edit(outcomeEdits.handOff(operation, state.when, null))}
      />
    </div>
  );
}

export function OutcomeActions() {
  const { state } = useOutcome();
  return (
    <div className="ms-2.5 flex flex-col gap-0.5 border-s ps-2">
      {state.actions.map((action, index) => (
        <ActionLine
          key={`${action.entry}:${Option.getOrElse(encodeParameters(action.parameters), () => "")}`}
          action={action}
          index={index}
        />
      ))}
      {state.handOff ? <HandOffLine target={state.handOff} /> : null}
      {outcomeIsEmpty(state) ? <AddActionTrigger className="w-fit" /> : null}
    </div>
  );
}
