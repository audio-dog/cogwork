import { keyOf, parseWorkItemReference, WorkItemId, type WorkspaceId } from "@cogwork/contracts";
import { Button } from "@cogwork/ui/components/button";
import { Field, FieldError, FieldLabel } from "@cogwork/ui/components/field";
import { Input } from "@cogwork/ui/components/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cogwork/ui/components/select";
import { useAtom, useAtomValue } from "@effect/atom-react";
import * as Atom from "effect/reactivity/Atom";
import * as Result from "effect/Result";
import { type FormEvent, useId } from "react";

import { BoardResult, useBoard } from "../features/activity-session";
import { registeredWorkspaceOptions } from "../features/feed";
import { workspaceFilterAtom } from "../store/chrome";
import { useRightPanelStore } from "../store/right-panel";

const referenceAtom = Atom.family((_instance: string) => Atom.make(""));
const chosenWorkspaceAtom = Atom.family((_instance: string) => Atom.make<WorkspaceId | null>(null));
const referenceErrorAtom = Atom.family((_instance: string) => Atom.make<string | null>(null));

export function OpenItemField() {
  const result = useBoard();
  const filter = useAtomValue(workspaceFilterAtom);
  const openItem = useRightPanelStore((state) => state.openItem);
  const instance = useId();
  const [reference, setReference] = useAtom(referenceAtom(instance));
  const [chosen, setChosen] = useAtom(chosenWorkspaceAtom(instance));
  const [error, setError] = useAtom(referenceErrorAtom(instance));
  const options = BoardResult.$is("Success")(result) ? registeredWorkspaceOptions(result.board) : [];
  const workspace = options.find(({ id }) => id === (chosen ?? filter))?.id ?? options[0]?.id;

  const submit = (event: FormEvent, workspace: WorkspaceId) => {
    event.preventDefault();
    const parsed = parseWorkItemReference(workspace, reference);
    if (Result.isFailure(parsed)) return setError(parsed.failure);
    setError(null);
    setReference("");
    openItem(workspace, WorkItemId.make(keyOf(parsed.success)));
  };

  return workspace !== undefined ? (
    <form
      onSubmit={(event) => submit(event, workspace)}
      className="flex shrink-0 flex-col gap-1 border-b px-6 py-3"
    >
      <Field orientation="horizontal" data-invalid={error !== null}>
        <FieldLabel htmlFor="open-item-reference" className="sr-only">
          Open item
        </FieldLabel>
        <Input
          id="open-item-reference"
          className="h-8 max-w-72"
          placeholder="#1048, AUD-1, or a GitHub or Linear URL"
          value={reference}
          aria-invalid={error !== null}
          aria-describedby="open-item-error"
          onChange={(event) => {
            setReference(event.target.value);
            setError(null);
          }}
        />
        <Select
          items={options.map(({ id, label }) => ({ value: id, label }))}
          value={workspace}
          onValueChange={(next) => setChosen(next)}
        >
          <SelectTrigger size="sm" className="w-44" aria-label="Workspace">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {options.map(({ id, label }) => (
                <SelectItem key={id} value={id}>
                  {label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Button type="submit" size="sm" variant="outline">
          Open item
        </Button>
      </Field>
      <FieldError id="open-item-error">{error}</FieldError>
    </form>
  ) : null;
}
