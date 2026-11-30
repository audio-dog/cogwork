import { defineRule, type ESTree } from "@oxlint/plugins";

const effectMethod = (node: ESTree.Node) =>
  node.type === "MemberExpression" &&
  !node.computed &&
  node.object.type === "Identifier" &&
  node.object.name === "Effect" &&
  node.property.type === "Identifier"
    ? node.property.name
    : undefined;

const isEffectCall = (node: ESTree.Node) =>
  node.type === "CallExpression" && effectMethod(node.callee) !== undefined;

const isPipedEffectCall = (node: ESTree.Node) =>
  node.type === "CallExpression" &&
  node.callee.type === "MemberExpression" &&
  !node.callee.computed &&
  node.callee.property.type === "Identifier" &&
  node.callee.property.name === "pipe" &&
  isEffectCall(node.callee.object);

export default defineRule({
  meta: {
    type: "problem",
    messages: {
      syncEffect:
        "Rule: do not return an Effect from Effect.sync. Why: the result is Effect<Effect<...>>, so the inner Effect is constructed and never run — a silent no-op. Fix: use Effect.suspend to defer building it, or call it directly when laziness is not needed.",
    },
  },
  create(context) {
    return {
      CallExpression(call) {
        const [thunk] = call.arguments;
        const returnsEffect =
          effectMethod(call.callee) === "sync" &&
          thunk?.type === "ArrowFunctionExpression" &&
          !thunk.async &&
          thunk.params.length === 0 &&
          thunk.expression &&
          (isEffectCall(thunk.body) || isPipedEffectCall(thunk.body));
        if (returnsEffect) {
          context.report({ node: call, messageId: "syncEffect" });
        }
      },
    };
  },
});
