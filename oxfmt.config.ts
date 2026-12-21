import { defineConfig } from "oxfmt";

export default defineConfig({
  printWidth: 110,
  sortImports: true,
  sortTailwindcss: {
    stylesheet: "./packages/ui/src/styles/globals.css",
    functions: ["cn"],
  },
  sortPackageJson: true,
  overrides: [
    {
      files: ["docs/research/settings-pages-*.md", "docs/spec/prototype-ui-parts-list*.md"],
      options: { proseWrap: "never" },
    },
  ],
  ignorePatterns: [
    "**/*.gen.ts",
    "configs/lint/anti-slop/**",
    ".agents/skills/react-composition-patterns/**",
    ".agents/skills/shadcn/**",
    ".agents/skills/tanstack-ai/**",
  ],
});
