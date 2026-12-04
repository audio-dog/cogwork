import type { ESTree } from "@oxlint/plugins";

const equalityOperators = new Set(["==", "===", "!=", "!=="]);
const broadEffectCatchMethods = new Set(["catch", "catchAll", "catchIf"]);

export const isStringLiteral = (
	node: ESTree.Node | null | undefined,
): node is ESTree.StringLiteral =>
	node?.type === "Literal" && typeof node.value === "string";

const unwrapExpression = (node: ESTree.Node): ESTree.Node => {
	while (
		node.type === "ParenthesizedExpression" ||
		node.type === "ChainExpression" ||
		node.type === "TSAsExpression" ||
		node.type === "TSTypeAssertion" ||
		node.type === "TSNonNullExpression" ||
		node.type === "TSSatisfiesExpression"
	) {
		node = node.expression;
	}
	return node;
};

const tagMemberOf = (
	node: ESTree.Node,
): ESTree.MemberExpression | undefined => {
	const member = unwrapExpression(node);
	if (member.type !== "MemberExpression") return undefined;
	const isTag = member.computed
		? isStringLiteral(member.property) && member.property.value === "_tag"
		: member.property.type === "Identifier" && member.property.name === "_tag";
	return isTag ? member : undefined;
};

export const isTagMember = (node: ESTree.Node): boolean =>
	tagMemberOf(node) !== undefined;

export const tagMemberFromComparison = (
	node: ESTree.BinaryExpression,
): ESTree.MemberExpression | undefined => {
	if (!equalityOperators.has(node.operator)) return undefined;
	if (isStringLiteral(node.right)) return tagMemberOf(node.left);
	if (isStringLiteral(node.left)) return tagMemberOf(node.right);
	return undefined;
};

const isBroadEffectCatchCall = (
	node: ESTree.Node | null | undefined,
): node is ESTree.CallExpression =>
	node?.type === "CallExpression" &&
	node.callee.type === "MemberExpression" &&
	node.callee.object.type === "Identifier" &&
	node.callee.object.name === "Effect" &&
	!node.callee.computed &&
	node.callee.property.type === "Identifier" &&
	broadEffectCatchMethods.has(node.callee.property.name);

export const isInsideBroadEffectHandler = (node: ESTree.Node): boolean => {
	let current: ESTree.Node | null | undefined = node.parent;
	while (current !== null && current !== undefined) {
		if (
			current.type === "ArrowFunctionExpression" ||
			current.type === "FunctionExpression"
		) {
			return (
				isBroadEffectCatchCall(current.parent) &&
				current.parent.arguments.includes(current)
			);
		}
		current = current.parent;
	}
	return false;
};

export const isReasonTagMember = (node: ESTree.Node): boolean => {
	const object = tagMemberOf(node)?.object;
	return (
		object?.type === "MemberExpression" &&
		((!object.computed &&
			object.property.type === "Identifier" &&
			object.property.name === "reason") ||
			(object.computed &&
				isStringLiteral(object.property) &&
				object.property.value === "reason"))
	);
};

export const propertyName = (
	property: ESTree.ObjectProperty,
): string | undefined => {
	if (!property.computed && property.key.type === "Identifier") {
		return property.key.name;
	}
	if (
		property.key.type === "Literal" &&
		typeof property.key.value === "string"
	) {
		return property.key.value;
	}
	return undefined;
};

export const isMatchPatternObject = (node: ESTree.ObjectExpression): boolean => {
	const call = node.parent;
	if (call?.type !== "CallExpression" || !call.arguments.includes(node)) {
		return false;
	}
	const callee = call.callee;
	return (
		callee.type === "MemberExpression" &&
		callee.object.type === "Identifier" &&
		callee.object.name === "Match" &&
		!callee.computed &&
		callee.property.type === "Identifier" &&
		(callee.property.name === "when" || callee.property.name === "not")
	);
};
