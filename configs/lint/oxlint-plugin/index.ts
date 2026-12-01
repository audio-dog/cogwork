import { definePlugin } from "@oxlint/plugins";

import noBareExitFailure from "./rules/no-bare-exit-failure.ts";
import noEffectStepConstStaging from "./rules/no-effect-step-const-staging.ts";
import noEffectSyncEffect from "./rules/no-effect-sync-effect.ts";
import noEffectSyncThrow from "./rules/no-effect-sync-throw.ts";
import noExportInTest from "./rules/no-export-in-test.ts";
import noNativeButtonMismatch from "./rules/no-native-button-mismatch.ts";
import noSchemaParseOptionsAnnotation from "./rules/no-schema-parse-options-annotation.ts";
import noSelectWithoutItems from "./rules/no-select-without-items.ts";
import noSideEffectInStateUpdater from "./rules/no-side-effect-in-state-updater.ts";
import noTernaryInTernaryBranchFunction from "./rules/no-ternary-in-ternary-branch-function.ts";

export default definePlugin({
  meta: { name: "cogwork" },
  rules: {
    "no-bare-exit-failure": noBareExitFailure,
    "no-effect-step-const-staging": noEffectStepConstStaging,
    "no-effect-sync-effect": noEffectSyncEffect,
    "no-effect-sync-throw": noEffectSyncThrow,
    "no-export-in-test": noExportInTest,
    "no-native-button-mismatch": noNativeButtonMismatch,
    "no-schema-parse-options-annotation": noSchemaParseOptionsAnnotation,
    "no-select-without-items": noSelectWithoutItems,
    "no-side-effect-in-state-updater": noSideEffectInStateUpdater,
    "no-ternary-in-ternary-branch-function": noTernaryInTernaryBranchFunction,
  },
});
