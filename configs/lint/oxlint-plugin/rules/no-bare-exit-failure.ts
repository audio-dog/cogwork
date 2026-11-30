import { defineRule, type ESTree } from "@oxlint/plugins";

const testFilePattern = /\.test\.tsx?$/;

const isIdentifier = (node: ESTree.Node | undefined, name: string) =>
  node?.type === "Identifier" && node.name === name;

const staticMemberObject = (node: ESTree.Node, property: string) =>
  node.type === "MemberExpression" && !node.computed && isIdentifier(node.property, property)
    ? node.object
    : undefined;

const isMember = (node: ESTree.Node, object: string, property: string) =>
  isIdentifier(staticMemberObject(node, property), object);

const isSoleExitFailureCheck = ([argument, ...rest]: ESTree.Argument[]) =>
  rest.length === 0 && argument?.type === "CallExpression" && isMember(argument.callee, "Exit", "isFailure");

const isAssertOnExitFailure = (call: ESTree.CallExpression) =>
  ["isTrue", "ok"].some((method) => isMember(call.callee, "assert", method)) &&
  isSoleExitFailureCheck(call.arguments);

const isExpectExitFailureToBeTrue = (call: ESTree.CallExpression) => {
  const subject = staticMemberObject(call.callee, "toBe");
  const [expected, ...rest] = call.arguments;
  return (
    subject?.type === "CallExpression" &&
    isIdentifier(subject.callee, "expect") &&
    isSoleExitFailureCheck(subject.arguments) &&
    rest.length === 0 &&
    expected?.type === "Literal" &&
    expected.value === true
  );
};

export default defineRule({
  meta: {
    type: "problem",
    messages: {
      bareExitFailure:
        "Rule: do not assert only that an Exit failed. Why: a failure from a different guard also passes, so the test does not prove the reason (docs/agent-patterns/test-value.md). Fix: assert the reason with the failure, for example Exit.isFailure(exit) && Cause.hasInterrupts(exit.cause), the failure's _tag, or the expected text in Cause.pretty(exit.cause).",
    },
  },
  create(context) {
    if (!testFilePattern.test(context.filename)) {
      return {};
    }
    return {
      CallExpression(call) {
        if (isAssertOnExitFailure(call) || isExpectExitFailureToBeTrue(call)) {
          context.report({ node: call, messageId: "bareExitFailure" });
        }
      },
    };
  },
});
