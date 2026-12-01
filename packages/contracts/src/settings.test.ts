import { assert, describe, it } from "@effect/vitest";
import * as Data from "effect/Data";
import * as Match from "effect/Match";
import * as Schema from "effect/Schema";

import { WorkspaceId } from "./base-schemas";
import {
  admissibleSettingScope,
  applyOperationSettingBatch,
  ContributionSettingUpdate,
  DefaultSettingLevel,
  defaultContributionEnabled,
  McpContributionRef,
  OperationSettingBatch,
  OperationSettingUpdate,
  resolveContributionEnabled,
  resolveContributionUnion,
  PrivateWorkspaceOverlayScope,
  resolveOperationSetting,
  SettingsProfileScope,
  settingResolutionCases,
  settingScopeDirection,
  WorkspaceInputScope,
} from "./settings";

describe("shared setting resolution cases", () => {
  it.each(settingResolutionCases)("$name", (testCase) =>
    Match.valueTags(testCase, {
      Direction: ({ expected }) => assert.deepStrictEqual(settingScopeDirection, expected),
      Admissible: ({ family, setting, scope, expected }) =>
        assert.strictEqual(admissibleSettingScope(family, setting, scope), expected),
      ContributionDefault: ({ authority, expected }) =>
        assert.strictEqual(defaultContributionEnabled(authority), expected),
      ContributionEnabled: ({ rows, expected }) =>
        assert.deepStrictEqual(resolveContributionEnabled(rows), expected),
      ContributionUnion: ({ rows, expected }) =>
        assert.deepStrictEqual(resolveContributionUnion(rows), expected),
      Operation: ({ rows, setting, context, expected }) =>
        assert.deepStrictEqual(resolveOperationSetting(rows, setting, context), expected),
    }),
  );
});

const RetiredLevel = Data.taggedEnum<{
  readonly _tag: "Operation";
  readonly workflow: string;
  readonly operation: string;
}>();
const ContributionUpdateInput = Data.taggedEnum<ContributionSettingUpdate>();
const OperationUpdateInput = Data.taggedEnum<OperationSettingUpdate>();
const level = DefaultSettingLevel.make({});
const scope = SettingsProfileScope.make({});

describe("ContributionSettingUpdate", () => {
  const overlayRow = ContributionUpdateInput.Set({
    row: {
      contribution: McpContributionRef.make({ id: "local:repo/mcp/tools", kind: "mcp-server" }),
      scope: PrivateWorkspaceOverlayScope.make({ workspace: WorkspaceId.make("workspace") }),
      enabled: true,
    },
  });

  it("accepts an MCP server row at a Private workspace overlay", () => {
    assert.isTrue(Schema.is(ContributionSettingUpdate)(overlayRow));
  });

  it("makes a Workspace input row unrepresentable", () => {
    assert.isFalse(
      Schema.is(ContributionSettingUpdate)({
        ...overlayRow,
        row: {
          ...overlayRow.row,
          scope: WorkspaceInputScope.make({ workspace: WorkspaceId.make("workspace") }),
        },
      }),
    );
  });
});

describe("OperationSettingUpdate", () => {
  const modelOptions = OperationUpdateInput.Set({
    row: { level, scope, setting: "model-options", value: { effort: "high", speed: true } },
  });
  const clearModelOptions = OperationUpdateInput.Clear({
    cell: { setting: "model-options", level, scope },
  });

  it("accepts model option selections and rejects the retired effort setting", () => {
    assert.isTrue(Schema.is(OperationSettingUpdate)(modelOptions));
    assert.isFalse(
      Schema.is(OperationSettingUpdate)({
        ...modelOptions,
        row: { level, scope, setting: "effort", value: "high" },
      }),
    );
  });

  it("rejects every non-Default level", () => {
    assert.isFalse(
      Schema.is(OperationSettingUpdate)({
        ...modelOptions,
        row: {
          setting: "model",
          level: RetiredLevel.Operation({ workflow: "coding", operation: "verify" }),
          scope,
          value: "openai/gpt-5",
        },
      }),
    );
  });

  it("requires a non-empty batch", () => {
    assert.isFalse(Schema.is(OperationSettingBatch)([]));
    assert.isTrue(Schema.is(OperationSettingBatch)([clearModelOptions]));
    assert.isFalse(Schema.is(OperationSettingBatch)(Array.from({ length: 5 }, () => clearModelOptions)));
  });

  it("applies every update in order", () => {
    const rows = applyOperationSettingBatch(
      [{ setting: "model", level, scope, value: "old" }],
      [
        OperationUpdateInput.Set({ row: { setting: "model", level, scope, value: "new" } }),
        OperationUpdateInput.Set({
          row: { setting: "model-options", level, scope, value: { effort: "high" } },
        }),
        clearModelOptions,
      ],
    );

    assert.deepStrictEqual(rows, [{ setting: "model", level, scope, value: "new" }]);
  });
});
