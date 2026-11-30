import type { ESTree } from "@oxlint/plugins";

export const effectMethod = (node: ESTree.Node) =>
  node.type === "MemberExpression" &&
  !node.computed &&
  node.object.type === "Identifier" &&
  node.object.name === "Effect" &&
  node.property.type === "Identifier"
    ? node.property.name
    : undefined;
