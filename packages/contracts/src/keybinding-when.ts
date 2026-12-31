import * as Data from "effect/Data";

export type KeybindingWhenNode = Data.TaggedEnum<{
  Identifier: { readonly name: string };
  Not: { readonly node: KeybindingWhenNode };
  And: { readonly left: KeybindingWhenNode; readonly right: KeybindingWhenNode };
  Or: { readonly left: KeybindingWhenNode; readonly right: KeybindingWhenNode };
}>;
export const KeybindingWhenNode = Data.taggedEnum<KeybindingWhenNode>();

const tokenPattern = /\s*(&&|\|\||[!()]|[A-Za-z_][A-Za-z0-9_.-]*)/gy;

const startsOperand = (token: string) => /^[!(A-Za-z_]/.test(token);

const endsOperand = (token = "") => /^[)A-Za-z_]/.test(token);

const tokenize = (expression: string) => {
  const matches = [...expression.matchAll(tokenPattern)];
  const isReadToTheEnd = matches.map(([text]) => text).join("") === expression;
  return isReadToTheEnd ? matches.map(([, token = ""]) => token) : [];
};

interface OpenGroup {
  readonly outer: OpenGroup | null;
  readonly or: KeybindingWhenNode | null;
  readonly and: KeybindingWhenNode | null;
  readonly negations: number;
}

const openGroup = (outer: OpenGroup | null): OpenGroup => ({ outer, or: null, and: null, negations: 0 });

const joined = (
  join: typeof KeybindingWhenNode.And | typeof KeybindingWhenNode.Or,
  left: KeybindingWhenNode | null,
  right: KeybindingWhenNode,
) => (left ? join({ left, right }) : right);

const negated = (operand: KeybindingWhenNode, times: number) =>
  Array.from({ length: times }).reduce<KeybindingWhenNode>(
    (node) => KeybindingWhenNode.Not({ node }),
    operand,
  );

const withOperand = (group: OpenGroup, operand: KeybindingWhenNode): OpenGroup => ({
  ...group,
  and: joined(KeybindingWhenNode.And, group.and, negated(operand, group.negations)),
  negations: 0,
});

const treeOf = (group: OpenGroup) => group.and && joined(KeybindingWhenNode.Or, group.or, group.and);

const closeGroup = (group: OpenGroup) => {
  const tree = treeOf(group);
  return group.outer && tree && withOperand(group.outer, tree);
};

const symbolSteps: ReadonlyMap<string, (group: OpenGroup) => OpenGroup | null> = new Map([
  ["(", openGroup],
  [")", closeGroup],
  ["!", (group: OpenGroup) => ({ ...group, negations: group.negations + 1 })],
  ["&&", (group: OpenGroup) => group],
  ["||", (group: OpenGroup) => ({ ...group, or: treeOf(group), and: null })],
]);

const readToken = (group: OpenGroup, token: string) => {
  const step = symbolSteps.get(token);
  return step ? step(group) : withOperand(group, KeybindingWhenNode.Identifier({ name: token }));
};

export function parseKeybindingWhenExpression(expression: string) {
  const tokens = tokenize(expression.trim());
  const isInOrder =
    endsOperand(tokens.at(-1)) &&
    tokens.every((token, index) => startsOperand(token) !== endsOperand(tokens[index - 1]));
  const group = isInOrder
    ? tokens.reduce<OpenGroup | null>((open, token) => open && readToken(open, token), openGroup(null))
    : null;
  return group && !group.outer ? treeOf(group) : null;
}

const childrenOf = KeybindingWhenNode.$match({
  Identifier: (): ReadonlyArray<KeybindingWhenNode> => [],
  Not: ({ node }) => [node],
  And: ({ left, right }) => [left, right],
  Or: ({ left, right }) => [left, right],
});

const foldChildrenFirst = <A>(
  root: KeybindingWhenNode,
  initial: A,
  resultOf: (node: KeybindingWhenNode, childResult: (child: KeybindingWhenNode) => A) => A,
) => {
  const nodes = [root];
  for (const node of nodes) nodes.push(...childrenOf(node));
  const results = new Map<KeybindingWhenNode, A>();
  const resultFor = (node: KeybindingWhenNode) => results.get(node) ?? initial;
  for (const node of nodes.reverse()) results.set(node, resultOf(node, resultFor));
  return resultFor(root);
};

const isJoined = (node: KeybindingWhenNode) =>
  KeybindingWhenNode.$is("And")(node) || KeybindingWhenNode.$is("Or")(node);

function textOfNode(parent: KeybindingWhenNode, textOf: (child: KeybindingWhenNode) => string) {
  const operandOf = (child: KeybindingWhenNode) =>
    isJoined(child) && child._tag !== parent._tag ? `(${textOf(child)})` : textOf(child);
  return KeybindingWhenNode.$match(parent, {
    Identifier: ({ name }) => name,
    Not: ({ node }) => `!${operandOf(node)}`,
    And: ({ left, right }) => `${operandOf(left)} && ${operandOf(right)}`,
    Or: ({ left, right }) => `${operandOf(left)} || ${operandOf(right)}`,
  });
}

export const whenAstToExpression = (root: KeybindingWhenNode) => foldChildrenFirst(root, "", textOfNode);

export const evaluateWhen = (root: KeybindingWhenNode, contextKeys: ReadonlyMap<string, boolean>) =>
  foldChildrenFirst(root, false, (parent, valueOf) =>
    KeybindingWhenNode.$match(parent, {
      Identifier: ({ name }) => contextKeys.get(name) ?? false,
      Not: ({ node }) => !valueOf(node),
      And: ({ left, right }) => valueOf(left) && valueOf(right),
      Or: ({ left, right }) => valueOf(left) || valueOf(right),
    }),
  );
