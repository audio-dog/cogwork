// PROTOTYPE — throwaway (#1739).
export type KeybindingWhenNode =
  | { readonly type: "identifier"; readonly name: string }
  | { readonly type: "not"; readonly node: KeybindingWhenNode }
  | { readonly type: "and"; readonly left: KeybindingWhenNode; readonly right: KeybindingWhenNode }
  | { readonly type: "or"; readonly left: KeybindingWhenNode; readonly right: KeybindingWhenNode };

export type BooleanOperator = "and" | "or";

const operatorWords: Readonly<Record<BooleanOperator, string>> = { and: "&&", or: "||" };

const wrapWhenExpression = (node: KeybindingWhenNode, parent: KeybindingWhenNode["type"]) => {
  const isBare = node.type === "identifier" || node.type === "not" || node.type === parent;
  return isBare ? whenAstToExpression(node) : `(${whenAstToExpression(node)})`;
};

export function whenAstToExpression(node: KeybindingWhenNode | undefined): string {
  if (!node) return "";
  if (node.type === "identifier") return node.name;
  if (node.type === "not") return `!${wrapWhenExpression(node.node, "not")}`;
  return `${wrapWhenExpression(node.left, node.type)} ${operatorWords[node.type]} ${wrapWhenExpression(node.right, node.type)}`;
}

const tokenPattern = /\s*(&&|\|\||!|\(|\)|[A-Za-z_][A-Za-z0-9_.-]*)/g;

const tokenize = (expression: string): ReadonlyArray<string> | null => {
  const matches = [...expression.matchAll(tokenPattern)];
  const tokens = matches.map((match) => match[1] ?? "");
  const consumed = matches.reduce((total, match) => total + match[0].length, 0);
  return consumed === expression.trimEnd().length ? tokens : null;
};

interface Parsed {
  readonly node: KeybindingWhenNode;
  readonly next: number;
}

const isIdentifierToken = (token: string | undefined): token is string =>
  token !== undefined && /^[A-Za-z_]/.test(token);

function parsePrimary(tokens: ReadonlyArray<string>, at: number): Parsed | null {
  const token = tokens[at];
  if (token === "!") {
    const inner = parsePrimary(tokens, at + 1);
    return inner ? { node: { type: "not", node: inner.node }, next: inner.next } : null;
  }
  if (token === "(") {
    const inner = parseChain(tokens, at + 1, "or");
    return inner && tokens[inner.next] === ")" ? { node: inner.node, next: inner.next + 1 } : null;
  }
  return isIdentifierToken(token) ? { node: { type: "identifier", name: token }, next: at + 1 } : null;
}

const parseOperand = (tokens: ReadonlyArray<string>, at: number, operator: BooleanOperator) =>
  operator === "or" ? parseChain(tokens, at, "and") : parsePrimary(tokens, at);

function parseRest(tokens: ReadonlyArray<string>, left: Parsed, operator: BooleanOperator): Parsed | null {
  if (tokens[left.next] !== operatorWords[operator]) return left;
  const right = parseOperand(tokens, left.next + 1, operator);
  if (!right) return null;
  return parseRest(
    tokens,
    { node: { type: operator, left: left.node, right: right.node }, next: right.next },
    operator,
  );
}

function parseChain(tokens: ReadonlyArray<string>, at: number, operator: BooleanOperator): Parsed | null {
  const first = parseOperand(tokens, at, operator);
  return first ? parseRest(tokens, first, operator) : null;
}

export function parseKeybindingWhenExpression(expression: string): KeybindingWhenNode | null {
  const tokens = tokenize(expression.trim());
  if (!tokens || tokens.length === 0) return null;
  const parsed = parseChain(tokens, 0, "or");
  return parsed && parsed.next === tokens.length ? parsed.node : null;
}

export function parseWhenExpressionDraft(
  expression: string,
): { ok: true; value: KeybindingWhenNode | undefined } | { ok: false; message: string } {
  const trimmed = expression.trim();
  if (trimmed.length === 0) return { ok: true, value: undefined };
  const ast = parseKeybindingWhenExpression(trimmed);
  if (!ast) return { ok: false, message: "Use variables with !, &&, ||, and parentheses." };
  return { ok: true, value: ast };
}

export const normalizeWhen = (when: string | undefined) => {
  const ast = parseKeybindingWhenExpression(when ?? "");
  return ast ? whenAstToExpression(ast) : (when ?? "").trim();
};

export function whenIdentifiers(node: KeybindingWhenNode | undefined): ReadonlyArray<string> {
  if (!node) return [];
  if (node.type === "identifier") return [node.name];
  if (node.type === "not") return whenIdentifiers(node.node);
  return [...whenIdentifiers(node.left), ...whenIdentifiers(node.right)];
}

export function whenNodeRemoveLabel(node: KeybindingWhenNode, depth: number) {
  if (depth === 0) return "Clear all conditions";
  const isCondition = node.type === "identifier" || (node.type === "not" && node.node.type === "identifier");
  return isCondition ? "Remove condition" : "Remove group and its conditions";
}

export function flattenWhenChildren(
  node: KeybindingWhenNode,
  operator: BooleanOperator,
): ReadonlyArray<KeybindingWhenNode> {
  if (node.type !== operator) return [node];
  return [...flattenWhenChildren(node.left, operator), ...flattenWhenChildren(node.right, operator)];
}

export function buildWhenExpressionGroup(
  children: ReadonlyArray<KeybindingWhenNode>,
  operator: BooleanOperator,
) {
  const first = children[0];
  if (!first) return undefined;
  return children
    .slice(1)
    .reduce<KeybindingWhenNode>((left, right) => ({ type: operator, left, right }), first);
}

export function conditionParts(node: KeybindingWhenNode) {
  if (node.type === "identifier") return { identifier: node.name, negated: false };
  if (node.type === "not" && node.node.type === "identifier")
    return { identifier: node.node.name, negated: true };
  return null;
}

export function setConditionIdentifier(node: KeybindingWhenNode, identifier: string): KeybindingWhenNode {
  const parts = conditionParts(node);
  if (!parts) return node;
  const next: KeybindingWhenNode = { type: "identifier", name: identifier };
  return parts.negated ? { type: "not", node: next } : next;
}

export function setConditionNegated(node: KeybindingWhenNode, negated: boolean): KeybindingWhenNode {
  const parts = conditionParts(node);
  const inner: KeybindingWhenNode = parts ? { type: "identifier", name: parts.identifier } : node;
  return negated ? { type: "not", node: inner } : inner;
}
