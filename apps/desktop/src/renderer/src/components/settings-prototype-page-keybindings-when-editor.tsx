// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@cogwork/ui/components/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "@cogwork/ui/components/popover";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cogwork/ui/components/select";
import { Toggle } from "@cogwork/ui/components/toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { useAtom, useAtomInitialValues } from "@effect/atom-react";
import {
  RiAddLine,
  RiAlertLine,
  RiArrowDownSLine,
  RiCloseCircleLine,
  RiSubtractLine,
} from "@remixicon/react";
import * as Atom from "effect/reactivity/Atom";
import { type ReactNode, useId } from "react";

import {
  defaultWhenVariable,
  isKnownWhenVariable,
  whenVariableOptions,
} from "./settings-prototype-page-keybindings-rows";
import {
  type BooleanOperator,
  buildWhenExpressionGroup,
  conditionParts,
  flattenWhenChildren,
  type KeybindingWhenNode,
  parseWhenExpressionDraft,
  setConditionIdentifier,
  setConditionNegated,
  whenAstToExpression,
  whenIdentifiers,
  whenNodeRemoveLabel,
} from "./settings-prototype-page-keybindings-when";

const defaultWhenCondition = (): KeybindingWhenNode => ({ type: "identifier", name: defaultWhenVariable });

const defaultWhenGroup = (operator: BooleanOperator): KeybindingWhenNode => ({
  type: operator,
  left: defaultWhenCondition(),
  right: { type: "not", node: defaultWhenCondition() },
});

const unknownWhenVariables = (node: KeybindingWhenNode | undefined) =>
  [...new Set(whenIdentifiers(node))].filter((identifier) => !isKnownWhenVariable(identifier)).toSorted();

export function WarningTooltipIcon({
  label,
  focusable = true,
  className,
  children,
}: {
  label: string;
  focusable?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        tabIndex={focusable ? 0 : undefined}
        render={
          <span
            aria-label={label}
            className={cn(
              "inline-flex size-5 shrink-0 items-center justify-center rounded-sm text-warning transition-colors outline-none hover:bg-warning/10 focus-visible:ring-3 focus-visible:ring-warning/25 focus-visible:ring-inset",
              className,
            )}
          />
        }
      >
        <RiAlertLine className="size-3.5" />
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-72">
        {children}
      </TooltipContent>
    </Tooltip>
  );
}

function UnknownWhenVariableWarning({
  identifiers,
  focusable = true,
}: {
  identifiers: ReadonlyArray<string>;
  focusable?: boolean;
}) {
  const label =
    identifiers.length === 1
      ? `Unknown condition: ${identifiers[0]}`
      : `Unknown conditions: ${identifiers.join(", ")}`;
  return (
    <WarningTooltipIcon label={label} focusable={focusable} className="size-4.5">
      Cogwork does not recognize this condition yet. It can still be saved, but it may not match unless the
      runtime provides it.
    </WarningTooltipIcon>
  );
}

function WhenVariableSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const isKnown = whenVariableOptions.includes(value);
  const options = isKnown ? whenVariableOptions : [value, ...whenVariableOptions];
  return (
    <Select
      items={options.map((option) => ({ value: option, label: option }))}
      value={value}
      onValueChange={(next) => {
        if (next) onChange(next);
      }}
    >
      <SelectTrigger size="sm" className="min-w-0 flex-1">
        <SelectValue placeholder="Condition" />
        {isKnownWhenVariable(value) ? null : (
          <UnknownWhenVariableWarning identifiers={[value]} focusable={false} />
        )}
      </SelectTrigger>
      <SelectContent
        alignItemWithTrigger={false}
        align="start"
        className="max-h-72 w-auto min-w-(--anchor-width)"
      >
        <SelectGroup>
          {options.map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

function WhenExpressionRemoveButton({
  label,
  className,
  onRemove,
}: {
  label: string;
  className?: string;
  onRemove: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        delay={200}
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={className}
            aria-label={label}
            onClick={onRemove}
          />
        }
      >
        <RiSubtractLine aria-hidden />
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
}

function AddConditionButtons({
  primary = false,
  disabled = false,
  onAddCondition,
  onAddGroup,
}: {
  primary?: boolean;
  disabled?: boolean;
  onAddCondition: () => void;
  onAddGroup: () => void;
}) {
  return (
    <>
      <Button
        type="button"
        variant={primary ? "default" : "outline"}
        size="sm"
        disabled={disabled}
        onClick={onAddCondition}
      >
        <RiAddLine data-icon="inline-start" />
        Condition
      </Button>
      <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={onAddGroup}>
        <RiAddLine data-icon="inline-start" />
        Group
      </Button>
    </>
  );
}

interface NodeEditorProps {
  readonly node: KeybindingWhenNode;
  readonly depth?: number;
  readonly onChange: (node: KeybindingWhenNode) => void;
  readonly onRemove?: () => void;
}

function NotToggle({
  pressed,
  label,
  onPressedChange,
}: {
  pressed: boolean;
  label: string;
  onPressedChange: (pressed: boolean) => void;
}) {
  return (
    <Toggle
      pressed={pressed}
      onPressedChange={onPressedChange}
      aria-label={label}
      variant="outline"
      size="sm"
      className="min-w-10"
    >
      Not
    </Toggle>
  );
}

function ConditionEditor({
  node,
  condition,
  depth = 0,
  onChange,
  onRemove,
}: NodeEditorProps & { readonly condition: NonNullable<ReturnType<typeof conditionParts>> }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-border/70 bg-background/60 px-2 py-2">
      <NotToggle
        pressed={condition.negated}
        label={`Negate ${condition.identifier}`}
        onPressedChange={(pressed) => onChange(setConditionNegated(node, pressed))}
      />
      <WhenVariableSelect
        value={condition.identifier}
        onChange={(value) => onChange(setConditionIdentifier(node, value))}
      />
      {onRemove ? (
        <WhenExpressionRemoveButton label={whenNodeRemoveLabel(node, depth)} onRemove={onRemove} />
      ) : null}
    </div>
  );
}

function TreeLines({ depth }: { depth: number }) {
  const lineClass = depth === 0 ? "bg-border" : "bg-border/70";
  return (
    <>
      <span className={cn("absolute top-0 bottom-0 left-1.5 w-px", lineClass)} aria-hidden />
      <span className={cn("absolute top-4 left-1.5 h-px w-2.5", lineClass)} aria-hidden />
    </>
  );
}

function NegatedGroupEditor({
  node,
  depth = 0,
  onChange,
  onRemove,
}: NodeEditorProps & { readonly node: Extract<KeybindingWhenNode, { readonly type: "not" }> }) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-lg border border-border/70 bg-muted/20 p-2",
        depth > 0 && "border-border/50 bg-background/50",
      )}
    >
      <div className="flex items-center gap-2">
        <NotToggle
          pressed
          label="Negate group"
          onPressedChange={(pressed) => onChange(pressed ? node : node.node)}
        />
        {onRemove ? (
          <WhenExpressionRemoveButton
            label={whenNodeRemoveLabel(node, depth)}
            className="ml-auto"
            onRemove={onRemove}
          />
        ) : null}
      </div>
      <div className="relative pl-4">
        <TreeLines depth={1} />
        <WhenExpressionNodeEditor
          node={node.node}
          depth={depth + 1}
          onChange={(next) => onChange({ type: "not", node: next })}
        />
      </div>
    </div>
  );
}

const operatorItems = [
  { value: "and", label: "and" },
  { value: "or", label: "or" },
] as const;

