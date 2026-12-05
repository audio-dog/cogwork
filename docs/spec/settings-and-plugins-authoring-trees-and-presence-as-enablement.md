### Authoring trees and presence-as-enablement (ADR [0018](../adr/0018-contribution-files-live-in-three-authoring-trees.md), [#127](https://github.com/taylorfsteele/cogwork/issues/127))

A person authors contribution files in three fixed trees, one per Scope that can hold them:
`~/.agents/` (Settings profile), `<repo>/.agents/` (Workspace input),
`~/.cogwork/workspaces/<WorkspaceId>/` (Private workspace overlay). The Runtime host has none.
Cogwork **scans** the trees; a found file is a contribution with the tree's `local:` Authority — no
install, no manifest, no record. `~/.agents/` is shared with the harnesses on purpose (Codex and
Cursor already read `~/.agents/skills`), so a Skill there serves Runs and interactive sessions
alike. The trees are fixed; the only thing a person points cogwork at is a workspace.

**Presence is enablement for the three non-executing kinds.** Skill, Rules, and Subagent
have no setting: they exist or they do not. MCP server keeps its switch and its scope set; **Hook
is deferred whole** (a named kind; no cross-harness projection designed; no Customize row; no Scope
set). Registering a workspace is the trust act that admits its repository's files — taken
knowingly: text sits at the same trust level as the repo's `AGENTS.md`, already read ambiently.
Two trees may hold the same local name; both are distinct identities, both reach the Harness, and
cogwork reconciles nothing.

**The Engine collects Rules and does not read them.** It decides on / off, glob matching, and
ladder position; severity and contradictions are the author's. Instruction precedence, general to
specific: global Rules → repo `AGENTS.md` → repo Rules → private-overlay Rules → Operating
Instructions, last and highest. Rules can never satisfy a required need.

`~/.cogwork/` is the **provision root**, distinct from the trees: identity-keyed bundle bytes,
written by the Engine, authored by nobody. **Install is for bytes that came from somewhere else; a
person installs nothing they wrote.**
