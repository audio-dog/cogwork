### Build order / dependencies

1. **Launch-default flip** — must land before the degraded gate (it is what makes Off a warning).
2. **Degraded gate** — blocked by (1); its compact echo is consumed by every side-panel surface.
3. **Side panel per-item tabs** — blocks the item tab.
4. **Item tab + run transcript** — blocked by (3); the Attention and Activity tabs link into it.
5. **Attention tab** — needs the item tab for click-through and a tracker-ticket-URL read-model change (below).
6. **Activity prefactor, then Activity tab** — the prefactor (unified renderer event source) lands first.
7. **Settings** — independent of the daemon surfaces; must reconcile open PR #44 (below).
