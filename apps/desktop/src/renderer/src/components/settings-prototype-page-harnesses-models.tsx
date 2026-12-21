// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { Input } from "@cogwork/ui/components/input";
import { Switch } from "@cogwork/ui/components/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { useAtom, useAtomInitialValues } from "@effect/atom-react";
import {
  RiAddLine,
  RiArrowDownLine,
  RiArrowUpLine,
  RiCloseLine,
  RiPencilLine,
  RiStarFill,
  RiStarLine,
} from "@remixicon/react";
import * as Atom from "effect/reactivity/Atom";
import { type ComponentType, type ReactNode, useId } from "react";

import type { CustomModel, HarnessAccount } from "./settings-prototype-page-harnesses-accounts";
import { harnessOf } from "./settings-prototype-page-harnesses-data";
import { useHarnessAccounts } from "./settings-prototype-page-harnesses-state";

const filterThreshold = 8;
const maxSlugLength = 256;

type ModelGroup = "favorite" | "visible" | "hidden";

interface ListedModel {
  readonly slug: string;
  readonly name: string;
  readonly capabilities: ReadonlyArray<string>;
  readonly isCustom: boolean;
  readonly group: ModelGroup;
}

const groupOrder: ReadonlyArray<ModelGroup> = ["favorite", "visible", "hidden"];

const groupRules: ReadonlyArray<{
  readonly group: ModelGroup;
  readonly applies: (account: HarnessAccount, slug: string, isCustom: boolean) => boolean;
}> = [
  { group: "hidden", applies: (account, slug, isCustom) => !isCustom && account.hiddenModels.includes(slug) },
  { group: "favorite", applies: (account, slug) => account.favoriteModels.includes(slug) },
  { group: "visible", applies: () => true },
];

function listedModels(account: HarnessAccount): ReadonlyArray<ListedModel> {
  const builtIn = harnessOf(account.harness).models.map((model) => ({ ...model, isCustom: false }));
  const custom = account.customModels.map((model) => ({ ...model, capabilities: [], isCustom: true }));
  const all = [...builtIn, ...custom];
  const rank = (slug: string, index: number) => {
    const placed = account.modelOrder.indexOf(slug);
    return placed === -1 ? account.modelOrder.length + index : placed;
  };
  const ordered = all
    .map((model, index) => ({ model, rank: rank(model.slug, index) }))
    .toSorted((left, right) => left.rank - right.rank)
    .map(({ model }) => ({
      ...model,
      group: groupRules.find((rule) => rule.applies(account, model.slug, model.isCustom))?.group ?? "visible",
    }));
  return groupOrder.flatMap((group) => ordered.filter((model) => model.group === group));
}

const toggled = (items: ReadonlyArray<string>, item: string) =>
  items.includes(item) ? items.filter((candidate) => candidate !== item) : [...items, item];

function movedOrder(models: ReadonlyArray<ListedModel>, slug: string, direction: -1 | 1) {
  const slugs = models.map((model) => model.slug);
  const from = slugs.indexOf(slug);
  const neighbour = slugs[from + direction];
  if (neighbour === undefined) return slugs;
  return slugs.with(from, neighbour).with(from + direction, slug);
}

const countLabel = (count: number, one: string, other: string) => `${count} ${count === 1 ? one : other}`;

function IconAction({
  label,
  tooltip,
  disabled,
  onClick,
  children,
}: {
  label: string;
  tooltip: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="icon-xs"
            variant="ghost"
            className="size-5 text-muted-foreground"
            disabled={disabled}
            aria-label={label}
            onClick={onClick}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side="top">{tooltip}</TooltipContent>
    </Tooltip>
  );
}

const pickerTooltips: Readonly<Record<ModelGroup, string>> = {
  favorite: "Shown in picker",
  visible: "Shown in picker",
  hidden: "Hidden from picker",
};

