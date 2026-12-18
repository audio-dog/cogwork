### How a `when` condition shows and changes

[S] `KS:294-722`, `:948-996`.

- At rest: the word "When", then the expression in a mono font, or "Always". [S] `KS:982`, `:1088`.
- A click opens a popover with the heading "When" and two buttons: "Condition" and "Group" (each with a plus icon). [S] `KS:633-662`.
- A mono text field holds the expression. Placeholder "Always". aria-label "When expression". [S] `KS:666-675`.
- A parse error shows below the field: "Use variables with !, &&, ||, and parentheses." [S] `KL:152`. The visual editor below is then inert and shows: "Fix the expression above to continue editing visually." [S] `KS:714-718`.
- An identifier that the app does not know shows a warning icon. Label: "Unknown condition: {condition}" or "Unknown conditions: {conditions}". Tooltip: "T3 Code does not recognize this condition yet. It can still be saved, but it may not match unless the runtime provides it." [S] `KS:253-275`.
- The visual editor shows one line for each condition: a toggle "Not" (aria-label "Negate {condition}"), a select of the context keys (placeholder "Condition"), and a minus button. [S] `KS:382-407`.
- A group shows a select with "and" and "or", the buttons "Condition" and "Group", a minus button, and its children on a tree line. A negated group shows a pressed "Not" toggle (aria-label "Negate group"). [S] `KS:410-578`.
- The minus button label: "Clear all conditions" at the root, "Remove condition" for one condition, "Remove group and its conditions" for a group. [S] `KL:124-134`.
- With no condition, the editor shows a dashed box with the buttons "Condition" and "Group". [S] `KS:699-712`.
- A new condition is the first known context key. A new group is that key and its negation. [S] `KS:211-221`, `KL:89-92`.
- The context keys in the select, in order: `terminalFocus`, `terminalOpen`, `previewOpen`, `composerEmpty`, `isWeb`, `isDesktop`, `true`, `false`, then each other key of the defaults in alphabetical order (`composerFocus`, `draftThreadRoute`, `editableFocus`, `isMac`, `modelPickerOpen`, `previewFocus`, `rightPanelOpen`, `turnRunning`, `usagePageOpen`). [S] `KL:73-93`, `:460-474`; the second part is derived from `sh/kb:61-170`.
- A change in the popover is a draft. The "Save" button of the row saves it. [S] `KS:1095`, `:776`.
- Cogwork change: R4, RM-04, BR-01. `isWeb` is Out. `previewOpen` and `previewFocus` belong to the built-in browser (Later).

