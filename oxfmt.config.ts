import { defineConfig } from "oxfmt";

export default defineConfig({
  printWidth: 110,
  sortImports: true,
  sortTailwindcss: {
    stylesheet: "./packages/ui/src/styles/globals.css",
    functions: ["cn"],
  },
  sortPackageJson: true,
  ignorePatterns: ["**/*.gen.ts", "**/*.md", "**/*.yaml", "**/*.yml", "configs/lint/anti-slop/**"],
});
