import type { ESTree } from "@oxlint/plugins";

export const ancestors = (node: ESTree.Node): ESTree.Node[] =>
  node.parent === null ? [] : [node.parent, ...ancestors(node.parent)];
