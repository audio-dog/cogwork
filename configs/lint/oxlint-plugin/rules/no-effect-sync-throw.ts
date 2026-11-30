import { defineRule, type ESTree } from "@oxlint/plugins";

import { ancestors } from "../ancestors.ts";

const isEffectSync = (node: ESTree.Node): node is ESTree.CallExpression =>
  node.type === "CallExpression" &&
  node.callee.type === "MemberExpression" &&
  !node.callee.computed &&
  node.callee.object.type === "Identifier" &&
  node.callee.object.name === "Effect" &&
  node.callee.property.type === "Identifier" &&
  node.callee.property.name === "sync";

export default defineRule({
  meta: {
    type: "problem",
    messages: {
      syncThrow:
        "Rule: do not throw inside Effect.sync. Why: Effect.sync is documented as not throwing, so a thrown value becomes a defect rather than a typed failure and escapes the error channel. Fix: use Effect.try with a catch that builds a typed error, or return Effect.fail for an expected failure.",
    },
  },
  create(context) {
    const reported = new Set<ESTree.CallExpression>();
    return {
      ThrowStatement(statement) {
        ancestors(statement)
          .filter(isEffectSync)
          .filter((call) => !reported.has(call))
          .forEach((call) => {
            reported.add(call);
            context.report({ node: call, messageId: "syncThrow" });
          });
      },
    };
  },
});
