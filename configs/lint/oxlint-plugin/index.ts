import { definePlugin } from "@oxlint/plugins";

import noBareExitFailure from "./rules/no-bare-exit-failure.ts";
import noExportInTest from "./rules/no-export-in-test.ts";

export default definePlugin({
  meta: { name: "cogwork" },
  rules: { "no-bare-exit-failure": noBareExitFailure, "no-export-in-test": noExportInTest },
});
