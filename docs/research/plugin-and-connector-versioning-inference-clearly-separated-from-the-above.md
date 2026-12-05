## 9. Inference — clearly separated from the above

These are my readings, not documented claims:

1. **Content-addressing is quietly beating author-declared versions.** Claude Code's fallback chain
   (commit SHA → SHA-256 digest → content hash), OpenAI's per-skill SHA-256 resource digests, and the MCP
   registry's upstream package verification all point the same way: systems trust computed identity over a
   string the author remembered to bump. Claude Code's own docs half-concede this by recommending the
   commit-SHA mode "for internal or actively developed plugins."

2. **The declared version's main job in these systems is to be a cache key, not a compatibility claim.**
   Claude Code says so outright. OpenAI puts it in the install path. Only VS Code's `engines.vscode` uses a
   version to answer "will this work here?" — and no agent platform has copied it.

3. **The stale-version failure mode is real and mostly unguarded.** Claude Code documents it precisely
   (declare `1.0.0`, push commits, users keep the cached copy), and mitigates it only with a validator
   warning. OpenAI's `plugin_version_unchanged` is a confirmation prompt, not a block. Cursor has no guard
   at all.

4. **Live-sync vs. frozen-snapshot is the sharper design axis than versioned vs. unversioned.** Anthropic's
   directory syncs tools live from the connected server; OpenAI freezes a reviewed metadata snapshot and
   requires a new review to change it. Neither uses a version number to mediate. The two approaches trade
   staleness against drift, and a version field is not what distinguishes them.

5. **For a system like cogwork designing its own bundle format**, the evidence favours: make `version`
   optional with a content-hash fallback (Claude Code's model, which is both the most permissive to authors
   and the hardest to get wrong), but add the one thing nobody in the agent space has — an explicit host
   compatibility range, so a bundle can refuse to load rather than fail at runtime with a string error.

---
