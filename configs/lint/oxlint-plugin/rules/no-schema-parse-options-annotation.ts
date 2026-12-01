import { defineRule, type ESTree } from "@oxlint/plugins";

const annotateMethods = new Set(["annotate", "annotateEncoded"]);

const isAnnotateCall = (call: ESTree.CallExpression) =>
  call.callee.type === "MemberExpression" &&
  !call.callee.computed &&
  call.callee.property.type === "Identifier" &&
  annotateMethods.has(call.callee.property.name);

const isParseOptionsProperty = (property: ESTree.Node) =>
  property.type === "Property" &&
  ((property.key.type === "Identifier" && !property.computed && property.key.name === "parseOptions") ||
    (property.key.type === "Literal" && property.key.value === "parseOptions"));

const hasParseOptionsAnnotation = (call: ESTree.CallExpression) => {
  const [annotations] = call.arguments;
  return annotations?.type === "ObjectExpression" && annotations.properties.some(isParseOptionsProperty);
};

export default defineRule({
  meta: {
    type: "problem",
    messages: {
      parseOptionsAnnotation:
        'Rule: do not put parseOptions in a schema annotation. Why: Effect 4.x ignores the parseOptions annotation (Effect-TS/effect#8131), so excess keys pass silently and typecheck does not see it. Fix: pass the options to the decode or encode call, for example `Schema.decodeUnknownEffect(schema, { onExcessProperty: "error" })`, or use `.annotate(Rpc.ParseOptions, { ... })` for an RPC.',
    },
  },
  create(context) {
    return {
      CallExpression(call) {
        if (isAnnotateCall(call) && hasParseOptionsAnnotation(call)) {
          context.report({ node: call, messageId: "parseOptionsAnnotation" });
        }
      },
    };
  },
});