function ModelRow({
  account,
  model,
  models,
  isFiltering,
  onToggleEdit,
}: {
  account: HarnessAccount;
  model: ListedModel;
  models: ReadonlyArray<ListedModel>;
  isFiltering: boolean;
  onToggleEdit: () => void;
}) {
  const { actions } = useHarnessAccounts();
  const isHidden = model.group === "hidden";
  const isFavorite = account.favoriteModels.includes(model.slug);
  const groupSlugs = models
    .filter((candidate) => candidate.group === model.group)
    .map((candidate) => candidate.slug);
  const position = groupSlugs.indexOf(model.slug);
  const Star: ComponentType<{ className?: string }> = isFavorite ? RiStarFill : RiStarLine;
  const move = (direction: -1 | 1) =>
    actions.patch(account.id, { modelOrder: movedOrder(models, model.slug, direction) });
  return (
    <div
      className={cn(
        "grid h-7 grid-cols-[1.5rem_minmax(0,1fr)_auto_minmax(5.5rem,auto)_auto] items-center gap-2 rounded-md px-2 transition-colors hover:bg-muted/30",
        isHidden && "opacity-50",
      )}
    >
      <IconAction
        label={isFavorite ? `Remove ${model.name} from favorites` : `Add ${model.name} to favorites`}
        tooltip={isFavorite ? "Remove from favorites" : "Add to favorites"}
        onClick={() =>
          actions.patch(account.id, { favoriteModels: toggled(account.favoriteModels, model.slug) })
        }
      >
        <Star className={cn("size-3", isFavorite && "text-warning")} />
      </IconAction>
      <span className="flex min-w-0 items-baseline gap-2">
        <span
          className={cn(
            "max-w-full shrink-0 truncate text-xs",
            isHidden ? "text-muted-foreground" : "text-foreground/90",
          )}
        >
          {model.name}
        </span>
        {model.name === model.slug ? null : (
          <code className="truncate font-mono text-[0.6875rem] text-muted-foreground/70">{model.slug}</code>
        )}
        {model.isCustom ? (
          <span className="shrink-0 text-[0.6875rem] text-muted-foreground/70">custom</span>
        ) : null}
      </span>
      <span className="hidden text-[0.6875rem] text-muted-foreground/70 sm:inline">
        {model.capabilities.join(" · ")}
      </span>
      <span className="flex shrink-0 items-center justify-end gap-0.5">
        {isHidden || isFiltering ? null : (
          <>
            <IconAction
              label={`Move ${model.name} up`}
              tooltip="Move up"
              disabled={position === 0}
              onClick={() => move(-1)}
            >
              <RiArrowUpLine className="size-3" />
            </IconAction>
            <IconAction
              label={`Move ${model.name} down`}
              tooltip="Move down"
              disabled={position === groupSlugs.length - 1}
              onClick={() => move(1)}
            >
              <RiArrowDownLine className="size-3" />
            </IconAction>
          </>
        )}
        {model.isCustom ? (
          <>
            <IconAction label={`Edit ${model.slug}`} tooltip="Edit name and options" onClick={onToggleEdit}>
              <RiPencilLine className="size-3" />
            </IconAction>
            <IconAction
              label={`Remove ${model.slug}`}
              tooltip="Remove custom model"
              onClick={() =>
                actions.patch(account.id, {
                  customModels: account.customModels.filter((candidate) => candidate.slug !== model.slug),
                })
              }
            >
              <RiCloseLine className="size-3" />
            </IconAction>
          </>
        ) : null}
      </span>
      <Tooltip>
        <TooltipTrigger render={<span className="flex shrink-0 items-center" />}>
          <Switch
            size="sm"
            checked={!isHidden}
            disabled={model.isCustom}
            onCheckedChange={() =>
              actions.patch(account.id, { hiddenModels: toggled(account.hiddenModels, model.slug) })
            }
            aria-label={`Show ${model.name} in the model picker`}
          />
        </TooltipTrigger>
        <TooltipContent side="top">
          {model.isCustom ? "Custom models are always shown in the picker" : pickerTooltips[model.group]}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}

const customModelNameAtom = Atom.family((_instance: string) => Atom.make(""));

function CustomModelNameEditor({
  model,
  onSave,
  onCancel,
}: {
  model: CustomModel;
  onSave: (name: string) => void;
  onCancel: () => void;
}) {
  const inputId = useId();
  useAtomInitialValues([[customModelNameAtom(inputId), model.name === model.slug ? "" : model.name]]);
  const [name, setName] = useAtom(customModelNameAtom(inputId));
  return (
    <div className="mx-2 my-1 grid gap-2 rounded-lg border p-2">
      <label htmlFor={inputId} className="grid gap-1 text-xs">
        Display name
        <Input
          id={inputId}
          className="h-7"
          value={name}
          placeholder={model.slug}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={() => onSave(name.trim() || model.slug)}>
          Save
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

const slugErrors: ReadonlyArray<{
  readonly fails: (slug: string, account: HarnessAccount) => boolean;
  readonly message: string;
}> = [
  { fails: (slug) => slug === "", message: "Enter a model slug." },
  {
    fails: (slug, account) => harnessOf(account.harness).models.some((model) => model.slug === slug),
    message: "That model is already built in.",
  },
  {
    fails: (slug) => slug.length > maxSlugLength,
    message: `Model slugs must be ${maxSlugLength} characters or less.`,
  },
  {
    fails: (slug, account) => account.customModels.some((model) => model.slug === slug),
    message: "That custom model is already saved.",
  },
];

const customSlugInputAtom = Atom.family((_instance: string) => Atom.make(""));
const customSlugErrorAtom = Atom.family((_instance: string) => Atom.make<string | null>(null));

function AddCustomModel({ account, onClose }: { account: HarnessAccount; onClose: () => void }) {
  const { actions } = useHarnessAccounts();
  const instance = useId();
  const [input, setInput] = useAtom(customSlugInputAtom(instance));
  const [error, setError] = useAtom(customSlugErrorAtom(instance));
  const add = () => {
    const slug = input.trim();
    const failure = slugErrors.find((candidate) => candidate.fails(slug, account));
    if (failure) {
      setError(failure.message);
      return;
    }
    actions.patch(account.id, { customModels: [...account.customModels, { slug, name: slug }] });
    onClose();
  };
  const keyHandlers = new Map([
    ["Enter", add],
    ["Escape", onClose],
  ]);
  return (
    <>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <Input
          className="h-7"
          value={input}
          placeholder={harnessOf(account.harness).customModelPlaceholder}
          spellCheck={false}
          onChange={(event) => {
            setInput(event.target.value);
            setError(null);
          }}
          onKeyDown={(event) => {
            const handler = keyHandlers.get(event.key);
            if (!handler) return;
            event.preventDefault();
            event.stopPropagation();
            handler();
          }}
        />
        <div className="flex shrink-0 gap-2">
          <Button size="sm" variant="outline" onClick={add}>
            Add
          </Button>
          <Button size="sm" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
      {error ? <p className="mt-2 text-xs text-destructive">{error}</p> : null}
    </>
  );
}

const renamed = (slug: string, name: string) => (model: CustomModel) =>
  model.slug === slug ? { ...model, name } : model;

const groupLabels: Readonly<Record<ModelGroup, string>> = {
  favorite: "Favorites",
  visible: "All",
  hidden: "Hidden from picker",
};

const modelFilterAtom = Atom.family((_instance: string) => Atom.make(""));
const addingCustomModelAtom = Atom.family((_instance: string) => Atom.make(false));
const editingSlugAtom = Atom.family((_instance: string) => Atom.make<string | null>(null));

export function AccountModels({ account }: { account: HarnessAccount }) {
  const { actions } = useHarnessAccounts();
  const instance = useId();
  const [filter, setFilter] = useAtom(modelFilterAtom(instance));
  const [isAdding, setAdding] = useAtom(addingCustomModelAtom(instance));
  const [editingSlug, setEditingSlug] = useAtom(editingSlugAtom(instance));
  const models = listedModels(account);
  const builtInSlugs = harnessOf(account.harness).models.map((model) => model.slug);
  const query = filter.trim().toLowerCase();
  const shown = models.filter((model) => `${model.name} ${model.slug}`.toLowerCase().includes(query));
  const favoriteCount = models.filter((model) => model.group === "favorite").length;
  const hiddenCount = models.filter((model) => model.group === "hidden").length;
  const allBuiltInHidden = builtInSlugs.every((slug) => account.hiddenModels.includes(slug));
  const showsGroupLabel = (model: ListedModel, index: number) =>
    shown[index - 1]?.group !== model.group && (model.group === "hidden" || favoriteCount > 0);
  const counts = [
    countLabel(models.length, "model", "models"),
    ...(favoriteCount > 0 ? [countLabel(favoriteCount, "favorite", "favorites")] : []),
    ...(hiddenCount > 0 ? [`${hiddenCount} hidden`] : []),
  ];
  return (
    <div className="px-3 py-3 sm:px-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {models.length >= filterThreshold ? (
          <Input
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Escape" || !filter) return;
              event.stopPropagation();
              setFilter("");
            }}
            placeholder="Filter models"
            className="h-7 w-56 max-w-full"
            spellCheck={false}
            aria-label="Filter models"
          />
        ) : null}
        <div className="flex items-center gap-2">
          <Button
            size="xs"
            variant="ghost"
            className="text-muted-foreground"
            onClick={() => actions.patch(account.id, { hiddenModels: allBuiltInHidden ? [] : builtInSlugs })}
          >
            {allBuiltInHidden ? "Enable all" : "Disable all"}
          </Button>
          <span className="text-xs text-muted-foreground">{counts.join(" · ")}</span>
        </div>
        {isAdding ? null : (
          <Button
            size="xs"
            variant="ghost"
            className="-me-2 ml-auto text-muted-foreground"
            onClick={() => setAdding(true)}
          >
            <RiAddLine className="size-3" />
            Add custom model
          </Button>
        )}
      </div>
      <div className="-mx-2 mt-2 max-h-64 overflow-y-auto">
        {shown.length === 0 ? (
          <p className="px-2 py-2 text-xs text-muted-foreground">
            {query ? "No models match." : "No models reported for this account yet."}
          </p>
        ) : null}
        {shown.map((model, index) => (
          <div key={model.slug}>
            {showsGroupLabel(model, index) ? (
              <div
                className={cn(
                  "px-2 pb-1.5 text-[0.6875rem] text-muted-foreground",
                  index === 0 ? "pt-1" : "pt-5",
                )}
              >
                {groupLabels[model.group]}
              </div>
            ) : null}
            <ModelRow
              account={account}
              model={model}
              models={models}
              isFiltering={query !== ""}
              onToggleEdit={() => setEditingSlug(editingSlug === model.slug ? null : model.slug)}
            />
            {model.isCustom && editingSlug === model.slug ? (
              <CustomModelNameEditor
                model={model}
                onCancel={() => setEditingSlug(null)}
                onSave={(name) => {
                  actions.patch(account.id, {
                    customModels: account.customModels.map(renamed(model.slug, name)),
                  });
                  setEditingSlug(null);
                }}
              />
            ) : null}
          </div>
        ))}
      </div>
      {isAdding ? <AddCustomModel account={account} onClose={() => setAdding(false)} /> : null}
    </div>
  );
}
