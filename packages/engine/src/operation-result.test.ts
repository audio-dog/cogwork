import type { StructuredOutputCompleteValue } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import type { HarnessCapabilityProfile } from "./harness";
import { acceptOperationResult, RefusedResult, refusalForAgent } from "./operation-result";

const workspace = "01a1a28e-b763-7ccb-9208-2b284d962dae";

const schema = Schema.Struct({
  summary: Schema.String,
  stuck: Schema.Boolean,
  inputs: Schema.Struct({ pr_title: Schema.String, pr_body: Schema.String }),
  workspace: Schema.Literal(workspace),
});

const result: typeof schema.Type = {
  summary: "Gate is green.",
  stuck: false,
  inputs: { pr_title: "#946 Read the result strictly", pr_body: 'Closes #946 — `{ end }` and "quoted" ]\\' },
  workspace,
};

const repaired = { summary: result.summary, stuck: result.stuck, inputs: result.inputs };

const json = JSON.stringify(result);
const indented = JSON.stringify(result, null, 2);
const keyAfterObject = `${JSON.stringify(repaired)},"workspace":"${workspace}"}`;

const capabilities = (structuredOutput: HarnessCapabilityProfile["structuredOutput"]) =>
  ({
    authenticationModes: ["host"],
    session: { affinity: "portable", fork: false, humanAttach: false },
    structuredOutput,
    policyFidelity: "exact",
    fileEventFidelity: "absent",
    usageQuality: "none",
    readinessDiagnostics: false,
    journal: false,
    takeover: false,
  }) satisfies HarnessCapabilityProfile;

const accept = (
  value: StructuredOutputCompleteValue,
  structuredOutput: HarnessCapabilityProfile["structuredOutput"],
) => acceptOperationResult({ event: { value }, schema, capabilities: capabilities(structuredOutput) });

const promptAndParse = (raw: string) => accept({ object: repaired, raw }, "prompt-and-parse");

describe("acceptOperationResult", () => {
  const acceptedTexts = [
    { name: "valid JSON", raw: json },
    { name: "a fenced block", raw: `\`\`\`json\n${indented}\n\`\`\`` },
    {
      name: "prose before the object",
      raw: `The checks, the review round, and the build are all done. The result for the engine:\n\n${json}`,
    },
    {
      name: "prose after the object",
      raw: `${json}That task was a search for the source of a typecheck rule.`,
    },
    {
      name: "prose before a fenced block",
      raw: `Build is green and the branch is committed. Preparing the result.\n\n\`\`\`json\n${indented}\n\`\`\``,
    },
  ];

  acceptedTexts.map(({ name, raw }) =>
    it(`accepts a prompt-and-parse result in ${name}`, () => {
      assert.deepStrictEqual(promptAndParse(raw), Result.succeed(result));
    }),
  );

  const notJsonTexts = [
    {
      name: "a key after the closed object",
      raw: keyAfterObject,
      refusal: RefusedResult.NotJson({ end: 151, follows: ',"workspace":"01…' }),
    },
    {
      name: "a second top-level value",
      raw: `${json}\n\n{"summary":"again"}`,
      refusal: RefusedResult.NotJson({ end: 202, follows: '{"summary":"agai…' }),
    },
    {
      name: "a stray closing bracket",
      raw: `\`\`\`json\n${json}\n}\n\`\`\``,
      refusal: RefusedResult.NotJson({ end: 210, follows: "}\n```" }),
    },
  ];

  notJsonTexts.map(({ name, raw, refusal }) =>
    it(`refuses a prompt-and-parse result with ${name} as not valid JSON`, () => {
      assert.deepStrictEqual(promptAndParse(raw), Result.fail(refusal));
    }),
  );

  it("tells the agent where the object closes and what follows it", () => {
    assert.strictEqual(
      refusalForAgent(RefusedResult.NotJson({ end: 8163, follows: ',"workspace":"01…' })),
      'Your previous result is not valid JSON. The object closes at position 8163, and `,"workspace":"01…` follows it. Put every key inside the one object.',
    );
  });

  it("refuses a prompt-and-parse result that holds no complete JSON value", () => {
    assert.deepStrictEqual(promptAndParse(json.slice(0, -1)), Result.fail(RefusedResult.NoJsonValue()));
  });

  it("decodes a native result from the object, not from the text", () => {
    assert.deepStrictEqual(accept({ object: result, raw: keyAfterObject }, "native"), Result.succeed(result));
  });
});
