import type { OxlintOverride } from "oxlint";

export default {
  files: [
    "apps/desktop/src/renderer/src/components/activity-transcript.tsx",
    "apps/desktop/src/renderer/src/components/activity-view.tsx",
    "apps/desktop/src/renderer/src/components/attention-board-context.tsx",
    "apps/desktop/src/renderer/src/components/buffered-field.tsx",
    "apps/desktop/src/renderer/src/components/connection-establishment-form.tsx",
    "apps/desktop/src/renderer/src/components/connections-surface.tsx",
    "apps/desktop/src/renderer/src/components/customize-filter.tsx",
    "apps/desktop/src/renderer/src/components/customize-list.tsx",
    "apps/desktop/src/renderer/src/components/customize-place-menu.tsx",
    "apps/desktop/src/renderer/src/components/engine-gate.tsx",
    "apps/desktop/src/renderer/src/components/funnel-filter.tsx",
    "apps/desktop/src/renderer/src/components/item-tab.tsx",
    "apps/desktop/src/renderer/src/components/operation-outcomes.tsx",
    "apps/desktop/src/renderer/src/components/plugin-detail.tsx",
    "apps/desktop/src/renderer/src/components/provider-picker.tsx",
  ],
  rules: {
    "effect/no-react-state": "error",
  },
} satisfies OxlintOverride;
