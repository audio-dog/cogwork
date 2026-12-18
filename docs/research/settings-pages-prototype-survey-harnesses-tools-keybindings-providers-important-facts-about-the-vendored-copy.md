### Important facts about the vendored copy

- The Cursor driver has the label "Grok Build" in this copy. [S] `packages/provider-cursor/src/client.ts:8`. Each Cursor string below shows "Grok Build" where t3code shows the driver name. Cogwork must use the word "Cursor". This is a difference of the vendored copy, not a Cogwork decision.
- The Claude driver has the label "Claude", and Codex has the label "Codex". [S] `packages/client-runtime/src/providerClients.ts:53,60`.
- The Cursor driver is off by default. Claude and Codex are on by default. [S] `CS:1981-1995`.
- The default Cursor row shows only when the server reports a provider with the id `cursor`. [S] `PSP:652-659`.
- The Cursor driver has no Runtime fields: `binaryPath`, `apiEndpoint`, `enabled` and `customModels` are hidden. [S] `packages/provider-cursor/src/settings.ts:5-26`. So the "Runtime" section does not show for Cursor. [S] `PIC:1530`.

