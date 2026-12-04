import {
  type MachineReadiness,
  type WorkflowAction,
  type WorkflowCatalogEntry,
  type WorkflowDiagnostic,
  type WorkflowDocument,
  type WorkflowOperation,
  type WorkflowQuestion,
  type WorkflowRecord,
} from "@cogwork/contracts";
import { useAtom } from "@effect/atom-react";
import * as Atom from "effect/reactivity/Atom";
import { createContext, type ReactNode, use, useId } from "react";

import { type Answers, answersKey, outcomeEdits, transitionAt } from "../features/workflow-edits";
import { useWorkingCopy } from "../features/working-copy-provider";
import { CatalogChoice, type HandOffTarget } from "./workflow-catalog-menu";

export interface OperationOutcomesValue {
  readonly state: { readonly operation: WorkflowOperation };
  readonly meta: {
    readonly entries: ReadonlyArray<WorkflowCatalogEntry>;
    readonly machine: MachineReadiness | null;
    readonly handOffs: ReadonlyArray<HandOffTarget>;
    readonly takenIds: ReadonlyArray<string>;
    readonly problems: ReadonlyArray<WorkflowDiagnostic>;
    readonly workflowDocument: WorkflowDocument;
  };
}

interface OperationOutcomesContextValue extends OperationOutcomesValue {
  readonly state: OperationOutcomesValue["state"] & { readonly justPicked: string | null };
  readonly actions: {
    readonly pick: (when: Answers, choice: CatalogChoice) => void;
  };
}

const OperationOutcomesContext = createContext<OperationOutcomesContextValue | null>(null);

export const useOperationOutcomes = () => {
  const value = use(OperationOutcomesContext);
  if (!value) throw new Error("OperationOutcomes parts need an OperationOutcomes.Provider");
  return value;
};

export const pickKey = (when: Answers, entry: WorkflowCatalogEntry["key"]) => `${answersKey(when)}|${entry}`;

export const operationIn = (record: WorkflowRecord, operation: WorkflowOperation) =>
  record.workingCopy.operations.find(({ id }) => id === operation.id);

export const questionIn = (
  record: WorkflowRecord,
  operation: WorkflowOperation,
  question: WorkflowQuestion,
) => operationIn(record, operation)?.questions.find(({ id }) => id === question.id);

const justPickedAtom = Atom.family((_instance: string) => Atom.make<string | null>(null));

export function Provider({
  value,
  children,
}: {
  readonly value: OperationOutcomesValue;
  readonly children: ReactNode;
}) {
  const [justPicked, setJustPicked] = useAtom(justPickedAtom(useId()));
  const workingCopy = useWorkingCopy();
  const { operation } = value.state;
  const pick = (when: Answers, choice: CatalogChoice) =>
    CatalogChoice.$match(choice, {
      HandOff: (handOff) =>
        workingCopy.actions.edit(outcomeEdits.handOff(operation, when, handOff.operation)),
      Entry: ({ entry, parameters }) => {
        workingCopy.actions.edit(
          outcomeEdits.addAction(operation, when, { entry: entry.key, parameters }, value.meta.entries),
        );
        setJustPicked(entry.agentInputs.length > 0 ? pickKey(when, entry.key) : null);
      },
    });
  return (
    <OperationOutcomesContext value={{ ...value, state: { ...value.state, justPicked }, actions: { pick } }}>
      {children}
    </OperationOutcomesContext>
  );
}

interface OutcomeContextValue {
  readonly state: {
    readonly when: Answers;
    readonly actions: ReadonlyArray<WorkflowAction>;
    readonly handOff: WorkflowOperation["id"] | null;
  };
  readonly actions: { readonly pick: (choice: CatalogChoice) => void };
}

const OutcomeContext = createContext<OutcomeContextValue | null>(null);

export const useOutcome = () => {
  const value = use(OutcomeContext);
  if (!value) throw new Error("Outcome parts need an Outcome");
  return value;
};

export function Outcome({ when, children }: { readonly when: Answers; readonly children: ReactNode }) {
  const {
    state: { operation },
    actions,
  } = useOperationOutcomes();
  const transition = transitionAt(operation, when);
  return (
    <OutcomeContext
      value={{
        state: { when, actions: transition?.actions ?? [], handOff: transition?.handOff ?? null },
        actions: { pick: (choice) => actions.pick(when, choice) },
      }}
    >
      <div className="group/row flex flex-col gap-0.5 px-3 py-2">{children}</div>
    </OutcomeContext>
  );
}

export const outcomeIsEmpty = (state: OutcomeContextValue["state"]) =>
  state.actions.length === 0 && state.handOff === null;
