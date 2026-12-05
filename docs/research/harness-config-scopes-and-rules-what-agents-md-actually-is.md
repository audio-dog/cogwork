## 12. What AGENTS.md actually is

AGENTS.md is a **convention with real adoption and almost no surface area**. Per <https://agents.md/>:

- **Specifies:** the filename; placement "at the root of the repository"; support for nested files in
  monorepos, where agents read "the nearest file in the directory tree, so the closest one takes
  precedence"; conflict resolution as "the closest AGENTS.md to the edited file wins; explicit user
  chat prompts override everything"; that the file "is just standard Markdown. Use any headings you
  like"; and that it complements rather than replaces `README.md`.
- **Does not specify:** frontmatter or any metadata; glob/path scoping; conditional or
  description-based activation; a user-global or organization-managed tier; size limits; import or
  include syntax; concatenation-vs-nearest-wins as a normative requirement; what happens when a tool
  also has a native format.
- **Claimed adoption:** "over 60,000 open-source projects on GitHub", and a list of 20+ agents
  including Codex, Cursor, Jules, Aider, VS Code, and GitHub Copilot.

Two caveats on that adoption number, both from primary sources:

- **Support is not uniform even among listed tools.** Codex reads AGENTS.md natively, but
  **concatenates every file from root to cwd** rather than using the nearest — its docs say so
  explicitly: "Rather than a 'nearest wins' approach, Codex concatenates files from the root down…"
  (<https://learn.chatgpt.com/docs/agent-configuration/agents-md>). That is a different semantic
  from the convention's stated conflict rule, from the same vendor.
- **Claude Code does not read AGENTS.md at all.** Its docs are unambiguous: "Claude Code reads
  `CLAUDE.md`, not `AGENTS.md`", and recommend `@AGENTS.md` as the first line of a `CLAUDE.md`, or a
  symlink (<https://code.claude.com/docs/en/memory>). Support is real but **opt-in via a one-line
  shim**, not native.
- **opencode** reads AGENTS.md natively and also treats `CLAUDE.md` as a fallback, but its
  precedence is per-filename-category, not per-directory (§6.3).
