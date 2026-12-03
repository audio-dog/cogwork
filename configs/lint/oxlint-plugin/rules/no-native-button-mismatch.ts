import { defineRule, type ESTree } from "@oxlint/plugins";

// Base UI components built on `useButton` compare the tag they render against
// the `nativeButton` prop, and log a console error when the two disagree. The
// trap is the default: `nativeButton` is true on most of them, so
// `render={<Link />}` or `render={<a />}` quietly drops native button semantics
// (form submission, Enter and Space activation).
//
// The defaults table mirrors the per-component defaults in `@base-ui/react`.
// Re-derive it after a Base UI upgrade with:
//   grep -rn "nativeButton = " packages/ui/node_modules/@base-ui/react --include="*.mjs"
// It holds the local `@cogwork/ui` wrapper names and the `*Primitive.*`
// aliases that `packages/ui/src/components` uses.
//
// The rule fires only when the rendered tag is certain: an intrinsic HTML tag,
// or the router `Link`. A capitalized component can render anything, so
// `render={<Button />}` and `render={<SidebarTrigger />}` stay quiet.
//
// State the intent with `nativeButton={...}` to silence the rule. Do not
// suppress it with a comment.

const nativeButtonByDefault = [
  "Button",
  "AlertDialogAction",
  "AlertDialogCancel",
  "AlertDialogTrigger",
  "DialogClose",
  "DialogTrigger",
  "SheetClose",
  "SheetTrigger",
  "PopoverTrigger",
  "DropdownMenuTrigger",
  "MenubarTrigger",
  "CollapsibleTrigger",
  "SelectTrigger",
  "TabsTrigger",
  "Toggle",
  "ToggleGroupItem",
  "AlertDialogPrimitive.Close",
  "AlertDialogPrimitive.Trigger",
  "DialogPrimitive.Close",
  "DialogPrimitive.Trigger",
  "SheetPrimitive.Close",
  "SheetPrimitive.Trigger",
  "PopoverPrimitive.Trigger",
  "MenuPrimitive.Trigger",
  "CollapsiblePrimitive.Trigger",
  "SelectPrimitive.Trigger",
  "TabsPrimitive.Tab",
  "TogglePrimitive",
];

const nonNativeButtonByDefault = [
  "Checkbox",
  "Switch",
  "SelectItem",
  "DropdownMenuItem",
  "DropdownMenuCheckboxItem",
  "DropdownMenuRadioItem",
  "DropdownMenuSubTrigger",
  "ContextMenuItem",
  "ContextMenuCheckboxItem",
  "ContextMenuRadioItem",
  "ContextMenuSubTrigger",
  "MenubarItem",
  "MenubarCheckboxItem",
  "MenubarRadioItem",
  "MenubarSubTrigger",
  "CheckboxPrimitive.Root",
  "SwitchPrimitive.Root",
  "SelectPrimitive.Item",
  "MenuPrimitive.Item",
  "MenuPrimitive.CheckboxItem",
  "MenuPrimitive.RadioItem",
  "MenuPrimitive.SubmenuTrigger",
  "ContextMenuPrimitive.Item",
  "ContextMenuPrimitive.CheckboxItem",
  "ContextMenuPrimitive.RadioItem",
  "ContextMenuPrimitive.SubmenuTrigger",
];

const defaultNativeButton = new Map<string, boolean>([
  ...nativeButtonByDefault.map((name): [string, boolean] => [name, true]),
  ...nonNativeButtonByDefault.map((name): [string, boolean] => [name, false]),
]);

const jsxFilePattern = /\.tsx$/;
const certainTagPattern = /^(?:[a-z][a-z0-9]*|Link)$/;

const findAttribute = (element: ESTree.JSXOpeningElement, name: string) =>
  element.attributes.find(
    (attribute): attribute is ESTree.JSXAttribute =>
      attribute.type === "JSXAttribute" && attribute.name.name === name,
  );

const booleanLiterals = new Map<ESTree.Literal["value"], boolean>([
  [true, true],
  [false, false],
]);

const literalBoolean = (value: ESTree.JSXAttributeValue) =>
  value.type === "JSXExpressionContainer" && value.expression.type === "Literal"
    ? booleanLiterals.get(value.expression.value)
    : undefined;

const declaredNativeButton = (element: ESTree.JSXOpeningElement, fallback: boolean) => {
  const declared = findAttribute(element, "nativeButton");
  if (declared === undefined) {
    return fallback;
  }
  return declared.value === null ? true : literalBoolean(declared.value);
};

const renderedElement = (element: ESTree.JSXOpeningElement) => {
  const value = findAttribute(element, "render")?.value;
  const rendered = value?.type === "JSXExpressionContainer" ? value.expression : undefined;
  return rendered?.type === "JSXElement" ? rendered : undefined;
};

export default defineRule({
  meta: {
    type: "problem",
    messages: {
      nativeButtonTrue:
        "Rule: the render prop of a Base UI button must agree with nativeButton. Why: <{{tag}}> has nativeButton true, so a <{{rendered}}> removes native button semantics (form submission, Enter and Space activation) and Base UI logs a console error. Fix: render a real <button>, or keep <{{rendered}}> and add nativeButton={false}.",
      nativeButtonFalse:
        "Rule: the render prop of a Base UI button must agree with nativeButton. Why: <{{tag}}> has nativeButton false, so a <button> keeps native behavior while Base UI also applies its own role and aria-disabled attributes, and Base UI logs a console error. Fix: render a non-button element (div, span, a, label), or add nativeButton if the <button> is deliberate.",
    },
  },
  create(context) {
    if (!jsxFilePattern.test(context.filename)) {
      return {};
    }
    const { sourceCode } = context;

    return {
      JSXElement(element) {
        const opening = element.openingElement;
        const tag = sourceCode.getText(opening.name);
        const fallback = defaultNativeButton.get(tag);
        const renderedNode = renderedElement(opening);
        if (fallback === undefined || renderedNode === undefined) {
          return;
        }
        const rendered = sourceCode.getText(renderedNode.openingElement.name);
        if (!certainTagPattern.test(rendered)) {
          return;
        }
        const nativeButton = declaredNativeButton(opening, fallback);
        const agrees = nativeButton === undefined || nativeButton === (rendered === "button");
        if (agrees) {
          return;
        }
        context.report({
          node: element,
          messageId: nativeButton ? "nativeButtonTrue" : "nativeButtonFalse",
          data: { tag, rendered },
        });
      },
    };
  },
});
