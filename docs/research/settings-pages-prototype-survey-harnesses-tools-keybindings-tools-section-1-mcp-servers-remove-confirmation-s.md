#### Remove confirmation [S]

- Title: "Remove ${server}?" `Tools:615`
- Description when signed in: "Agents stop getting it from T3 Code, and T3 Code signs out of it." `Tools:618`
- Description when not signed in: "Agents stop getting it from T3 Code." `Tools:620`
- Buttons: "Cancel" and "Remove" (destructive). "Remove" shows a spinner while it works. The two buttons are disabled while it works. `Tools:624-639`
- For a URL server, the remove signs out first. If the sign-out fails, the server is not removed. `Tools:439-451`

