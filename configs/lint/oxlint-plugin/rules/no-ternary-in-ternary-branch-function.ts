import { defineRule, type ESTree } from "@oxlint/plugins";

import { ancestors } from "../ancestors.ts";

const functionTypes = new Set(["ArrowFunctionExpression", "FunctionExpression", "FunctionDeclaration"]);

const isBranchOf = (child: ESTree.Node, parent: ESTree.Node | undefined) =>
  parent?.type === "ConditionalExpression" && (parent.consequent === child || parent.alternate === child);

const isFunction = (node: ESTree.Node) => functionTypes.has(node.type);

const isInFunctionInTernaryBranch = (conditional: ESTree.ConditionalExpression) => {
  const path = [conditional, ...ancestors(conditional)];
  const functionIndex = path.findIndex(isFunction);
  return (
    functionIndex >= 0 &&
    path.some((node, index) => index >= functionIndex && isBranchOf(node, path[index + 1]))
  );
};

export default defineRule({
  meta: {
    type: "problem",
    messages: {
      ternaryInTernaryBranchFunction:
        "Rule: do not put a ternary inside a function that is a branch of another ternary. Why: the inner condition is still nested in the outer one (CODING_STANDARDS.md, Control flow), and the function only hides it from eslint/no-nested-ternary. Fix: move the inner function out of the ternary into a const with a name, and use that name in the branch.",
    },
  },
  create(context) {
    return {
      ConditionalExpression(conditional) {
        if (isInFunctionInTernaryBranch(conditional)) {
          context.report({ node: conditional, messageId: "ternaryInTernaryBranchFunction" });
        }
      },
    };
  },
});
