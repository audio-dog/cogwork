import type { StructuredOutputCompleteValue } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";

import type { HarnessCapabilityProfile } from "./harness";
import {
  acceptOperationResult,
  RefusedResult,
  refusalForAgent,
  resumedSessionRequest,
} from "./operation-result";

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

const encodeJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown));
const encodeIndentedJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown, { space: 2 }));

const json = Option.getOrThrow(encodeJson(result));
const indented = Option.getOrThrow(encodeIndentedJson(result));
const repairedJson = Option.getOrThrow(encodeJson(repaired));
const fence = "```";

const accept = (
  value: StructuredOutputCompleteValue,
  structuredOutput: HarnessCapabilityProfile["structuredOutput"],
) => acceptOperationResult({ event: { value }, schema, structuredOutput });

const promptAndParse = (raw: string) => accept({ object: repaired, raw }, "prompt-and-parse");

const keyAfterObject = `${repairedJson},"workspace":"${workspace}"}`;

describe("acceptOperationResult", () => {
  const acceptedTexts = [
    { name: "valid JSON", raw: json },
    { name: "a fenced block", raw: `${fence}json\n${indented}\n${fence}` },
    {
      name: "prose with a markdown link before the object",
      raw: `The checks and the build are done for [#946](https://github.com/taylorfsteele/cogwork/issues/946). The result:\n\n${fence}json\n${indented}\n${fence}`,
    },
    {
      name: "prose with an array index after the object",
      raw: `${json}That task was a search for the source of \`rules[0]\`.`,
    },
    {
      name: "prose with a brace before a fenced block",
      raw: `I fixed \`{ end }\` in the parser. The result:\n\n${fence}json\n${indented}\n${fence}`,
    },
    {
      name: "prose with a brace after a fenced block",
      raw: `${fence}json\n${indented}\n${fence}\n\nI edited \`src/{a,b}.ts\`.`,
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
      refusal: RefusedResult.NotJson({ end: repairedJson.length, follows: ',"workspace":"01…' }),
    },
    {
      name: "a second top-level value",
      raw: `${json}\n\n{"summary":"again"}`,
      refusal: RefusedResult.NotJson({ end: json.length, follows: '{"summary":"agai…' }),
    },
    {
      name: "a stray closing bracket",
      raw: `${fence}json\n${json}\n}\n${fence}`,
      refusal: RefusedResult.NotJson({ end: `${fence}json\n${json}`.length, follows: "} ```" }),
    },
  ];

  notJsonTexts.map(({ name, raw, refusal }) =>
    it(`refuses a prompt-and-parse result with ${name} as not valid JSON`, () => {
      assert.deepStrictEqual(promptAndParse(raw), Result.fail(refusal));
    }),
  );

  it("tells the agent where the object closes and what follows it", () => {
    assert.deepStrictEqual(
      Result.mapError(promptAndParse(keyAfterObject), refusalForAgent),
      Result.fail(
        `Your previous result is not valid JSON. The object closes at position ${repairedJson.length}, and \`,"workspace":"01…\` follows it. Put every key inside the one object.`,
      ),
    );
  });

  it("refuses a prompt-and-parse result that holds no complete JSON value", () => {
    assert.deepStrictEqual(promptAndParse(json.slice(0, -1)), Result.fail(RefusedResult.NoJsonValue()));
  });

  it("refuses an unterminated string of escaped quotes in linear time", () => {
    assert.deepStrictEqual(
      promptAndParse(`Done. {"${'\\"'.repeat(150_000)} {}`),
      Result.fail(RefusedResult.NoJsonValue()),
    );
  });

  it("decodes a native result from the object, not from the text", () => {
    assert.deepStrictEqual(accept({ object: result, raw: keyAfterObject }, "native"), Result.succeed(result));
  });
});

describe("resumedSessionRequest", () => {
  it.each([RefusedResult.NoJsonValue(), RefusedResult.NotJson({ end: 1, follows: "," })])(
    "resumes the Session after a $_tag refusal, as after a schema mismatch",
    (refusal) => {
      assert.include(resumedSessionRequest(refusal) ?? "", "Do no other work");
    },
  );
});
