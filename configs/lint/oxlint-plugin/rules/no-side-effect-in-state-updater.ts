import { defineRule, type ESTree } from "@oxlint/plugins";

import { ancestors } from "../ancestors.ts";

const setterName = /^set[A-Z]\w*$/;
const storageNames = new Set(["localStorage", "sessionStorage"]);
const storageOwners = new Set(["window", "globalThis"]);
const storageWrites = new Set(["setItem", "removeItem", "clear"]);

const isIdentifierIn = (node: ESTree.Node, names: Set<string>) =>
  node.type === "Identifier" && names.has(node.name);

const isStorage = (node: ESTree.Node) =>
  isIdentifierIn(node, storageNames) ||
  (node.type === "MemberExpression" &&
    !node.computed &&
    isIdentifierIn(node.object, storageOwners) &&
    isIdentifierIn(node.property, storageNames));

const isStorageWrite = (call: ESTree.CallExpression) =>
  call.callee.type === "MemberExpression" &&
  !call.callee.computed &&
  isIdentifierIn(call.callee.property, storageWrites) &&
  isStorage(call.callee.object);

const isStateUpdater = (node: ESTree.Node) =>
  (node.type === "ArrowFunctionExpression" || node.type === "FunctionExpression") &&
  node.parent.type === "CallExpression" &&
  node.parent.arguments.length === 1 &&
  node.parent.arguments[0] === node &&
  node.parent.callee.type === "Identifier" &&
  setterName.test(node.parent.callee.name);

export default defineRule({
  meta: {
    type: "problem",
    messages: {
      sideEffectInStateUpdater:
        "Rule: no side effect inside a React state updater. Why: React may run the updater more than once (StrictMode double-invoke, concurrent replay), so a browser-storage write here can run twice or observe stale external state. Fix: compute the next state and return it; write to storage in the event handler or effect (reuse the setter that persists + sets state).",
    },
  },
  create(context) {
    const reported = new Set<ESTree.Node>();
    return {
      CallExpression(call) {
        if (!isStorageWrite(call)) {
          return;
        }
        ancestors(call)
          .filter(isStateUpdater)
          .filter((updater) => !reported.has(updater))
          .forEach((updater) => {
            reported.add(updater);
            context.report({ node: updater, messageId: "sideEffectInStateUpdater" });
          });
      },
    };
  },
});
