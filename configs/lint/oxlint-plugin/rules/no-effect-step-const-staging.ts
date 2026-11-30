import { defineRule, type ESTree } from "@oxlint/plugins";

import { ancestors } from "../ancestors.ts";

const isEffectCall = (node: ESTree.Node | null): node is ESTree.CallExpression =>
  node?.type === "CallExpression" &&
  node.typeArguments == null &&
  node.callee.type === "MemberExpression" &&
  !node.callee.computed &&
  node.callee.object.type === "Identifier" &&
  node.callee.object.name === "Effect";

const isPipeCall = (node: ESTree.Node | null) =>
  node?.type === "CallExpression" &&
  ((node.callee.type === "Identifier" && node.callee.name === "pipe") ||
    (node.callee.type === "MemberExpression" &&
      !node.callee.computed &&
      node.callee.property.type === "Identifier" &&
      node.callee.property.name === "pipe"));

const isStagingDeclaration = (node: ESTree.Node) =>
  node.type === "VariableDeclaration" &&
  node.kind === "const" &&
  node.parent.type !== "ExportNamedDeclaration";

const stagesEffect =
  (call: ESTree.CallExpression) =>
  (node: ESTree.Node): node is ESTree.VariableDeclarator =>
    node.type === "VariableDeclarator" &&
    node.id.typeAnnotation == null &&
    (node.init === call || isPipeCall(node.init)) &&
    isStagingDeclaration(node.parent);

export default defineRule({
  meta: {
    type: "problem",
    messages: {
      effectStepConstStaging:
        "Rule: avoid Effect-step const staging. Why this is wrong: this const stores an intermediate Effect step, then later code has to chase names to reconstruct validation, decision, control flow, and the final Effect. Safe remediation: do not move the step into another helper or wrapper. Inline the step into one visible Effect pipeline at the operation that performs the work; use pipe/flatMap/andThen/tap to keep sequencing continuous. Bind a local only for a final domain-shaped value with an explicit domain type, not for staged Effect inputs.",
    },
  },
  create(context) {
    const reported = new Set<ESTree.Node>();
    return {
      CallExpression(call) {
        if (!isEffectCall(call)) {
          return;
        }
        ancestors(call)
          .filter(stagesEffect(call))
          .map((declarator) => declarator.parent)
          .filter((declaration) => !reported.has(declaration))
          .forEach((declaration) => {
            reported.add(declaration);
            context.report({ node: declaration, messageId: "effectStepConstStaging" });
          });
      },
    };
  },
});
