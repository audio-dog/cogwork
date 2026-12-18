#### Conditional rows and their condition [S]

- A notice line above the table when the person cannot edit. Scope is one project or one checkout: "MCP servers apply to the whole environment. Select All projects to change them." No settings write permission: "This connection lacks permission to change settings on the selected environment." The same words are the tooltip of each disabled edit control. `Tools:114-120`, `Tools:197-202`
- A banner above the table when the gateway is off and one server or more is `labs-off`. It has the button "Open Labs", which goes to `/settings/labs#mcp-gateway-beta`. `Tools:323-352`, `tools.logic:148-164`
  - Only signed-out servers: "The MCP gateway is off, so you can't sign in here."
  - Only signed-in servers: "The MCP gateway is off, so agents don't use these sign-ins."
  - The two kinds: "The MCP gateway is off. Turn it on in Labs to use sign-ins here."
- Policy lock of one server (`mcpServers.<name>` is a managed path): a building icon after the name with the tooltip "Managed by ${organization}." The "more" menu is disabled with the same tooltip. `Tools:121-125`, `Tools:563-577`, `Tools:754-756`
- Policy lock of the list (`lockedSettings` includes `mcpServers`): the button "Add server" and each "Add" button of the second section are disabled with the tooltip "Managed by ${organization}." `Tools:126`, `Tools:135`, `Tools:997`
- A locked control is dimmed (50 % opacity) and inert. `apps/web/src/components/ManagedPolicy.tsx:11-37`

Cogwork change: the banner "The MCP gateway is off…" has no use while MS-09 is Later. The managed policy is a multi-user feature and is out of scope.

