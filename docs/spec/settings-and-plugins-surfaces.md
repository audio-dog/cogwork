### Surfaces ([#131](https://github.com/taylorfsteele/cogwork/issues/131), PR [#215](https://github.com/taylorfsteele/cogwork/pull/215); names per the glossary)

Four surfaces, each owning a disjoint act set the commands enforce (the write split is a
client-surface rule; the daemon sees one `Principal`):

- **Plugins** — membership: install, uninstall, and the setup that follows. Sections: Needs
  Attention, Installed, Catalog. Uninstall shows the still-established-Connection notice.
- **Customize** — contribution settings: the MCP server toggle (the only toggle in the product —
  off is a greyed row with a _Disabled_ pill, never a section; grouping is the Engine's conclusion,
  Needs Attention / Ready, never the person's choice) and Operation settings. The four file kinds
  render read-only rows showing what exists and which tree it came from. Kind is a facet and the
  route; place is a union filter over fully-named trees. **The levels are places a file lives, not
  a precedence ladder** — five prototype variants failed treating Scope as a cascade; once levels
  are places, the write-target mode disappears and ADR 0013's direction demotes to a badge on the
  rare row where one identity carries a setting in two places. Grouping is per facet: status for
  Plugins and MCP servers, author for the four file kinds. An MCP server gets a dialog; everything
  else opens as a file. Copy names the audience: User / Everyone / Just me.
- **Connections** — establishment: connect, re-connect, remove. One card per system, no container
  noun. A not-ready card reads _re-connect_, never _removed_; a Connection with no Plugin (GitHub)
  must not look broken.
- **Workspaces** — what the daemon operates over and under on this machine: register, deregister,
  re-bind, the daemon's runtime limits, and Control store restore. None of its five acts touches a
  Scope-held setting. (Named by the 2026-08-26 domain-modeling act; _Engine_ was the rejected
  runner-up.) Its UI was built early in the prototype and then removed from PR #215; building it
  for real is implementation work.

In the shipped prototype, the Plugins view sits **inside Customize's pill row** per the
maintainer's direction — responsibility unchanged, but it does not behave like a kind facet (no
place filters it). An implementer wiring real data extends that landed shape rather than building a
separate Plugins route.

No `…` row menu exists — the act list is closed and none of its members is "delete a file".
