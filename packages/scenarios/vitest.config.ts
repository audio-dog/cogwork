import base from "@cogwork/test-config";
import { configDefaults, mergeConfig } from "vitest/config";

export default mergeConfig(base, {
  test: { exclude: [...configDefaults.exclude, "src/**/*.instance.test.ts"] },
});
