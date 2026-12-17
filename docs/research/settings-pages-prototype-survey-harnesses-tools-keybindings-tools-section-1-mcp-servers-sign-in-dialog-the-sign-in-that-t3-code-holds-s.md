#### Sign-in dialog (the sign-in that T3 Code holds) [S]

Source: `apps/web/src/components/chat/McpSignInDialog.tsx`. The chat uses the same dialog for the sign-in of an agent.

- Title: "Sign in to ${server}". `:94`
- Description: "Approve access in your browser. It then opens a page that may not load: copy that page's address and paste it here." `:96-99`
- State "starting": the text "Starting the sign-in…". `:103-106`
- State "ready": the buttons "Open sign-in page" and "Copy link", and an input with the label "Address of the page your browser opened". `:117-143`
- Footer: "Cancel" and "Finish sign-in". "Finish sign-in" is disabled when the input is empty or while the sign-in completes. `:152-169`
- State "failed" before a link exists: the error text, and the button "Try again" replaces "Finish sign-in". `:146-159`
- State "failed" after a link exists: the error text shows below the form. `:146-150`
- Success: the dialog closes, and a toast shows "Signed in to ${server}". `:53-56`
- After a person adds a URL server, the page starts this sign-in automatically if the server offers one. `Tools:101-108`, `Tools:465-471`
- When the server is signed in already, the start gives no link, and the dialog closes with the success toast. `:65-66`

Cogwork change: MS-09 is Later, so the sign-in that the app holds is Later. AQ-09 (the sign-in notice of an agent in the chat) is In, and it uses this same dialog.

