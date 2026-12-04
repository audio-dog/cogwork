## Out of Scope

Ruled out by the map's destination; return only as fresh efforts if the destination is redrawn.

- **Remote backend, authentication, tenancy, and organizations.** Local-only now, hosted-ready at
  the expensive seams; nothing multi-user is built.
- **Remote ownership, team sharing, and cloud synchronization** — including portable Plugin
  installs (no harness synchronizes installs; machine-local until this lands) and portable
  Connections (machine-level, no Scope; cross-machine establishment is the same seam).
- **Marketplace publishing, review, billing, and hosted catalog operations.** With them, everything
  #205 struck: the catalog fetch, digests, status sets, staged updates. Do not restore any of it on
  the argument that third-party install may arrive one day.
- **Remote execution hosts and hosted Connection execution.**
- **Interactive sessions.**
- **Non-coding Workflow execution**, and contribution needs for non-coding Workflows beyond the
  Granola-to-ticket example.
- **Hook's setting and cross-harness projection** — the kind exists; everything else is deferred.
  Until designed, Hook has no Customize row and no Scope set.
- **`pin`** — closed unresolved and deleted from the glossary
  ([#203](https://github.com/taylorfsteele/cogwork/issues/203)); nothing in the corpus invites it
  back.
- **Whether a Plugin source belongs in the identity key** — ruled out while every Plugin ships
  with cogwork; the `pluginId`-alone install-record key stands
  ([#205](https://github.com/taylorfsteele/cogwork/issues/205), out-of-scope half).
- **Named workspace commands as Sandbox Policy subjects** (the retired `Script`) — returns when
  cogwork owns the policy layer.
- **Host-version compatibility declarations for Plugins** — unsolved across the field; only
  matters if Plugins go external.
- **Fixing today's Cursor/provider projection defects** — tracked separately, as are the two
  divergences #130 recorded (the Codex runner's unconditional `danger-full-access`, and the
  executor's insert-before-resolve).
- **Renaming the Private workspace overlay Scope** — a sharp, deliberately unticketed sweep
  (candidates weighed in [#204](https://github.com/taylorfsteele/cogwork/issues/204)), worth doing
  whenever the UI makes it visible.
- **Reclaiming superseded provisioned bytes** — owned by whoever implements ADR 0014's provision.
  The rule already decided: bytes at a key no install record has ever named may be deleted
  immediately; bytes at a key a record once named wait for the reclaimer.
