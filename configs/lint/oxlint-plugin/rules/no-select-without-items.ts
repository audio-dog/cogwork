import { defineRule, type ESTree } from "@oxlint/plugins";

// A Base UI `Select.Value` renders the raw `value`, not the `SelectItem`
// children, unless the root has `items` to look the label up in. The closed
// trigger then disagrees with the open list ("github" against "GitHub Issues").
// A `SelectValue` with a children function formats the value itself, so only a
// childless `SelectValue` needs `items`.

const jsxFilePattern = /\.tsx$/;
const selectRootNames = new Set(["Select", "SelectPrimitive.Root"]);

const ancestors = (node: ESTree.Node): ESTree.Node[] =>
  node.parent === null ? [] : [node.parent, ...ancestors(node.parent)];

export default defineRule({
  meta: {
    type: "problem",
    messages: {
      selectWithoutItems:
        "Rule: a Base UI Select needs an items prop for its SelectValue. Why: SelectValue renders the raw value, not the SelectItem label, so the closed trigger shows a different text than the open list. Fix: pass items={[{ value, label }]} to <{{tag}}>, or give SelectValue a children function that renders the label.",
    },
  },
  create(context) {
    if (!jsxFilePattern.test(context.filename)) {
      return {};
    }
    const { sourceCode } = context;
    const elementName = (element: ESTree.JSXElement) => sourceCode.getText(element.openingElement.name);
    const hasItems = (element: ESTree.JSXElement) =>
      element.openingElement.attributes.some(
        (attribute) =>
          attribute.type === "JSXAttribute" &&
          attribute.name.name === "items" &&
          attribute.value?.type === "JSXExpressionContainer",
      );
    const reported = new Set<ESTree.JSXElement>();
    const needsReport = (node: ESTree.Node): node is ESTree.JSXElement =>
      node.type === "JSXElement" &&
      selectRootNames.has(elementName(node)) &&
      !hasItems(node) &&
      !reported.has(node);

    return {
      JSXElement(element) {
        if (!element.openingElement.selfClosing || elementName(element) !== "SelectValue") {
          return;
        }
        ancestors(element)
          .filter(needsReport)
          .forEach((select) => {
            reported.add(select);
            context.report({
              node: select,
              messageId: "selectWithoutItems",
              data: { tag: elementName(select) },
            });
          });
      },
    };
  },
});
