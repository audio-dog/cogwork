import { assert, describe, it } from "@effect/vitest";

import {
  evaluateWhen,
  KeybindingWhenNode,
  parseKeybindingWhenExpression,
  whenAstToExpression,
} from "./keybinding-when";

const key = (name: string) => KeybindingWhenNode.Identifier({ name });
const not = (node: KeybindingWhenNode) => KeybindingWhenNode.Not({ node });
const and = (left: KeybindingWhenNode, right: KeybindingWhenNode) => KeybindingWhenNode.And({ left, right });
const or = (left: KeybindingWhenNode, right: KeybindingWhenNode) => KeybindingWhenNode.Or({ left, right });

const nested = (levels: number, name: string) => `${"(".repeat(levels)}${name}${")".repeat(levels)}`;

describe("the grammar of a when text", () => {
  it.each<{ text: string; tree: KeybindingWhenNode; written?: string }>([
    { text: "a && b && c", tree: and(and(key("a"), key("b")), key("c")) },
    { text: "!a", tree: not(key("a")) },
    { text: "a || b", tree: or(key("a"), key("b")) },
    {
      text: "!terminalFocus && (!editableFocus || composerFocus)",
      tree: and(not(key("terminalFocus")), or(not(key("editableFocus")), key("composerFocus"))),
    },
    {
      text: "isMac || isDesktop && terminalFocus",
      tree: or(key("isMac"), and(key("isDesktop"), key("terminalFocus"))),
      written: "isMac || (isDesktop && terminalFocus)",
    },
    {
      text: "isMac && isDesktop && terminalFocus",
      tree: and(and(key("isMac"), key("isDesktop")), key("terminalFocus")),
    },
    { text: "!!isMac", tree: not(not(key("isMac"))) },
    { text: "!(isMac || isDesktop)", tree: not(or(key("isMac"), key("isDesktop"))) },
    {
      text: " ( true )&&_a.b-1||false ",
      tree: or(and(key("true"), key("_a.b-1")), key("false")),
      written: "(true && _a.b-1) || false",
    },
  ])("[SP-KB-83] reads and writes $text", ({ text, tree, written = text }) => {
    assert.deepStrictEqual(parseKeybindingWhenExpression(text), tree);
    assert.strictEqual(whenAstToExpression(tree), written);
  });

  it.each([
    "",
    "terminalFocus &&",
    "|| terminalFocus",
    "turnRunning == true",
    "a & b",
    "1",
    "1a",
    '"isMac"',
    "isMac isDesktop",
    "isMac !isDesktop",
    "isMac (isDesktop)",
    "!",
    "()",
    "(isMac",
    "isMac)",
    ")isMac(",
  ])("[SP-KB-83] says that %j is not correct", (text) => {
    assert.isNull(parseKeybindingWhenExpression(text));
  });

  it.each([
    { repeated: "65 parentheses", text: nested(65, "isMac"), written: "isMac", value: true },
    { repeated: "65 negations", text: `${"!".repeat(65)}isMac`, value: false },
    { repeated: "20,000 parentheses", text: nested(20_000, "isMac"), written: "isMac", value: true },
    { repeated: "20,000 negations", text: `${"!".repeat(20_000)}isMac`, value: true },
    {
      repeated: "20,000 conditions",
      text: Array.from({ length: 20_000 }, () => "isMac").join(" && "),
      value: true,
    },
  ])("[SP-KB-83] reads, writes and evaluates $repeated", ({ text, written = text, value }) => {
    const tree = parseKeybindingWhenExpression(text);
    assert.isNotNull(tree);
    assert.isTrue(whenAstToExpression(tree) === written);
    assert.strictEqual(evaluateWhen(tree, new Map([["isMac", true]])), value);
  });
});
