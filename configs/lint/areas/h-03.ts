import type { OxlintOverride } from "oxlint";

export default {
  files: [
    "apps/desktop/src/renderer/src/features/use-now.ts",
    "apps/desktop/src/renderer/src/features/use-window-preferences.ts",
    "apps/desktop/src/renderer/src/features/workflow-session.tsx",
    "apps/desktop/src/renderer/src/routes/settings/general.tsx",
    "apps/desktop/src/renderer/src/routes/settings/providers.tsx",
    "apps/desktop/src/renderer/src/routes/settings/scheduling.tsx",
  ],
  rules: {
    "effect/no-react-state": "error",
  },
} satisfies OxlintOverride;
