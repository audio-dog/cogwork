import { definePlugin } from "@oxlint/plugins";

import noBareExitFailure from "./rules/no-bare-exit-failure.ts";
import noExportInTest from "./rules/no-export-in-test.ts";
import noNativeButtonMismatch from "./rules/no-native-button-mismatch.ts";
import noSelectWithoutItems from "./rules/no-select-without-items.ts";

export default definePlugin({
  meta: { name: "cogwork" },
  rules: {
    "no-bare-exit-failure": noBareExitFailure,
    "no-export-in-test": noExportInTest,
    "no-native-button-mismatch": noNativeButtonMismatch,
    "no-select-without-items": noSelectWithoutItems,
  },
});
