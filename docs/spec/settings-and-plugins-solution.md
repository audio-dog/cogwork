## Solution

One local-first system, shared by the desktop app and the CLI, with four ideas at its core:

1. **Files you author are contributions; presence is enablement.** You write Skills, Rules,
   and Subagents as files in one of three fixed **Authoring trees** — your user tree, a
   repository's committed tree, or a per-workspace private tree. Cogwork scans the trees; a file
   that exists is active. Only the kinds that execute or connect keep a switch, and only you can
   flip it — a repository may offer, never enable.
2. **Plugins are first-party packs that ship with cogwork.** Install and uninstall are the whole
   lifecycle. Installing is the trust act, so a Plugin's MCP server is on after install. An app
   update is the only thing that changes a Plugin's files, and it lands at load.
3. **Connections replace hand-edited credentials.** A card per external system — GitHub, Linear —
   established by browser login or API key, engine-owned, referenced by id. Establishing a
   Connection installs the one Plugin that requires it. Secrets never live in files or bundles.
4. **The Engine validates everything into a Run Plan before dispatch.** Every Run's inputs are
   resolved once, checked against required needs, and frozen with an embedded trace that answers
   "why is this value what it is". A Run that cannot be satisfied is rejected before it costs
   tokens, with every cause listed — it never parks the item waiting for a human.

All durable state a person writes lives in one **Control store** per machine, under `~/.cogwork`,
with engine-owned migrations that fail closed. The desktop app and the CLI drive the same closed
list of management acts over one RPC contract, and every act returns and publishes the same
picture, so the two clients can never drift.
