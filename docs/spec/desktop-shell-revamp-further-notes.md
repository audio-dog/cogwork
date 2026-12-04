## Further Notes

- **Primary sources**: branch `prototype/item-tab-layout` (`6ca32df`), branch `prototype/attention-cards` (`2c1bf37`, includes dev-only mock scenarios busy/decisions/prs/quiet/empty), branch `prototype/activity-two-zone` (`223fea1`, includes mock scenarios busy/calm/errors plus live), branch `prototype/settings-experience` (`c4cb842`), branch `prototype/feed-cards-sections` (already built). All are throwaway references — steal, don't promote. Losing variants are preserved on the branches deliberately.
- Prototype judgments were made at ~440 px side-panel width and against the maximized panel — sanity-check both when building.
- The Attention and Activity funnels share one filter pattern (funnel icon + fixed-width multi-select + slim banner + Clear); build it once.
- The Feed's queued/claimed read-model folds (`itemsWithPr`, `claimedItems`) were left orphaned by the Board/Inbox deletion for later tabs — the item tab and Attention builds may find them useful or may delete them.
- Wayfinder map: #7. Design decisions: #8–#20, #25–#27, #41 (and the consolidated Settings record on #17). Builds already landed: #35 (PR #36), PR #45, PR #46.