function GroupEditor({ node, depth = 0, onChange, onRemove }: NodeEditorProps) {
  const operator: BooleanOperator = node.type === "or" ? "or" : "and";
  const children = flattenWhenChildren(node, operator);
  const expressions = children.map((child) => `${child.type}-${whenAstToExpression(child)}`);
  const childKeys = expressions.map(
    (expression, index) =>
      `${expression}-${expressions.slice(0, index).filter((other) => other === expression).length}`,
  );
  const changeTo = (nextChildren: ReadonlyArray<KeybindingWhenNode>, nextOperator = operator) =>
    onChange(buildWhenExpressionGroup(nextChildren, nextOperator) ?? defaultWhenCondition());
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-lg border border-border/60 bg-muted/10 p-2",
        depth > 0 && "border-border/70 bg-background/55",
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Select
          items={operatorItems}
          value={operator}
          onValueChange={(value) => {
            if (value === "and" || value === "or") changeTo(children, value);
          }}
        >
          <SelectTrigger size="sm" className="w-24">
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false} align="start">
            <SelectGroup>
              {operatorItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <AddConditionButtons
          onAddCondition={() => changeTo([...children, defaultWhenCondition()])}
          onAddGroup={() => changeTo([...children, defaultWhenGroup(operator === "and" ? "or" : "and")])}
        />
        {onRemove ? (
          <WhenExpressionRemoveButton
            label={whenNodeRemoveLabel(node, depth)}
            className="ml-auto"
            onRemove={onRemove}
          />
        ) : null}
      </div>
      <div className="flex flex-col gap-2">
        {children.map((child, index) => (
          <div key={childKeys[index]} className="relative pl-4">
            <TreeLines depth={depth} />
            <WhenExpressionNodeEditor
              node={child}
              depth={depth + 1}
              onChange={(next) => changeTo(children.with(index, next))}
              onRemove={() => changeTo(children.toSpliced(index, 1))}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function WhenExpressionNodeEditor(props: NodeEditorProps) {
  const condition = conditionParts(props.node);
  if (condition) return <ConditionEditor {...props} condition={condition} />;
  if (props.node.type === "not") return <NegatedGroupEditor {...props} node={props.node} />;
  return <GroupEditor {...props} />;
}

const expressionDraftAtom = Atom.family((_instance: string) => Atom.make(""));

function WhenExpressionBuilder({
  value,
  onChange,
  onValidityChange,
}: {
  value: KeybindingWhenNode | undefined;
  onChange: (value: KeybindingWhenNode | undefined) => void;
  onValidityChange: (valid: boolean) => void;
}) {
  const instance = useId();
  useAtomInitialValues([[expressionDraftAtom(instance), whenAstToExpression(value)]]);
  const [expressionDraft, setExpressionDraft] = useAtom(expressionDraftAtom(instance));
  const parseResult = parseWhenExpressionDraft(expressionDraft);
  const parseError = parseResult.ok ? null : parseResult.message;
  const hasParseError = parseError !== null;
  const unknownIdentifiers = parseResult.ok ? unknownWhenVariables(parseResult.value) : [];

  const updateExpressionDraft = (nextExpression: string) => {
    setExpressionDraft(nextExpression);
    const nextResult = parseWhenExpressionDraft(nextExpression);
    onValidityChange(nextResult.ok);
    if (nextResult.ok) onChange(nextResult.value);
  };
  const updateExpressionValue = (nextValue: KeybindingWhenNode | undefined) => {
    setExpressionDraft(whenAstToExpression(nextValue));
    onValidityChange(true);
    onChange(nextValue);
  };
  const addToRoot = (added: KeybindingWhenNode) =>
    updateExpressionValue(value ? { type: "and", left: value, right: added } : added);
  const addRootCondition = () => addToRoot(defaultWhenCondition());
  const addRootGroup = () => addToRoot(defaultWhenGroup("or"));

  return (
    <div className="flex w-[min(34rem,calc(100vw-2rem))] flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-medium text-foreground">When</div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <AddConditionButtons
            disabled={hasParseError}
            onAddCondition={addRootCondition}
            onAddGroup={addRootGroup}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <InputGroup className="h-7">
          <InputGroupInput
            value={expressionDraft}
            onChange={(event) => updateExpressionDraft(event.currentTarget.value)}
            placeholder="Always"
            aria-invalid={hasParseError}
            aria-label="When expression"
            className="h-7 font-mono text-xs md:text-xs"
          />
          {unknownIdentifiers.length > 0 ? (
            <InputGroupAddon align="inline-end">
              <UnknownWhenVariableWarning identifiers={unknownIdentifiers} />
            </InputGroupAddon>
          ) : null}
        </InputGroup>
        {parseError ? (
          <div className="flex items-center gap-1.5 text-[0.6875rem] text-destructive">
            <RiCloseCircleLine className="size-3.5" />
            {parseError}
          </div>
        ) : null}
      </div>

      <div className="relative">
        <div inert={hasParseError}>
          {value ? (
            <WhenExpressionNodeEditor
              node={value}
              onChange={updateExpressionValue}
              onRemove={() => updateExpressionValue(undefined)}
            />
          ) : (
            <div className="rounded-md border border-dashed border-border/80 bg-muted/15 p-3">
              <div className="flex flex-wrap gap-2">
                <AddConditionButtons primary onAddCondition={addRootCondition} onAddGroup={addRootGroup} />
              </div>
            </div>
          )}
        </div>
        {parseError ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg border border-destructive/30 bg-background/75 p-4 text-center text-xs text-destructive backdrop-blur-xs">
            Fix the expression above to continue editing visually.
          </div>
        ) : null}
      </div>
    </div>
  );
}

const openCountAtom = Atom.family((_instance: string) => Atom.make(0));

export function WhenClauseControl({
  editLabel,
  expression,
  value,
  onChange,
  onValidityChange,
}: {
  editLabel: string;
  expression: string;
  value: KeybindingWhenNode | undefined;
  onChange: (value: KeybindingWhenNode | undefined) => void;
  onValidityChange: (valid: boolean) => void;
}) {
  const [openCount, setOpenCount] = useAtom(openCountAtom(useId()));
  const handleOpenChange = (open: boolean) => {
    if (open) setOpenCount((count) => count + 1);
    else onValidityChange(true);
  };
  return (
    <Popover onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="xs"
            className={cn("min-w-0 shrink", !expression && "text-muted-foreground")}
          />
        }
        aria-label={editLabel}
      >
        <span className="truncate font-mono">{expression || "Always"}</span>
        <RiArrowDownSLine data-icon="inline-end" className="opacity-60" />
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={6} className="w-auto">
        <WhenExpressionBuilder
          key={openCount}
          value={value}
          onChange={onChange}
          onValidityChange={onValidityChange}
        />
      </PopoverContent>
    </Popover>
  );
}
