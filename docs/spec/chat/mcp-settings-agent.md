# The settings page for MCP servers, and the agent that changes them

An MCP server gives an agent more tools. Cogwork keeps one list of MCP servers for the machine and
gives each server that is on to each Harness. A person sees and changes the list on the page "Tools"
of Settings. An agent does the same with a Cogwork Tool. The switch of a server for one Project is the
feature MS-02, and the sign-in to a server in a thread is AQ-09.

## The page "Tools"

A person adds, changes, turns off and removes an MCP server on this page. The page also shows the
state of each server.

<!-- decisions:features MS-07 -->
<!-- decisions:end -->

## The agent lists the MCP servers

An agent reads the list before it changes a server, or when a person asks which servers there are.

<!-- decisions:features MS-10a -->
<!-- decisions:end -->

## The agent changes the MCP servers

A person asks an agent to set up a server, and the agent does it in the thread.

<!-- decisions:features MS-10b -->
<!-- decisions:end -->

## Not in this spec

These features have the answer Later: the section "Found in your agents", the MCP gateway, a switch
for one thread, and a list of the tools of a server.

<!-- decisions:out-of-scope MS-08, MS-09, MS-11, MS-12 -->
<!-- decisions:end -->
