## User Stories

### Authoring and enabling contributions

1. As an engineer, I want to drop a Skill file into `~/.agents/skills/` and have my next Run use
   it, so that giving an agent a Skill is writing a file, not running a ceremony.
2. As an engineer, I want a Skill committed to a repository's `.agents/` tree to reach Runs in
   that workspace automatically once I register it, so that a team repo can carry its own agent
   guidance.
3. As an engineer, I want repo-specific agent files that must not be committed to live in a
   private per-workspace tree, so that my personal tuning never lands in a colleague's clone.
4. As an engineer, I want my file and a repository's same-named file to be two distinct things
   with two identities, so that one switch never governs both.
5. As an engineer, I want a repository's shipped MCP server to arrive **off**, with a row that
   says the repository offers it and I can turn it on, so that cloning a repo never starts a
   process on my machine.
6. As an engineer, I want deleting a contribution file to be the way I turn it off, so that the
   system never carries a setting that disagrees with the disk.
7. As an engineer, I want to see which Authoring tree a contribution came from on its row, so
   that I can tell my own files from a repository's at a glance.

### Plugins

8. As an engineer, I want to install a first-party Plugin in one act and have its contributions
   active immediately, so that install is not followed by a scavenger hunt of switches.
9. As an engineer, I want to uninstall a Plugin and have every setting I wrote for it at my own
   Scopes deleted with it, so that no dead rows accumulate.
10. As an engineer, I want an app update to be the only thing that changes a Plugin's files, with
    the change landing on the next Run and never on one in flight, so that updates need no
    ceremony and running work is never mutated.
11. As an engineer, I want the Plugins surface to show what ships with cogwork but is not
    installed, so that discovery is a list I read, not a storefront I browse.
12. As an engineer, I want a Plugin whose required Connection is missing to install anyway and
    read *Connection needed*, so that being offline or abandoning a login never rolls back an
    install.

### Connections

13. As an engineer, I want a card per external system where I connect via browser login or API
    key, so that setting up Linear or GitHub is a click, not a hand-edited credential in a file.
14. As an engineer, I want establishing a Connection to install the Plugin that requires it and
    turn its contributions on, so that connecting a system is one act, not two.
15. As an engineer, I want uninstalling a tools Plugin to leave its Connection standing — with a
    notice saying so — so that removing a bundle never stops the daemon reconciling my tracker.
16. As an engineer, I want removing a Connection to remove the Plugins that require it and warn me
    about workspaces left dangling, so that the dependency arrow only ever cascades downward.
17. As an engineer, I want a grant revoked outside cogwork to surface as a card needing
    re-connect — with my install and settings untouched — so that recovering from revocation is
    one login, never a re-install.
18. As an engineer, I want one grant per system and account to serve every port and contribution
    that uses it, so that I authenticate once, not per consumer.

### Run Plans and enforcement

19. As an engineer, I want every Run's inputs validated before dispatch, so that a Run that cannot
    be satisfied is refused before it costs tokens.
20. As an engineer, I want a rejected Run to list **every** cause the resolution found, so that I
    fix the configuration once instead of replaying failures one at a time.
21. As an engineer, I want a rejection to surface its causes as current state on the availability
    read model — never as a durable record, and never parking the item for a human — so that a
    configuration gap does not masquerade as a judgment call and does not accumulate rows.
22. As an engineer, I want the Run Plan to embed its resolution trace — the winning value with its
    Scope, level, and source, the operator applied, the shadowed candidates, and the inadmissible
    entries dropped — so that "why did the agent have this?" is answerable after the fact, even
    after a Plugin update.
23. As an engineer, I want an Operation's availability reflected before scheduling, so that work
    requiring a server that is down is not repeatedly claimed and rejected.
24. As an engineer, I want a permission profile a Harness cannot honour to be a named refusal,
    never a silent downgrade, so that a read-only Run is actually read-only or loudly not.
25. As an engineer, I want same-named contributions from different sources to reach the Harness
    under names qualified by their Authority, so that nothing is silently dropped or renamed.

### Settings and scopes

26. As an engineer, I want to set model, effort, harness, and permission profile as a default, for
    one Workflow, or for one Operation — with the most specific winning — so that a default never
    outranks a value that names the work.
27. As an engineer, I want a committed repository file to be unable to choose my model or spend my
    tokens, so that cloning a repo never hands it my wallet.
28. As an engineer, I want an inadmissible committed value to be dropped with a diagnostic naming
    the file — never silently ignored, never a hard error — so that a colleague's commit cannot
    stop my work and cannot confuse it invisibly.
29. As an engineer, I want engine policy to refuse with its source named rather than silently
    override, so that a constrained setting is distinguishable from one I never set.

### Workspaces, the daemon, and the store

30. As an engineer, I want to register a workspace as an act — not a committed file — so that
    nothing in a repository decides what my machine orchestrates.
31. As an engineer, I want to re-bind a moved checkout without losing the workspace's identity or
    settings, so that moving a folder is not a divorce.
32. As an engineer, I want deregistering a workspace to remove its bindings, its overlay settings,
    and its private tree in one act — while keeping its Run history — so that cleanup is complete
    but the record of what happened survives.
33. As an engineer, I want the daemon's concurrency limits and daily budget to survive a restart,
    so that the numbers I set are the numbers that hold.
34. As an engineer, I want a failed store migration to stop dispatch — daemon up, RPC serving,
    store reported unavailable, evidence preserved — so that a bad update never runs agents
    against a corrupted store.
35. As an engineer, I want a one-act restore of the pre-migration copy, so that recovery from a
    bad migration is mine to invoke and cheap to perform.
36. As an engineer, I want every management act available from the CLI, grouped by subject, so
    that a headless machine over SSH is a first-class host.
37. As an engineer, I want the desktop app and the CLI to converge within one published event of
    any change, so that two clients never show two truths.
38. As an engineer, I want secrets to reach Runs by reference — a bundle names an env key, the
    engine supplies the value — so that no secret ever sits in a file, a bundle, or a log.
