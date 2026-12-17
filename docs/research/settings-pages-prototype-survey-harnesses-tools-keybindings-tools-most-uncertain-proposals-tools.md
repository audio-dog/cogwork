### Most uncertain proposals (Tools)

1. **"Sign in" / "Sign out" on a server row: Defer.** In t3code this is the sign-in of the gateway (`mcpGatewaySignInStart`), and MS-09 is Later. But MS-07 is In, and without the gateway the page has no sign-in state at all: the groups "Signed in" and "Needs sign-in", the status notes and the automatic sign-in after an add all read gateway data. The prototype must decide what a row shows for a URL server with OAuth.
2. **An on and off switch for one server: Add.** t3code stores `enabled` and shows "Turned off", but the page has no switch. MS-02 (MCP servers for one Project) is In, and SET-06 uses an on and off switch for a Project. A switch is an addition to t3code, so R5 does not cover it.
3. **"Client registration" (Automatic / Manual) and its four fields: Add.** The docs say that with the gateway off only Claude and Codex use `oauth`. I did not check that Cursor can use a manual client. If it cannot, the fields are partly Later.

A fourth point: the source with the driver `cursor` has the name "Grok Build" in t3code. The proposal uses the name "Cursor" (R4). I did not check that the Cursor SDK of Cogwork reads `~/.cursor/mcp.json`.

---

